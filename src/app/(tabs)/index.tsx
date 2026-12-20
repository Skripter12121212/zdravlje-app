import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  addWater,
  getActivityDates,
  getCreatineLogForDate,
  getDailyTotals,
  getExercises,
  getMealsForDate,
  getProfile,
  getSetsForDate,
  getSetting,
  getWaterForDate,
  logCreatineTaken,
  setSetting,
  unlogCreatine,
} from '@/db/queries';
import { analyzeCreatineProduct, MissingApiKeyError } from '@/lib/ai';
import { waterGoalMl } from '@/lib/calc';
import { addDays, dayLabelHr, todayStr } from '@/lib/date';
import { computeStreak, motivationalMessage, type Streak } from '@/lib/motivation';
import { ProgressBar } from '@/components/ProgressBar';
import { CalendarPicker } from '@/components/CalendarPicker';
import type { CreatineRecommendation } from '@/lib/ai';
import type { Exercise, Meal, Profile, WorkoutSet } from '@/lib/types';

const WATER_STEP = 250;

export default function Home() {
  const db = useSQLiteContext();
  const [date, setDate] = useState(todayStr());
  const [profile, setProfile] = useState<Profile | null>(null);
  const [water, setWater] = useState(0);
  const [totals, setTotals] = useState({ calories: 0, protein_g: 0 });
  const [meals, setMeals] = useState<Meal[]>([]);
  const [sets, setSets] = useState<WorkoutSet[]>([]);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [creatineProduct, setCreatineProduct] = useState<CreatineRecommendation | null>(null);
  const [creatineTakenAt, setCreatineTakenAt] = useState<string | null>(null);
  const [scanningCreatine, setScanningCreatine] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [streak, setStreak] = useState<Streak>({ current: 0, activeToday: false });

  const load = useCallback(async () => {
    const [p, w, t, m, s, ex, productRaw, creatineLog, activityDates] = await Promise.all([
      getProfile(db),
      getWaterForDate(db, date),
      getDailyTotals(db, date),
      getMealsForDate(db, date),
      getSetsForDate(db, date),
      getExercises(db),
      getSetting(db, 'creatine_product'),
      getCreatineLogForDate(db, date),
      getActivityDates(db, 60),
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
    }
  }

  if (!profile) return null;

  const waterGoal = waterGoalMl(profile.weight_kg);
  const isToday = date === todayStr();

  const exercisesInSession = Array.from(new Set(sets.map((s) => s.exercise_id)))
    .map((id) => exercises.find((e) => e.id === id))
    .filter((e): e is Exercise => !!e);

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
            {Math.round(totals.calories)} / {profile.calorie_target} kcal
          </Text>
          <ProgressBar progress={totals.calories / profile.calorie_target} color="#2E7D5B" />
        </View>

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
            <Ionicons name="flask" size={18} color="#8E5BC7" />
            <Text style={styles.cardTitle}>Kreatin</Text>
          </View>
          {creatineProduct ? (
            <>
              <Text style={styles.cardValue}>
                {creatineProduct.name} · {creatineProduct.dose_g} g
              </Text>
              <Text style={styles.emptyText}>{creatineProduct.timing_note}</Text>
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
            </>
          ) : (
            <Text style={styles.emptyText}>Proizvod još nije skeniran.</Text>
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
                📷 {creatineProduct ? 'Skeniraj drugi proizvod' : 'Skeniraj proizvod'}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="restaurant" size={18} color="#1C2B23" />
            <Text style={styles.cardTitle}>Obroci ({meals.length})</Text>
          </View>
          {meals.length === 0 ? (
            <Text style={styles.emptyText}>Nema unesenih obroka za ovaj dan.</Text>
          ) : (
            meals.map((m) => (
              <View key={m.id} style={styles.listRow}>
                <Text style={styles.listRowTitle}>{m.name}</Text>
                <Text style={styles.listRowMeta}>
                  {m.time} · {m.calories} kcal · {m.protein_g} g proteina
                </Text>
              </View>
            ))
          )}
        </View>

        <View style={styles.card}>
          <View style={styles.cardHeader}>
            <Ionicons name="barbell" size={18} color="#1C2B23" />
            <Text style={styles.cardTitle}>Trening ({exercisesInSession.length} vježbi)</Text>
          </View>
          {exercisesInSession.length === 0 ? (
            <Text style={styles.emptyText}>Nema unesenog treninga za ovaj dan.</Text>
          ) : (
            exercisesInSession.map((ex) => {
              const exSets = sets.filter((s) => s.exercise_id === ex.id);
              return (
                <View key={ex.id} style={styles.listRow}>
                  <Text style={styles.listRowTitle}>{ex.name}</Text>
                  <Text style={styles.listRowMeta}>
                    {exSets.map((s) => `${s.weight_kg}kg×${s.reps}`).join(', ')}
                  </Text>
                </View>
              );
            })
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
  listRow: {
    borderTopWidth: 1,
    borderTopColor: '#EEF2F0',
    paddingTop: 8,
  },
  listRowTitle: { fontSize: 14, fontWeight: '700', color: '#1C2B23' },
  listRowMeta: { fontSize: 12, color: '#7A8B82', marginTop: 2 },
});
