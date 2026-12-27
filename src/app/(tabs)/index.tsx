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
  getCategoryPhotos,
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
import { DEFICIT_WEEKS_BEFORE_BREAK, isDietBreakWeek, weeksInDeficit } from '@/lib/dietBreak';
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
import { Card } from '@/components/ui/Card';
import { CardHeader } from '@/components/ui/CardHeader';
import { NutritionHeroCard } from '@/components/ui/NutritionHeroCard';
import { VitalsGrid, type VitalsCell } from '@/components/ui/VitalsGrid';
import { getAvgDailyStepsForCalc, getTodaySteps } from '@/lib/stepsConnect';
import { getLastNightSleepMinutes } from '@/lib/sleepConnect';
import { MealPhotoCard } from '@/components/ui/MealPhotoCard';
import { ExerciseMediaCard } from '@/components/ui/ExerciseMediaCard';
import { colors, fonts, progressStatusColor, radius, spacing } from '@/lib/theme';
import { CalendarPicker } from '@/components/CalendarPicker';
import { AddMealModal } from '@/components/AddMealModal';
import { exercisePhotoCategoryId } from '@/lib/exercisePhotoCategories';
import { mealPhotoCategoryById, mealPhotoCategoryId } from '@/lib/mealPhotoCategories';
import { pickCategoryPhoto } from '@/lib/categoryPhotos';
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
  const [totals, setTotals] = useState({ calories: 0, protein_g: 0, fat_g: 0 });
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
  const [steps, setSteps] = useState<number | null>(null);
  const [healthConnectEnabled, setHealthConnectEnabled] = useState(false);
  const [cardioEntries, setCardioEntries] = useState<CardioLog[]>([]);
  const [weekCardioMinutes, setWeekCardioMinutes] = useState(0);
  const [cardioDuration, setCardioDuration] = useState('');
  const [cardioType, setCardioType] = useState<CardioType>('hodanje');
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [progressBoostVisible, setProgressBoostVisible] = useState(false);
  const [sleepHours, setSleepHours] = useState<number | null>(null);
  const [sleepInput, setSleepInput] = useState('');
  const [sleepAvg7d, setSleepAvg7d] = useState<number | null>(null);
  const [sleepConnectEnabled, setSleepConnectEnabled] = useState(false);
  const [editingAutoSleep, setEditingAutoSleep] = useState(false);
  const [hiitTimerOpen, setHiitTimerOpen] = useState(false);
  const [dietBreakPromptVisible, setDietBreakPromptVisible] = useState(false);
  const [dietBreakActive, setDietBreakActive] = useState(false);
  const [maintenanceKcal, setMaintenanceKcal] = useState<number | null>(null);
  const [categoryPhotos, setCategoryPhotos] = useState<Record<string, string>>({});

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
      healthConnectEnabledRaw,
      sleepConnectEnabledRaw,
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
      getSetting(db, 'health_connect_enabled'),
      getSetting(db, 'health_connect_sleep_enabled'),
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
    setCategoryPhotos(await getCategoryPhotos(db));

    setHealthConnectEnabled(healthConnectEnabledRaw === '1');
    if (date === todayStr() && healthConnectEnabledRaw === '1') {
      setSteps(await getTodaySteps());
    } else {
      setSteps(null);
    }

    setSleepConnectEnabled(sleepConnectEnabledRaw === '1');
    setEditingAutoSleep(false);
    let [sleepToday, sleepAvg] = await Promise.all([
      getSleepForDate(db, date),
      getSleepAverageForRange(db, addDays(date, -6), date),
    ]);
    if (sleepToday === null && date === todayStr() && sleepConnectEnabledRaw === '1') {
      const minutes = await getLastNightSleepMinutes();
      if (minutes !== null) {
        const hours = Math.round((minutes / 60) * 10) / 10;
        await addSleepLog(db, date, hours);
        sleepToday = hours;
        sleepAvg = await getSleepAverageForRange(db, addDays(date, -6), date);
      }
    }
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

      const isDietBreakActive = isDietBreakWeek(dietBreakWeekStart, weekStart);
      setDietBreakActive(isDietBreakActive);

      if (isDietBreakActive) {
        const metabolismAdjustmentRaw = await getSetting(db, 'metabolism_adjustment_kcal');
        const avgDailySteps = await getAvgDailyStepsForCalc(db);
        const calc = calculateTargets({
          age: p.age,
          height_cm: p.height_cm,
          weight_kg: p.weight_kg,
          sex: p.sex,
          goal: p.goal,
          days_per_week: p.days_per_week,
          daily_activity_level: p.daily_activity_level,
          avg_daily_steps: avgDailySteps,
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
    setEditingAutoSleep(false);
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

  async function handlePickCategoryPhoto(categoryId: string) {
    const uri = await pickCategoryPhoto(db, categoryId);
    if (uri) setCategoryPhotos((prev) => ({ ...prev, [categoryId]: uri }));
  }

  if (!profile) return null;

  const effectiveCalorieTarget =
    dietBreakActive && maintenanceKcal !== null ? maintenanceKcal : profile.calorie_target;

  const exerciseMinutesToday =
    (trainingMinutes ?? 0) + cardioEntries.reduce((sum, c) => sum + c.duration_minutes, 0);
  const waterGoal = waterGoalMl(profile.weight_kg, creatineEnabled, exerciseMinutesToday);
  const isToday = date === todayStr();

  const extras = meals.filter((m) => m.type === 'uzina');

  const cardioGoal = cardioGoalMinutes(profile.goal);
  const cardioProgress = cardioGoal > 0 ? weekCardioMinutes / cardioGoal : 0;
  const stepsValue =
    date === todayStr() && healthConnectEnabled && steps !== null ? steps.toLocaleString('hr-HR') : '—';
  const vitalsCells: [VitalsCell, VitalsCell, VitalsCell, VitalsCell] = [
    {
      icon: 'water',
      label: 'Voda',
      value: `${water} ml`,
      valueColor: waterGoal > 0 ? progressStatusColor(water / waterGoal) : undefined,
      meta: `cilj ${waterGoal} ml`,
    },
    {
      icon: 'walk',
      label: 'Koraci',
      value: stepsValue,
      meta:
        date === todayStr() && !healthConnectEnabled
          ? 'Poveži Health Connect'
          : date === todayStr() && healthConnectEnabled && !steps
            ? 'Zašto 0?'
            : 'danas',
      onPressMeta:
        date === todayStr() && (!healthConnectEnabled || !steps)
          ? () => router.push('/profil/trening')
          : undefined,
    },
    {
      icon: 'moon',
      label: 'San',
      value: sleepHours !== null ? `${sleepHours} h` : '—',
      meta: sleepAvg7d !== null ? `prosjek ${sleepAvg7d.toFixed(1)} h` : undefined,
    },
    {
      icon: 'bicycle',
      label: 'Cardio',
      value: `${weekCardioMinutes} / ${cardioGoal} min`,
      progress: cardioProgress,
      progressColor: progressStatusColor(cardioProgress),
    },
  ];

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
          <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setCalendarOpen(true)}>
          <Text style={styles.dayLabel}>{dayLabelHr(date)}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.dayNavBtn} onPress={() => setDate((d) => addDays(d, 1))}>
          <Ionicons name="chevron-forward" size={22} color={colors.textPrimary} />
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
              <View style={styles.streakIconBadge}>
                <Ionicons name="flash" size={17} color={colors.primary} />
              </View>
              <Text style={styles.streakText}>
                {streak.current > 0 ? `${streak.current} dana zaredom` : 'Pokreni niz danas'}
              </Text>
            </View>
            <Text style={styles.motivationText}>{motivationalMessage(streak)}</Text>
          </View>
        )}

        <NutritionHeroCard
          calories={totals.calories}
          calorieTarget={effectiveCalorieTarget}
          macros={[
            { label: 'Proteini', value: totals.protein_g, target: profile.protein_target_g, color: colors.primary },
            { label: 'Masti (min.)', value: totals.fat_g, target: profile.fat_target_g, color: colors.warning },
          ]}
          note={
            dietBreakActive
              ? `Diet break tjedan — cilj je privremeno na održavanju (${effectiveCalorieTarget} kcal) umjesto deficita.`
              : undefined
          }
        />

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

        <VitalsGrid cells={vitalsCells} />

        <TouchableOpacity style={styles.waterQuickBtn} onPress={handleAddWater}>
          <Ionicons name="water" size={14} color={colors.primary} />
          <Text style={styles.waterQuickBtnText}>+ {WATER_STEP} ml vode</Text>
        </TouchableOpacity>

        <Card>
          <CardHeader icon="bicycle" title="Zabilježi cardio" />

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
        </Card>

        <Card>
          <CardHeader icon="moon" title="San — detalji" />
          {isToday && sleepConnectEnabled && !editingAutoSleep ? (
            <>
              <Text style={styles.emptyText}>
                Iz Health Connecta.{' '}
                <Text
                  style={styles.linkText}
                  onPress={() => {
                    setSleepInput(sleepHours !== null ? String(sleepHours) : '');
                    setEditingAutoSleep(true);
                  }}
                >
                  Uredi
                </Text>
                {!sleepHours && (
                  <>
                    {' · '}
                    <Text style={styles.linkText} onPress={() => router.push('/profil/trening')}>
                      Zašto 0?
                    </Text>
                  </>
                )}
              </Text>
            </>
          ) : isToday && sleepConnectEnabled ? (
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
          ) : isToday ? (
            <>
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
              <Text style={styles.emptyText} onPress={() => router.push('/profil/trening')}>
                <Text style={styles.linkText}>Poveži Health Connect</Text> da se popunjava samo.
              </Text>
            </>
          ) : null}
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
        </Card>

        {creatineEnabled && (
          <Card>
            <CardHeader icon="flask" title="Kreatin" />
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
                <ActivityIndicator color={colors.primary} />
              ) : (
                <Text style={styles.photoBtnSmallText}>
                  📷 {creatineProduct ? 'Skeniraj drugi proizvod' : 'Skeniraj proizvod (za točniju dozu)'}
                </Text>
              )}
            </TouchableOpacity>
            <Text style={styles.helperTextSmall}>Postavke kreatina mijenjaš u Profilu.</Text>
          </Card>
        )}

        <Card>
          <CardHeader icon="restaurant" title="Obroci" />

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
                  entries.map((m) => {
                    const photoCategoryId = mealPhotoCategoryId(m.name);
                    return (
                      <MealPhotoCard
                        key={m.id}
                        name={m.name}
                        meta={`${m.calories} kcal · ${m.protein_g} g proteina`}
                        photoUri={categoryPhotos[photoCategoryId]}
                        photoCategoryId={photoCategoryId}
                        photoIcon={mealPhotoCategoryById(photoCategoryId).icon}
                        onPressPhoto={() => handlePickCategoryPhoto(photoCategoryId)}
                        onDelete={() => handleDeleteMeal(m.id)}
                      />
                    );
                  })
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
              {extras.map((m) => {
                const photoCategoryId = mealPhotoCategoryId(m.name);
                return (
                  <MealPhotoCard
                    key={m.id}
                    name={m.name}
                    meta={`${m.calories} kcal · ${m.protein_g} g proteina`}
                    photoUri={categoryPhotos[photoCategoryId]}
                    photoCategoryId={photoCategoryId}
                    photoIcon={mealPhotoCategoryById(photoCategoryId).icon}
                    onPressPhoto={() => handlePickCategoryPhoto(photoCategoryId)}
                    onDelete={() => handleDeleteMeal(m.id)}
                  />
                );
              })}
            </View>
          )}

          <TouchableOpacity style={styles.addExtraBtn} onPress={() => setMealModalType('uzina')}>
            <Ionicons name="add-circle" size={18} color={colors.primary} />
            <Text style={styles.addExtraBtnText}>Pojeo/la sam još nešto</Text>
          </TouchableOpacity>
        </Card>

        <Card>
          <CardHeader icon="barbell" title={`Trening — ${DAY_TYPE_LABEL[dayType]}`} />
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
              const photoCategoryId = exercisePhotoCategoryId(ex.name);
              return (
                <ExerciseMediaCard
                  key={ex.id}
                  name={ex.name}
                  meta={`${ex.muscle_group} · ${targetSets} serije${doneSets > 0 ? ` · ${doneSets}/${targetSets} odrađeno` : ''}`}
                  photoUri={categoryPhotos[photoCategoryId]}
                  photoCategoryId={photoCategoryId}
                  onPressPhoto={() => handlePickCategoryPhoto(photoCategoryId)}
                />
              );
            })
          )}
          {isToday && (
            <TouchableOpacity style={styles.addMealBtn} onPress={() => router.push('/trening')}>
              <Text style={styles.addMealBtnText}>Idi na trening →</Text>
            </TouchableOpacity>
          )}
        </Card>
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
  safe: { flex: 1, backgroundColor: colors.bg },
  dayNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.xs,
    backgroundColor: colors.bg,
  },
  dayNavBtn: { padding: 6 },
  dayLabel: {
    fontFamily: fonts.extrabold,
    fontSize: 20,
    color: colors.textPrimary,
    minWidth: 130,
    textAlign: 'center',
  },
  todayBtn: {
    position: 'absolute',
    right: 20,
    backgroundColor: colors.primaryTint,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: radius.sm,
  },
  todayBtnText: { fontFamily: fonts.semibold, color: colors.primary, fontSize: 12 },
  container: { padding: spacing.xl, paddingTop: spacing.md, gap: spacing.xxl },
  cardValue: { fontFamily: fonts.extrabold, fontSize: 24, color: colors.textPrimary },
  waterQuickBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    alignSelf: 'flex-start',
    backgroundColor: colors.primaryTint,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
  },
  waterQuickBtnText: { fontFamily: fonts.semibold, color: colors.primary, fontSize: 13 },
  waterBtn: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primaryTint,
    paddingHorizontal: spacing.md + 2,
    paddingVertical: spacing.sm,
    borderRadius: radius.sm,
    marginTop: spacing.xs,
  },
  waterBtnText: { fontFamily: fonts.semibold, color: colors.primary },
  creatineDoneBtn: { backgroundColor: colors.primaryTint },
  creatineDoneBtnText: { color: colors.primary },
  photoBtnSmall: { alignSelf: 'flex-start', marginTop: 2 },
  photoBtnSmallText: { fontFamily: fonts.semibold, color: colors.primary, fontSize: 13 },
  helperTextSmall: { fontFamily: fonts.regular, color: colors.textSecondary, fontSize: 11, lineHeight: 15 },
  disableCreatineBtn: { alignSelf: 'flex-start', marginTop: 4 },
  disableCreatineBtnText: { fontFamily: fonts.semibold, color: colors.danger, fontSize: 12 },
  motivationCard: {
    backgroundColor: colors.dark,
    borderRadius: radius.xl,
    padding: spacing.lg,
    gap: spacing.sm,
    borderLeftWidth: 3,
    borderLeftColor: colors.primary,
  },
  streakRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
  streakIconBadge: {
    width: 32,
    height: 32,
    borderRadius: radius.md,
    backgroundColor: 'rgba(212, 175, 106, 0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  streakText: { fontFamily: fonts.extrabold, color: colors.textPrimary, fontSize: 16 },
  motivationText: { fontFamily: fonts.regular, color: '#CBB893', fontSize: 13, lineHeight: 18 },
  emptyText: { fontFamily: fonts.regular, color: colors.textSecondary, fontSize: 13 },
  linkText: { fontFamily: fonts.semibold, color: colors.primary },
  mealSlot: {
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: spacing.sm + 2,
    gap: spacing.xs + 2,
  },
  mealSlotHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  mealSlotLabel: { fontFamily: fonts.semibold, fontSize: 13, color: colors.textPrimary },
  mealSlotProteinHint: { fontFamily: fonts.semibold, fontSize: 12, color: colors.primary },
  listRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
    gap: 10,
  },
  listRowMain: { flex: 1 },
  listRowTitle: { fontFamily: fonts.semibold, fontSize: 14, color: colors.textPrimary },
  listRowMeta: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  deleteBtn: { fontFamily: fonts.medium, color: colors.danger, fontSize: 12, marginLeft: 10 },
  addMealBtn: { alignSelf: 'flex-start', paddingVertical: 2 },
  addMealBtnText: { fontFamily: fonts.semibold, color: colors.primary, fontSize: 13 },
  addExtraBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingTop: 10,
  },
  addExtraBtnText: { fontFamily: fonts.semibold, color: colors.primary, fontSize: 13 },
  cardioTypeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
  cardioTypeChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: radius.sm,
    backgroundColor: colors.bg,
  },
  cardioTypeChipActive: { backgroundColor: colors.primaryTint },
  cardioTypeChipText: { fontFamily: fonts.medium, color: colors.textSecondary, fontSize: 12 },
  cardioTypeChipTextActive: { color: colors.primary },
  cardioAddRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  dietBreakCard: { backgroundColor: colors.warningTint, borderRadius: radius.xl, padding: spacing.lg, gap: spacing.sm },
  dietBreakTitle: { fontFamily: fonts.bold, color: colors.warningText, fontSize: 14 },
  dietBreakText: { fontFamily: fonts.regular, color: colors.warningText, fontSize: 13 },
  dietBreakRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  dietBreakAcceptBtn: {
    backgroundColor: colors.primary,
    borderRadius: radius.sm,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  dietBreakAcceptBtnText: { fontFamily: fonts.semibold, color: colors.dark },
  dietBreakDismissBtn: { paddingVertical: 10, paddingHorizontal: 14 },
  dietBreakDismissBtnText: { fontFamily: fonts.semibold, color: colors.warningText },
  sleepWarning: {
    backgroundColor: colors.warningTint,
    color: colors.warningText,
    fontFamily: fonts.regular,
    fontSize: 12,
    lineHeight: 17,
    padding: 10,
    borderRadius: radius.sm,
    marginTop: 2,
  },
  cardioInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.sm,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontFamily: fonts.medium,
    fontSize: 15,
    color: colors.textPrimary,
    backgroundColor: colors.card,
    width: 90,
  },
});
