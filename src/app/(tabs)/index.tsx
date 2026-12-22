import { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  addCardioLog,
  addSleepLog,
  addWater,
  deleteCardioLog,
  deleteMeal,
  getActivityDates,
  getCardioForDate,
  getCardioMinutesForRange,
  getCheckIns,
  getCreatineLogForDate,
  getDailyTotals,
  getExercises,
  getMealsForDate,
  getMealTotalsByDate,
  getProfile,
  getSetsForDate,
  getSetting,
  getSleepAverageForRange,
  getSleepForDate,
  getWaterForDate,
  logCreatineTaken,
  setSetting,
  unlogCreatine,
} from '@/db/queries';
import { analyzeCreatineProduct, MissingApiKeyError } from '@/lib/ai';
import { calculateTargets, cardioGoalMinutes, waterGoalMl } from '@/lib/calc';
import { DEFICIT_WEEKS_BEFORE_BREAK, weeksInDeficit } from '@/lib/dietBreak';
import { recommendedCreatineDoseG } from '@/lib/creatine';
import { addDays, daysBetween, dayLabelHr, dayOffsetInWeek, formatDateHr, todayStr } from '@/lib/date';
import {
  computeStreak,
  isSlipping,
  motivationalMessage,
  pickProgressQuote,
  type DayGoalStatus,
  type Streak,
} from '@/lib/motivation';
import { ProgressBoostModal } from '@/components/ProgressBoostModal';
import { HiitTimerModal } from '@/components/HiitTimerModal';
import { shouldWarnAboutSleep, SLEEP_WARNING_THRESHOLD_HOURS } from '@/lib/sleep';
import { proteinTargetPerMeal } from '@/lib/proteinDistribution';
import { cancelCreatineReminders, scheduleCreatineReminders } from '@/lib/notifications';
import {
  DAY_TYPE_LABEL,
  FOCUS_GROUP_LABEL,
  getDayType,
  getExercisesForDayType,
  getTargetSets,
} from '@/lib/split';
import { ProgressBar } from '@/components/ProgressBar';
import { CalendarPicker } from '@/components/CalendarPicker';
import { AddMealModal } from '@/components/AddMealModal';
import type { CreatineRecommendation } from '@/lib/ai';
import {
  CARDIO_TYPE_LABEL,
  CARDIO_TYPES,
  MEAL_TYPE_LABEL,
  type CardioLog,
  type CardioType,
  type CheckIn,
  type Exercise,
  type Meal,
  type MealType,
  type Profile,
  type WorkoutSet,
} from '@/lib/types';

const WATER_STEP = 250;
const MAIN_MEAL_TYPES: MealType[] = ['dorucak', 'rucak', 'vecera'];

export default function Home() {
  const db = useSQLiteContext();
  const [date, setDate] = useState(todayStr());
  const [profile, setProfile] = useState<Profile | null>(null);
  const [water, setWater] = useState(0);
  const [totals, setTotals] = useState({ calories: 0, protein_g: 0 });
  const [meals, setMeals] = useState<Meal[]>([]);
  const [sets, setSets] = useState<WorkoutSet[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [substitutions, setSubstitutions] = useState<Record<number, number>>({});
  const [creatineProduct, setCreatineProduct] = useState<CreatineRecommendation | null>(null);
  const [creatineTakenAt, setCreatineTakenAt] = useState<string | null>(null);
  const [creatineEnabled, setCreatineEnabled] = useState(false);
  const [creatineStartDate, setCreatineStartDate] = useState<string | null>(null);
  const [scanningCreatine, setScanningCreatine] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [streak, setStreak] = useState<Streak>({ current: 0, activeToday: false });
  const [mealModalType, setMealModalType] = useState<MealType | null>(null);
  const [focusGroups, setFocusGroups] = useState<string[]>([]);
  const [trainingMinutes, setTrainingMinutes] = useState<number | null>(null);
  const [homeEquipment, setHomeEquipment] = useState<string[]>([]);
  const [cardioEntries, setCardioEntries] = useState<CardioLog[]>([]);
  const [weekCardioMinutes, setWeekCardioMinutes] = useState(0);
  const [cardioDuration, setCardioDuration] = useState('');
  const [cardioType, setCardioType] = useState<CardioType>('hodanje');
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [progressBoostVisible, setProgressBoostVisible] = useState(false);
  const [sleepHours, setSleepHours] = useState<number | null>(null);
  const [sleepInput, setSleepInput] = useState('');
  const [sleepAvg7d, setSleepAvg7d] = useState<number | null>(null);
  const [hiitTimerOpen, setHiitTimerOpen] = useState(false);
  const [dietBreakPromptVisible, setDietBreakPromptVisible] = useState(false);
  const [dietBreakActive, setDietBreakActive] = useState(false);
  const [maintenanceKcal, setMaintenanceKcal] = useState<number | null>(null);

  const load = useCallback(async () => {
    const [
      p,
      w,
      t,
      m,
      s,
      ex,
      productRaw,
      creatineLog,
      activityDates,
      subsRaw,
      creatineEnabledRaw,
      creatineStart,
      focusRaw,
      minutesRaw,
      equipmentRaw,
      cardioToday,
      cardioWeekMinutes,
    ] = await Promise.all([
      getProfile(db),
      getWaterForDate(db, date),
      getDailyTotals(db, date),
      getMealsForDate(db, date),
      getSetsForDate(db, date),
      getExercises(db),
      getSetting(db, 'creatine_product'),
      getCreatineLogForDate(db, date),
      getActivityDates(db, 60),
      getSetting(db, `subs_${date}`),
      getSetting(db, 'creatine_enabled'),
      getSetting(db, 'creatine_start_date'),
      getSetting(db, 'focus_muscle_groups'),
      getSetting(db, 'training_minutes_per_weekday'),
      getSetting(db, 'home_equipment'),
      getCardioForDate(db, date),
      getCardioMinutesForRange(db, addDays(date, -6), date),
    ]);
    setProfile(p);
    setWater(w);
    setTotals(t);
    setMeals(m);
    setSets(s);
    setExercises(ex);
    setCreatineProduct(productRaw ? JSON.parse(productRaw) : null);
    setCreatineTakenAt(creatineLog?.time ?? null);
    setStreak(computeStreak(activityDates));
    setSubstitutions(subsRaw ? JSON.parse(subsRaw) : {});
    setCreatineEnabled(creatineEnabledRaw === '1');
    setCreatineStartDate(creatineStart);
    setFocusGroups(focusRaw ? JSON.parse(focusRaw) : []);
    setHomeEquipment(equipmentRaw ? JSON.parse(equipmentRaw) : []);
    setCardioEntries(cardioToday);
    setWeekCardioMinutes(cardioWeekMinutes);

    const [sleepToday, sleepAvg] = await Promise.all([
      getSleepForDate(db, date),
      getSleepAverageForRange(db, addDays(date, -6), date),
    ]);
    setSleepHours(sleepToday);
    setSleepInput(sleepToday !== null ? String(sleepToday) : '');
    setSleepAvg7d(sleepAvg);

    if (date === todayStr() && p) {
      const isDeficitGoal = p.goal !== 'misicna_masa';
      let deficitStart = await getSetting(db, 'deficit_start_date');
      if (isDeficitGoal && !deficitStart) {
        deficitStart = todayStr();
        await setSetting(db, 'deficit_start_date', deficitStart);
      } else if (!isDeficitGoal && deficitStart) {
        await setSetting(db, 'deficit_start_date', '');
        deficitStart = null;
      }

      const weekStart = addDays(date, -dayOffsetInWeek(date));
      let dietBreakWeekStart = await getSetting(db, 'diet_break_week_start');
      if (dietBreakWeekStart && dietBreakWeekStart < weekStart) {
        // Tjedan diet breaka je prošao — resetiraj brojač tjedana u deficitu od sljedećeg tjedna.
        const resetDate = addDays(dietBreakWeekStart, 7);
        await setSetting(db, 'deficit_start_date', resetDate);
        deficitStart = resetDate;
        await setSetting(db, 'diet_break_week_start', '');
        await setSetting(db, 'diet_break_decided_week', '');
        dietBreakWeekStart = '';
      }

      const isDietBreakActive = !!dietBreakWeekStart && dietBreakWeekStart === weekStart;
      setDietBreakActive(isDietBreakActive);

      if (isDietBreakActive) {
        const metabolismAdjustmentRaw = await getSetting(db, 'metabolism_adjustment_kcal');
        const calc = calculateTargets({
          age: p.age,
          height_cm: p.height_cm,
          weight_kg: p.weight_kg,
          sex: p.sex,
          goal: p.goal,
          days_per_week: p.days_per_week,
          daily_activity_level: p.daily_activity_level,
          target_weight_kg: null,
          target_date: null,
          metabolism_adjustment_kcal: metabolismAdjustmentRaw ? Number(metabolismAdjustmentRaw) : 0,
        });
        setMaintenanceKcal(calc.tdee);
      }

      const dietBreakDecidedWeek = await getSetting(db, 'diet_break_decided_week');
      if (isDeficitGoal && !isDietBreakActive && dietBreakDecidedWeek !== weekStart) {
        const weeks = weeksInDeficit(deficitStart, todayStr());
        setDietBreakPromptVisible(weeks >= DEFICIT_WEEKS_BEFORE_BREAK);
      } else {
        setDietBreakPromptVisible(false);
      }
    } else {
      setDietBreakActive(false);
      setDietBreakPromptVisible(false);
    }

    const isTodayLoad = date === todayStr();
    if (minutesRaw) {
      const perWeekday: number[] = JSON.parse(minutesRaw);
      setTrainingMinutes(perWeekday[dayOffsetInWeek(date)] ?? null);
    } else {
      setTrainingMinutes(null);
    }

    if (isTodayLoad && creatineEnabledRaw === '1' && !creatineLog) {
      const existingIds = await getSetting(db, `creatine_reminder_ids_${date}`);
      if (!existingIds) {
        const ids = await scheduleCreatineReminders(12);
        await setSetting(db, `creatine_reminder_ids_${date}`, JSON.stringify(ids));
      }
    }

    // Ako je korisnik barem 4 dana u aplikaciji i prepoznato je "popuštanje" (vidi isSlipping),
    // pri sljedećem otvaranju (najviše jednom dnevno) prikaže se usporedba napretka + motivacija,
    // umjesto samo brojki. Bez AI poziva — čisto na temelju stvarno unesenih podataka.
    if (isTodayLoad && p) {
      const allCheckIns = await getCheckIns(db);
      setCheckIns(allCheckIns);

      const oldEnoughInstall = daysBetween(p.created_at.slice(0, 10), todayStr()) >= 4;
      const lastShown = await getSetting(db, 'progress_boost_last_shown');
      if (allCheckIns.length > 0 && oldEnoughInstall && lastShown !== todayStr()) {
        const from = addDays(todayStr(), -6);
        const mealTotals = await getMealTotalsByDate(db, from, todayStr());
        const days: DayGoalStatus[] = [];
        for (let d = from; d <= todayStr(); d = addDays(d, 1)) {
          const entry = mealTotals[d];
          days.push({
            date: d,
            hasMeals: !!entry,
            caloriesOffPct: entry ? Math.abs(entry.calories - p.calorie_target) / p.calorie_target : null,
            proteinOffPct: entry ? Math.abs(entry.protein_g - p.protein_target_g) / p.protein_target_g : null,
          });
        }

        if (isSlipping(days)) {
          await setSetting(db, 'progress_boost_last_shown', todayStr());
          setProgressBoostVisible(true);
        }
      }
    }
  }, [db, date]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function handleAddWater() {
    await addWater(db, date, WATER_STEP);
    setWater((w) => w + WATER_STEP);
  }

  async function handleDeleteMeal(id: number) {
    await deleteMeal(db, id);
    load();
  }

  async function handleAddCardio() {
    const minutes = parseInt(cardioDuration, 10);
    if (!Number.isFinite(minutes) || minutes <= 0) return;
    await addCardioLog(db, { date, type: cardioType, duration_minutes: minutes });
    setCardioDuration('');
    load();
  }

  async function handleDeleteCardio(id: number) {
    await deleteCardioLog(db, id);
    load();
  }

  async function handleDietBreakDecision(accept: boolean) {
    const weekStart = addDays(date, -dayOffsetInWeek(date));
    if (accept) {
      await setSetting(db, 'diet_break_week_start', weekStart);
    }
    await setSetting(db, 'diet_break_decided_week', weekStart);
    load();
  }

  async function handleHiitFinish(totalMinutes: number) {
    setHiitTimerOpen(false);
    await addCardioLog(db, { date, type: 'intervalni', duration_minutes: totalMinutes });
    load();
  }

  async function handleSaveSleep() {
    const hours = parseFloat(sleepInput.replace(',', '.'));
    if (!Number.isFinite(hours) || hours < 0 || hours > 24) return;
    await addSleepLog(db, date, hours);
    setSleepHours(hours);
    const avg = await getSleepAverageForRange(db, addDays(date, -6), date);
    setSleepAvg7d(avg);
  }

  async function handleScanCreatine() {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Nema dozvole', 'Potrebna je dozvola za kameru da bi se proizvod mogao skenirati.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: 'images', quality: 0.6, base64: true });
    if (result.canceled || result.assets.length === 0 || !result.assets[0].base64) return;

    setScanningCreatine(true);
    try {
      const rec = await analyzeCreatineProduct(db, result.assets[0].base64);
      await setSetting(db, 'creatine_product', JSON.stringify(rec));
      setCreatineProduct(rec);
    } catch (err) {
      const message =
        err instanceof MissingApiKeyError
          ? err.message
          : 'Skeniranje nije uspjelo. Provjeri internetsku vezu i API ključ u Profilu.';
      Alert.alert('Greška', message);
    } finally {
      setScanningCreatine(false);
    }
  }

  async function handleToggleCreatine() {
    if (creatineTakenAt) {
      await unlogCreatine(db, date);
      setCreatineTakenAt(null);
    } else {
      const now = new Date();
      const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      await logCreatineTaken(db, date, time);
      setCreatineTakenAt(time);

      const idsRaw = await getSetting(db, `creatine_reminder_ids_${date}`);
      if (idsRaw) {
        const ids: string[] = JSON.parse(idsRaw);
        await cancelCreatineReminders(ids);
      }
    }
  }

  if (!profile) return null;

  const effectiveCalorieTarget =
    dietBreakActive && maintenanceKcal !== null ? maintenanceKcal : profile.calorie_target;

  const exerciseMinutesToday =
    (trainingMinutes ?? 0) + cardioEntries.reduce((sum, c) => sum + c.duration_minutes, 0);
  const waterGoal = waterGoalMl(profile.weight_kg, creatineEnabled, exerciseMinutesToday);
  const isToday = date === todayStr();

  const extras = meals.filter((m) => m.type === 'uzina');

  const dayType = getDayType(profile.days_per_week, date);
  const equipmentFilter =
    profile.location === 'teretana' || homeEquipment.length === 0 ? null : homeEquipment;
  const assigned = getExercisesForDayType(dayType, exercises, {
    focusGroups,
    minutesAvailable: trainingMinutes,
    equipment: equipmentFilter,
  }).map((e) => exercises.find((x) => x.id === substitutions[e.id]) ?? e);

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <View style={styles.dayNav}>
        <TouchableOpacity style={styles.dayNavBtn} onPress={() => setDate((d) => addDays(d, -1))}>
          <Ionicons name="chevron-back" size={22} color="#1C2B23" />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setCalendarOpen(true)}>
          <Text style={styles.dayLabel}>{dayLabelHr(date)}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.dayNavBtn} onPress={() => setDate((d) => addDays(d, 1))}>
          <Ionicons name="chevron-forward" size={22} color="#1C2B23" />
        </TouchableOpacity>
        {!isToday && (
          <TouchableOpacity style={styles.todayBtn} onPress={() => setDate(todayStr())}>
            <Text style={styles.todayBtnText}>Danas</Text>
          </TouchableOpacity>
        )}
      </View>

      <ScrollView contentContainerStyle={styles.container}>
        {isToday && (
          <View style={styles.motivationCard}>
            <View style={styles.streakRow}>
              <Ionicons name="flash" size={18} color="#F2A33B" />
              <Text style={styles.streakText}>
                {streak.current > 0 ? `${streak.current} dana zaredom` : 'Pokreni niz danas'}
              </Text>
            </View>
            <Text style={styles.motivationText}>{motivationalMessage(streak)}</Text>
          </View>
        )}

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="flame" size={18} color="#2E7D5B" />
            <Text style={styles.cardTitle}>Kalorije</Text>
          </View>
          <Text style={styles.cardValue}>
            {Math.round(totals.calories)} / {effectiveCalorieTarget} kcal
          </Text>
          <ProgressBar progress={totals.calories / effectiveCalorieTarget} color="#2E7D5B" />
          {dietBreakActive && (
            <Text style={styles.emptyText}>
              Diet break tjedan — cilj je privremeno na održavanju ({effectiveCalorieTarget} kcal)
              umjesto deficita.
            </Text>
          )}
        </View>

        {dietBreakPromptVisible && (
          <View style={styles.dietBreakCard}>
            <Text style={styles.dietBreakTitle}>
              Već {DEFICIT_WEEKS_BEFORE_BREAK}+ tjedana u deficitu — vrijeme za diet break tjedan?
            </Text>
            <Text style={styles.dietBreakText}>
              Tjedan na održavanju (bez deficita) za psihološki i metabolički predah. Nakon tjedna
              se automatski vraćaš na deficit.
            </Text>
            <View style={styles.dietBreakRow}>
              <TouchableOpacity
                style={styles.dietBreakAcceptBtn}
                onPress={() => handleDietBreakDecision(true)}
              >
                <Text style={styles.dietBreakAcceptBtnText}>Prihvati diet break</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.dietBreakDismissBtn}
                onPress={() => handleDietBreakDecision(false)}
              >
                <Text style={styles.dietBreakDismissBtnText}>Ne, nastavljam deficit</Text>
              </TouchableOpacity>
            </View>
          </View>
        )}

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="egg" size={18} color="#3B6FB6" />
            <Text style={styles.cardTitle}>Proteini</Text>
          </View>
          <Text style={styles.cardValue}>
            {Math.round(totals.protein_g)} / {profile.protein_target_g} g
          </Text>
          <ProgressBar progress={totals.protein_g / profile.protein_target_g} color="#3B6FB6" />
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="water" size={18} color="#2CA6D6" />
            <Text style={styles.cardTitle}>Voda</Text>
          </View>
          <Text style={styles.cardValue}>
            {water} / {waterGoal} ml
          </Text>
          <ProgressBar progress={water / waterGoal} color="#2CA6D6" />
          <TouchableOpacity style={styles.waterBtn} onPress={handleAddWater}>
            <Text style={styles.waterBtnText}>+ {WATER_STEP} ml</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="bicycle" size={18} color="#E07A3F" />
            <Text style={styles.cardTitle}>Cardio (zadnjih 7 dana)</Text>
          </View>
          <Text style={styles.cardValue}>
            {weekCardioMinutes} / {cardioGoalMinutes(profile.goal)} min
          </Text>
          <ProgressBar
            progress={weekCardioMinutes / cardioGoalMinutes(profile.goal)}
            color="#E07A3F"
          />

          {cardioEntries.map((c) => (
            <View key={c.id} style={styles.listRow}>
              <View style={styles.listRowMain}>
                <Text style={styles.listRowTitle}>{CARDIO_TYPE_LABEL[c.type]}</Text>
                <Text style={styles.listRowMeta}>{c.duration_minutes} min</Text>
              </View>
              {isToday && (
                <TouchableOpacity onPress={() => handleDeleteCardio(c.id)}>
                  <Text style={styles.deleteBtn}>Obriši</Text>
                </TouchableOpacity>
              )}
            </View>
          ))}

          {isToday && (
            <>
              <View style={styles.cardioTypeRow}>
                {CARDIO_TYPES.map((t) => (
                  <TouchableOpacity
                    key={t}
                    style={[styles.cardioTypeChip, cardioType === t && styles.cardioTypeChipActive]}
                    onPress={() => setCardioType(t)}
                  >
                    <Text
                      style={[
                        styles.cardioTypeChipText,
                        cardioType === t && styles.cardioTypeChipTextActive,
                      ]}
                    >
                      {CARDIO_TYPE_LABEL[t]}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
              {cardioType === 'intervalni' ? (
                <TouchableOpacity style={styles.waterBtn} onPress={() => setHiitTimerOpen(true)}>
                  <Text style={styles.waterBtnText}>Pokreni HIIT tajmer (4x4)</Text>
                </TouchableOpacity>
              ) : (
                <View style={styles.cardioAddRow}>
                  <TextInput
                    importantForAutofill="no"
                    style={styles.cardioInput}
                    placeholder="Minute"
                    keyboardType="number-pad"
                    value={cardioDuration}
                    onChangeText={setCardioDuration}
                  />
                  <TouchableOpacity style={styles.waterBtn} onPress={handleAddCardio}>
                    <Text style={styles.waterBtnText}>+ Dodaj</Text>
                  </TouchableOpacity>
                </View>
              )}
            </>
          )}
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="moon" size={18} color="#5C6BC0" />
            <Text style={styles.cardTitle}>San</Text>
          </View>
          {isToday ? (
            <View style={styles.cardioAddRow}>
              <TextInput
                importantForAutofill="no"
                style={styles.cardioInput}
                placeholder="Sati"
                keyboardType="decimal-pad"
                value={sleepInput}
                onChangeText={setSleepInput}
              />
              <TouchableOpacity style={styles.waterBtn} onPress={handleSaveSleep}>
                <Text style={styles.waterBtnText}>Spremi</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <Text style={styles.cardValue}>{sleepHours !== null ? `${sleepHours} h` : '—'}</Text>
          )}
          {sleepAvg7d !== null && (
            <Text style={styles.emptyText}>Prosjek zadnjih 7 dana: {sleepAvg7d.toFixed(1)} h</Text>
          )}
          {shouldWarnAboutSleep(sleepAvg7d, profile.goal !== 'misicna_masa') && (
            <Text style={styles.sleepWarning}>
              Tvoj prosjek sna je ispod {SLEEP_WARNING_THRESHOLD_HOURS}h dok si u deficitu kalorija —
              to mjerljivo usporava oporavak i može povećati gubitak mišića umjesto masti. Pokušaj
              dodati bar pola sata sna ovaj tjedan.
            </Text>
          )}
        </View>

        {creatineEnabled && (
          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Ionicons name="flask" size={18} color="#8E5BC7" />
              <Text style={styles.cardTitle}>Kreatin</Text>
            </View>
            {creatineStartDate && (
              <Text style={styles.emptyText}>Koristiš kreatin od {formatDateHr(creatineStartDate)}.</Text>
            )}
            <Text style={styles.cardValue}>
              Preporučena doza: {recommendedCreatineDoseG(profile.weight_kg)} g/dan
            </Text>
            {creatineProduct && (
              <Text style={styles.emptyText}>
                Prema skeniranom proizvodu ({creatineProduct.name}): {creatineProduct.dose_g} g ·{' '}
                {creatineProduct.timing_note}
              </Text>
            )}
            {isToday && (
              <TouchableOpacity
                style={[styles.waterBtn, creatineTakenAt && styles.creatineDoneBtn]}
                onPress={handleToggleCreatine}
              >
                <Text style={[styles.waterBtnText, creatineTakenAt && styles.creatineDoneBtnText]}>
                  {creatineTakenAt ? `Uzeto u ${creatineTakenAt} ✓` : 'Označi uzeto danas'}
                </Text>
              </TouchableOpacity>
            )}
            {isToday && !creatineTakenAt && (
              <Text style={styles.helperTextSmall}>
                Podsjetnik stiže svaki sat od 12h dok ne označiš da si popio/la.
              </Text>
            )}
            <TouchableOpacity
              style={styles.photoBtnSmall}
              onPress={handleScanCreatine}
              disabled={scanningCreatine}
            >
              {scanningCreatine ? (
                <ActivityIndicator color="#8E5BC7" />
              ) : (
                <Text style={styles.photoBtnSmallText}>
                  📷 {creatineProduct ? 'Skeniraj drugi proizvod' : 'Skeniraj proizvod (za točniju dozu)'}
                </Text>
              )}
            </TouchableOpacity>
            <Text style={styles.helperTextSmall}>Postavke kreatina mijenjaš u Profilu.</Text>
          </View>
        )}

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="restaurant" size={18} color="#1C2B23" />
            <Text style={styles.cardTitle}>Obroci</Text>
          </View>

          {MAIN_MEAL_TYPES.map((type) => {
            const entries = meals.filter((m) => m.type === type);
            const proteinSoFar = entries.reduce((sum, m) => sum + m.protein_g, 0);
            const proteinTarget = proteinTargetPerMeal(profile.protein_target_g, MAIN_MEAL_TYPES.length);
            return (
              <View key={type} style={styles.mealSlot}>
                <View style={styles.mealSlotHeader}>
                  <Text style={styles.mealSlotLabel}>{MEAL_TYPE_LABEL[type]}</Text>
                  <Text style={styles.mealSlotProteinHint}>
                    {Math.round(proteinSoFar)}/{proteinTarget} g proteina
                  </Text>
                </View>
                {entries.length === 0 ? (
                  <Text style={styles.emptyText}>Nije uneseno.</Text>
                ) : (
                  entries.map((m) => (
                    <View key={m.id} style={styles.listRow}>
                      <View style={styles.listRowMain}>
                        <Text style={styles.listRowTitle}>{m.name}</Text>
                        <Text style={styles.listRowMeta}>
                          {m.calories} kcal · {m.protein_g} g proteina
                        </Text>
                      </View>
                      <TouchableOpacity onPress={() => handleDeleteMeal(m.id)}>
                        <Text style={styles.deleteBtn}>Obriši</Text>
                      </TouchableOpacity>
                    </View>
                  ))
                )}
                <TouchableOpacity style={styles.addMealBtn} onPress={() => setMealModalType(type)}>
                  <Text style={styles.addMealBtnText}>
                    + Dodaj {entries.length > 0 ? 'još' : MEAL_TYPE_LABEL[type].toLowerCase()}
                  </Text>
                </TouchableOpacity>
              </View>
            );
          })}

          {extras.length > 0 && (
            <View style={styles.mealSlot}>
              <Text style={styles.mealSlotLabel}>Dodatno pojedeno</Text>
              {extras.map((m) => (
                <View key={m.id} style={styles.listRow}>
                  <View style={styles.listRowMain}>
                    <Text style={styles.listRowTitle}>{m.name}</Text>
                    <Text style={styles.listRowMeta}>
                      {m.calories} kcal · {m.protein_g} g proteina
                    </Text>
                  </View>
                  <TouchableOpacity onPress={() => handleDeleteMeal(m.id)}>
                    <Text style={styles.deleteBtn}>Obriši</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}

          <TouchableOpacity style={styles.addExtraBtn} onPress={() => setMealModalType('uzina')}>
            <Ionicons name="add-circle" size={18} color="#2E7D5B" />
            <Text style={styles.addExtraBtnText}>Pojeo/la sam još nešto</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="barbell" size={18} color="#1C2B23" />
            <Text style={styles.cardTitle}>Trening — {DAY_TYPE_LABEL[dayType]}</Text>
          </View>
          {focusGroups.length > 0 && (
            <Text style={styles.emptyText}>
              Fokus: {focusGroups.map((g) => FOCUS_GROUP_LABEL[g]).join(', ')}
            </Text>
          )}
          {assigned.length === 0 ? (
            <Text style={styles.emptyText}>Danas je planiran dan odmora.</Text>
          ) : (
            assigned.map((ex) => {
              const doneSets = sets.filter((s) => s.exercise_id === ex.id).length;
              const targetSets = getTargetSets(focusGroups.includes(ex.muscle_group));
              return (
                <View key={ex.id} style={styles.listRow}>
                  <View style={styles.listRowMain}>
                    <Text style={styles.listRowTitle}>{ex.name}</Text>
                    <Text style={styles.listRowMeta}>
                      {ex.muscle_group} · {targetSets} serije
                      {doneSets > 0 ? ` · ${doneSets}/${targetSets} odrađeno` : ''}
                    </Text>
                  </View>
                </View>
              );
            })
          )}
          {isToday && (
            <TouchableOpacity style={styles.addMealBtn} onPress={() => router.push('/trening')}>
              <Text style={styles.addMealBtnText}>Idi na trening →</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {profile && (
        <CalendarPicker
          visible={calendarOpen}
          selectedDate={date}
          profile={profile}
          onSelect={setDate}
          onClose={() => setCalendarOpen(false)}
        />
      )}

      {mealModalType && (
        <AddMealModal
          visible={!!mealModalType}
          date={date}
          mealType={mealModalType}
          onClose={() => setMealModalType(null)}
          onSaved={load}
        />
      )}

      {checkIns.length > 0 && (
        <ProgressBoostModal
          visible={progressBoostVisible}
          firstCheckIn={checkIns[0]}
          latestCheckIn={checkIns[checkIns.length - 1]}
          quote={pickProgressQuote()}
          ifThenPlan={profile.if_then_plan}
          onClose={() => setProgressBoostVisible(false)}
        />
      )}

      <HiitTimerModal
        visible={hiitTimerOpen}
        onFinish={handleHiitFinish}
        onCancel={() => setHiitTimerOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8F6' },
  dayNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingTop: 12,
    paddingBottom: 4,
    backgroundColor: '#F4F8F6',
  },
  dayNavBtn: { padding: 6 },
  dayLabel: { fontSize: 16, fontWeight: '800', color: '#1C2B23', minWidth: 110, textAlign: 'center' },
  todayBtn: {
    position: 'absolute',
    right: 20,
    backgroundColor: '#EAF4EF',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  todayBtnText: { color: '#2E7D5B', fontWeight: '700', fontSize: 12 },
  container: { padding: 20, paddingTop: 8, gap: 16 },
  card: {
    backgroundColor: '#fff',
    borderRadius: 14,
    padding: 16,
    gap: 10,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { fontSize: 14, color: '#4F6A5C', fontWeight: '600' },
  cardValue: { fontSize: 20, fontWeight: '800', color: '#1C2B23' },
  waterBtn: {
    alignSelf: 'flex-start',
    backgroundColor: '#E5F3FA',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
    marginTop: 4,
  },
  waterBtnText: { color: '#1C6E94', fontWeight: '700' },
  creatineDoneBtn: { backgroundColor: '#EEE6F7' },
  creatineDoneBtnText: { color: '#8E5BC7' },
  photoBtnSmall: { alignSelf: 'flex-start', marginTop: 2 },
  photoBtnSmallText: { color: '#8E5BC7', fontWeight: '700', fontSize: 13 },
  helperTextSmall: { color: '#7A8B82', fontSize: 11, lineHeight: 15 },
  disableCreatineBtn: { alignSelf: 'flex-start', marginTop: 4 },
  disableCreatineBtnText: { color: '#C0392B', fontSize: 12, fontWeight: '600' },
  motivationCard: {
    backgroundColor: '#1C2B23',
    borderRadius: 14,
    padding: 16,
    gap: 6,
  },
  streakRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  streakText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  motivationText: { color: '#D7E6DC', fontSize: 13, lineHeight: 18 },
  emptyText: { color: '#7A8B82', fontSize: 13 },
  mealSlot: {
    borderTopWidth: 1,
    borderTopColor: '#EEF2F0',
    paddingTop: 10,
    gap: 6,
  },
  mealSlotHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  mealSlotLabel: { fontSize: 13, fontWeight: '700', color: '#1C2B23' },
  mealSlotProteinHint: { fontSize: 12, color: '#3B6FB6', fontWeight: '600' },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 2,
  },
  listRowMain: { flex: 1 },
  listRowTitle: { fontSize: 14, fontWeight: '700', color: '#1C2B23' },
  listRowMeta: { fontSize: 12, color: '#7A8B82', marginTop: 2 },
  deleteBtn: { color: '#C0392B', fontSize: 12, fontWeight: '600', marginLeft: 10 },
  addMealBtn: { alignSelf: 'flex-start', paddingVertical: 2 },
  addMealBtnText: { color: '#2E7D5B', fontWeight: '700', fontSize: 13 },
  addExtraBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: '#EEF2F0',
    paddingTop: 10,
  },
  addExtraBtnText: { color: '#2E7D5B', fontWeight: '700', fontSize: 13 },
  cardioTypeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  cardioTypeChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#F4F1EC',
  },
  cardioTypeChipActive: { backgroundColor: '#FBE4D2' },
  cardioTypeChipText: { color: '#7A8B82', fontSize: 12, fontWeight: '600' },
  cardioTypeChipTextActive: { color: '#E07A3F' },
  cardioAddRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dietBreakCard: { backgroundColor: '#FBE4D2', borderRadius: 14, padding: 16, gap: 8 },
  dietBreakTitle: { color: '#A15C1E', fontWeight: '800', fontSize: 14 },
  dietBreakText: { color: '#A15C1E', fontSize: 13 },
  dietBreakRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  dietBreakAcceptBtn: { backgroundColor: '#2E7D5B', borderRadius: 8, paddingVertical: 10, paddingHorizontal: 14 },
  dietBreakAcceptBtnText: { color: '#fff', fontWeight: '700' },
  dietBreakDismissBtn: { paddingVertical: 10, paddingHorizontal: 14 },
  dietBreakDismissBtnText: { color: '#A15C1E', fontWeight: '700' },
  sleepWarning: {
    backgroundColor: '#FBE4D2',
    color: '#A15C1E',
    fontSize: 12,
    lineHeight: 17,
    padding: 10,
    borderRadius: 8,
    marginTop: 2,
  },
  cardioInput: {
    borderWidth: 1,
    borderColor: '#D7E0DB',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 15,
    color: '#1C2B23',
    backgroundColor: '#fff',
    width: 90,
  },
});
