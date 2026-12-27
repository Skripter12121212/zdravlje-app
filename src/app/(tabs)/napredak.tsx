import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import {
  ActivityIndicator,
  Alert,
  Image,
  KeyboardAvoidingView,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { readAsStringAsync, EncodingType } from 'expo-file-system/legacy';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  addCheckIn,
  getCardioLogsForRange,
  getCheckIns,
  getMealStatsForRange,
  getProfile,
  getSetting,
  getWeeklyStats,
  saveProfile,
  setSetting,
  type WeeklyStats,
} from '@/db/queries';
import { todayStr, formatDateHr, addDays, daysBetween } from '@/lib/date';
import {
  calculateBodyFatPercent,
  calculateTargets,
  calibrateMetabolism,
  cardioGoalMinutes,
  waterGoalMl,
} from '@/lib/calc';
import { describeProgressPhotos, MissingApiKeyError } from '@/lib/ai';
import { pickAndStorePhoto } from '@/lib/photos';
import { getAvgDailyStepsForCalc } from '@/lib/stepsConnect';
import { LineChart } from '@/components/LineChart';
import { colors, fonts } from '@/lib/theme';
import { WeeklySummaryCard } from '@/components/ui/WeeklySummaryCard';
import { EmptyState } from '@/components/ui/EmptyState';
import {
  MEASUREMENT_FIELDS,
  MEASUREMENT_LABEL,
  type CheckIn,
  type MeasurementField,
  type Profile,
} from '@/lib/types';

type PhotoSlot = 'front' | 'side' | 'back';
const SLOT_LABEL: Record<PhotoSlot, string> = { front: 'Sprijeda', side: 'Sa strane', back: 'Straga' };

type OptionalMeasurement = Exclude<MeasurementField, 'waist_cm'>;
const OPTIONAL_MEASUREMENT_FIELDS: OptionalMeasurement[] = MEASUREMENT_FIELDS.filter(
  (f): f is OptionalMeasurement => f !== 'waist_cm'
);

export default function Napredak() {
  const db = useSQLiteContext();
  const [checkIns, setCheckIns] = useState<CheckIn[]>([]);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [weekly, setWeekly] = useState<WeeklyStats | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [weight, setWeight] = useState('');
  const [waist, setWaist] = useState('');
  const [measurements, setMeasurements] = useState<Record<OptionalMeasurement, string>>({
    neck_cm: '',
    chest_cm: '',
    hips_cm: '',
    biceps_cm: '',
    thigh_cm: '',
  });
  const [chartField, setChartField] = useState<MeasurementField>('waist_cm');
  const [photoAnalysis, setPhotoAnalysis] = useState('');
  const [analyzingPhotos, setAnalyzingPhotos] = useState(false);
  const [photoAnalysisError, setPhotoAnalysisError] = useState('');
  const [photos, setPhotos] = useState<Record<PhotoSlot, string | null>>({
    front: null,
    side: null,
    back: null,
  });

  const load = useCallback(async () => {
    const p = await getProfile(db);
    setProfile(p);
    setCheckIns(await getCheckIns(db));
    if (p) {
      const from = addDays(todayStr(), -6);
      setWeekly(await getWeeklyStats(db, from, todayStr(), waterGoalMl(p.weight_kg)));
    }
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function handlePickPhoto(slot: PhotoSlot) {
    const uri = await pickAndStorePhoto('camera', slot);
    if (uri) setPhotos((p) => ({ ...p, [slot]: uri }));
  }

  async function handleAnalyzePhotos(beforeUri: string, afterUri: string) {
    setAnalyzingPhotos(true);
    setPhotoAnalysisError('');
    setPhotoAnalysis('');
    try {
      const [base64Before, base64After] = await Promise.all([
        readAsStringAsync(beforeUri, { encoding: EncodingType.Base64 }),
        readAsStringAsync(afterUri, { encoding: EncodingType.Base64 }),
      ]);
      const comment = await describeProgressPhotos(db, base64Before, base64After);
      setPhotoAnalysis(comment);
    } catch (err) {
      setPhotoAnalysisError(
        err instanceof MissingApiKeyError
          ? err.message
          : 'Analiza nije uspjela. Provjeri internetsku vezu i API ključ u Profilu.'
      );
    } finally {
      setAnalyzingPhotos(false);
    }
  }

  async function handleSave() {
    const weightNum = parseFloat(weight);
    if (!Number.isFinite(weightNum)) {
      Alert.alert('Unesi kilažu');
      return;
    }
    const previousCheckIn = checkIns[checkIns.length - 1];
    const waistNum = waist.trim() ? parseFloat(waist) : null;
    const parsedMeasurements = Object.fromEntries(
      OPTIONAL_MEASUREMENT_FIELDS.map((f) => [f, measurements[f].trim() ? parseFloat(measurements[f]) : null])
    ) as Record<OptionalMeasurement, number | null>;

    await addCheckIn(db, {
      date: todayStr(),
      weight_kg: weightNum,
      waist_cm: waistNum,
      ...parsedMeasurements,
      photo_front: photos.front,
      photo_side: photos.side,
      photo_back: photos.back,
    });

    // Nova kilaža odmah ulazi u izračun kalorija/proteina, da dnevni cilj prati stvaran napredak
    // bez ručnog ažuriranja profila. Ako su unesene mjere za procjenu % masti, proteini se
    // preciznije računaju po nemasnoj masi (vidi calc.ts).
    if (profile) {
      const body_fat_percent = calculateBodyFatPercent({
        sex: profile.sex,
        height_cm: profile.height_cm,
        neck_cm: parsedMeasurements.neck_cm,
        waist_cm: waistNum,
        hips_cm: parsedMeasurements.hips_cm,
      });

      const minutesRaw = await getSetting(db, 'training_minutes_per_weekday');
      const perWeekday: number[] = minutesRaw ? JSON.parse(minutesRaw) : [45, 45, 45, 45, 45, 45, 45];
      const strengthMinutes = perWeekday.reduce((sum, m) => sum + m, 0);
      const cardioLogs = await getCardioLogsForRange(db, addDays(todayStr(), -6), todayStr());
      const avgDailySteps = await getAvgDailyStepsForCalc(db);
      const baseInput = {
        age: profile.age,
        height_cm: profile.height_cm,
        weight_kg: weightNum,
        sex: profile.sex,
        goal: profile.goal,
        days_per_week: profile.days_per_week,
        daily_activity_level: profile.daily_activity_level,
        avg_daily_steps: avgDailySteps,
        target_weight_kg: profile.target_weight_kg,
        target_date: profile.target_date,
        weekly_strength_minutes: strengthMinutes,
        weekly_cardio_sessions: cardioLogs.map((c) => ({ type: c.type, duration_minutes: c.duration_minutes })),
        body_fat_percent,
      };

      // Pokušaj kalibrirati stvarni metabolizam prema stvarnom napretku (kilaža + prosjek
      // unesenih kalorija) od zadnjeg check-ina — tako cilj prati individualnu osobu, ne samo
      // generičku formulu, ako se vidi da se razlikuju.
      const previousAdjustmentRaw = await getSetting(db, 'metabolism_adjustment_kcal');
      const previousAdjustment = previousAdjustmentRaw ? Number(previousAdjustmentRaw) : 0;
      let adjustment = previousAdjustment;

      if (previousCheckIn) {
        const gapDays = daysBetween(previousCheckIn.date, todayStr());
        const mealStats = await getMealStatsForRange(db, previousCheckIn.date, todayStr());
        const formulaCalc = calculateTargets({ ...baseInput, metabolism_adjustment_kcal: 0 });
        const newAdjustment = calibrateMetabolism({
          daysBetween: gapDays,
          loggedMealDays: mealStats.loggedDays,
          weightChangeKg: weightNum - previousCheckIn.weight_kg,
          avgDailyCalories: mealStats.avgCalories,
          formulaTdee: formulaCalc.tdee,
          previousAdjustmentKcal: previousAdjustment,
        });
        if (newAdjustment !== null) {
          adjustment = newAdjustment;
          await setSetting(db, 'metabolism_adjustment_kcal', String(adjustment));
        }
      }

      const calc = calculateTargets({ ...baseInput, metabolism_adjustment_kcal: adjustment });
      await saveProfile(db, {
        ...profile,
        weight_kg: weightNum,
        calorie_target: calc.calorie_target,
        protein_target_g: calc.protein_target_g,
        fat_target_g: calc.fat_target_g,
      });
    }

    setWeight('');
    setWaist('');
    setMeasurements({ neck_cm: '', chest_cm: '', hips_cm: '', biceps_cm: '', thigh_cm: '' });
    setPhotos({ front: null, side: null, back: null });
    setModalOpen(false);
    load();
  }

  const chartPoints = checkIns.map((c) => ({ label: formatDateHr(c.date).slice(0, 5), value: c.weight_kg }));
  const latest = checkIns[checkIns.length - 1];
  const previous = checkIns[checkIns.length - 2];

  const measurementChartPoints = checkIns
    .filter((c) => c[chartField] != null)
    .map((c) => ({ label: formatDateHr(c.date).slice(0, 5), value: c[chartField]! }));

  const weightDeltaKg = latest && previous ? latest.weight_kg - previous.weight_kg : null;
  const measurementDelta =
    latest && previous && latest[chartField] != null && previous[chartField] != null
      ? latest[chartField]! - previous[chartField]!
      : null;

  const latestBodyFat = profile && latest
    ? calculateBodyFatPercent({
        sex: profile.sex,
        height_cm: profile.height_cm,
        neck_cm: latest.neck_cm,
        waist_cm: latest.waist_cm,
        hips_cm: latest.hips_cm,
      })
    : null;

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <TouchableOpacity style={styles.newBtn} onPress={() => setModalOpen(true)}>
          <Text style={styles.newBtnText}>+ Novi tjedni check-in</Text>
        </TouchableOpacity>

        {weekly && profile && (
          <WeeklySummaryCard
            title="Zadnjih 7 dana"
            stats={[
              { label: 'Prosjek kalorija', value: `${Math.round(weekly.avg_calories)} / ${profile.calorie_target} kcal` },
              { label: 'Prosjek proteina', value: `${Math.round(weekly.avg_protein_g)} / ${profile.protein_target_g} g` },
              { label: 'Dani s unesenim obrocima', value: `${weekly.meal_days} / 7` },
              { label: 'Dani s ciljem vode', value: `${weekly.water_goal_days} / 7` },
              { label: 'Dani s treningom', value: `${weekly.workout_days} / 7` },
              { label: 'Cardio', value: `${weekly.cardio_minutes} / ${cardioGoalMinutes(profile.goal)} min` },
            ]}
          />
        )}

        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <Text style={styles.cardTitle}>Trend kilaže</Text>
            {weightDeltaKg != null && (
              <Text style={styles.delta}>
                {weightDeltaKg > 0 ? '+' : ''}
                {weightDeltaKg.toFixed(1)} kg
              </Text>
            )}
          </View>
          <LineChart points={chartPoints} />
          {latestBodyFat != null && (
            <Text style={styles.helperText}>Procijenjeni % tjelesne masti (zadnji check-in): {latestBodyFat}%</Text>
          )}
        </View>

        <View style={styles.card}>
          <View style={styles.cardTitleRow}>
            <Text style={styles.cardTitle}>Trend mjera</Text>
            {measurementDelta != null && (
              <Text style={styles.delta}>
                {measurementDelta > 0 ? '+' : ''}
                {measurementDelta.toFixed(1)} cm
              </Text>
            )}
          </View>
          <View style={styles.chipRow}>
            {MEASUREMENT_FIELDS.map((f) => (
              <TouchableOpacity
                key={f}
                style={[styles.chip, chartField === f && styles.chipActive]}
                onPress={() => setChartField(f)}
              >
                <Text style={[styles.chipText, chartField === f && styles.chipTextActive]}>
                  {MEASUREMENT_LABEL[f]}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <LineChart points={measurementChartPoints} color={colors.warning} />
        </View>

        {latest && previous && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Usporedba (sprijeda)</Text>
            <View style={styles.compareRow}>
              <View style={styles.compareCol}>
                <Text style={styles.compareLabel}>{formatDateHr(previous.date)}</Text>
                {previous.photo_front ? (
                  <Image source={{ uri: previous.photo_front }} style={styles.comparePhoto} />
                ) : (
                  <LinearGradient colors={[colors.cardElevated, '#0B0B0D']} style={[styles.comparePhoto, styles.noPhoto]}>
                    <Ionicons name="body-outline" size={28} color={colors.primary} />
                  </LinearGradient>
                )}
              </View>
              <View style={styles.compareCol}>
                <Text style={styles.compareLabel}>{formatDateHr(latest.date)}</Text>
                {latest.photo_front ? (
                  <Image source={{ uri: latest.photo_front }} style={styles.comparePhoto} />
                ) : (
                  <LinearGradient colors={[colors.cardElevated, '#0B0B0D']} style={[styles.comparePhoto, styles.noPhoto]}>
                    <Ionicons name="body-outline" size={28} color={colors.primary} />
                  </LinearGradient>
                )}
              </View>
            </View>

            {previous.photo_front && latest.photo_front && (
              <>
                <TouchableOpacity
                  style={[styles.photoBtnSmall, analyzingPhotos && styles.disabledBtn]}
                  onPress={() => handleAnalyzePhotos(previous.photo_front!, latest.photo_front!)}
                  disabled={analyzingPhotos}
                >
                  {analyzingPhotos ? (
                    <ActivityIndicator color={colors.primary} />
                  ) : (
                    <Text style={styles.photoBtnSmallText}>
                      {photoAnalysis ? 'Analiziraj ponovno (AI)' : 'Opiši razliku (AI)'}
                    </Text>
                  )}
                </TouchableOpacity>
                {photoAnalysis ? <Text style={styles.helperText}>{photoAnalysis}</Text> : null}
                {photoAnalysisError ? <Text style={styles.errorText}>{photoAnalysisError}</Text> : null}
              </>
            )}
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Povijest</Text>
          {checkIns.length === 0 && (
            <EmptyState
              icon="body-outline"
              text="Još nema unesenih check-inova."
              ctaLabel="+ Novi tjedni check-in"
              onPressCta={() => setModalOpen(true)}
            />
          )}
          {[...checkIns].reverse().map((c) => {
            const extraMeasurements = MEASUREMENT_FIELDS.filter((f) => f !== 'waist_cm' && c[f] != null)
              .map((f) => `${MEASUREMENT_LABEL[f].toLowerCase()} ${c[f]} cm`)
              .join(' · ');
            return (
              <View key={c.id} style={styles.historyRow}>
                <Text style={styles.historyDate}>{formatDateHr(c.date)}</Text>
                <Text style={styles.historyMeta}>
                  {c.weight_kg} kg{c.waist_cm ? ` · struk ${c.waist_cm} cm` : ''}
                  {extraMeasurements ? ` · ${extraMeasurements}` : ''}
                </Text>
              </View>
            );
          })}
        </View>
      </ScrollView>

      <Modal visible={modalOpen} animationType="slide" onRequestClose={() => setModalOpen(false)}>
        <SafeAreaView style={styles.safe}>
          <KeyboardAvoidingView style={styles.flex} behavior="height">
          <ScrollView contentContainerStyle={styles.modalContent}>
            <Text style={styles.modalTitle}>Novi check-in</Text>

            <TextInput
              importantForAutofill="no"
              style={styles.input}
              placeholder="Kilaža (kg)"
              keyboardType="decimal-pad"
              value={weight}
              onChangeText={setWeight}
            />
            <TextInput
              importantForAutofill="no"
              style={styles.input}
              placeholder="Opseg struka (cm) — opcionalno"
              keyboardType="decimal-pad"
              value={waist}
              onChangeText={setWaist}
            />

            <Text style={styles.sectionLabel}>Dodatne mjere (opcionalno)</Text>
            <Text style={styles.fieldHint}>
              Vrat + struk (+ kukovi kod žena) omogućuju procjenu % tjelesne masti i precizniji
              izračun proteina.
            </Text>
            {OPTIONAL_MEASUREMENT_FIELDS.map((f) => (
              <TextInput
                key={f}
                importantForAutofill="no"
                style={styles.input}
                placeholder={`${MEASUREMENT_LABEL[f]} (cm)`}
                keyboardType="decimal-pad"
                value={measurements[f]}
                onChangeText={(v) => setMeasurements((m) => ({ ...m, [f]: v }))}
              />
            ))}

            {(['front', 'side', 'back'] as PhotoSlot[]).map((slot) => (
              <TouchableOpacity key={slot} style={styles.photoRow} onPress={() => handlePickPhoto(slot)}>
                {photos[slot] ? (
                  <Image source={{ uri: photos[slot]! }} style={styles.photoThumb} />
                ) : (
                  <View style={[styles.photoThumb, styles.noPhoto]} />
                )}
                <Text style={styles.photoLabel}>Fotografija: {SLOT_LABEL[slot]}</Text>
              </TouchableOpacity>
            ))}

            <TouchableOpacity style={styles.saveBtn} onPress={handleSave}>
              <Text style={styles.saveBtnText}>Spremi check-in</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setModalOpen(false)}>
              <Text style={styles.cancelBtnText}>Odustani</Text>
            </TouchableOpacity>
          </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  container: { padding: 20, gap: 28 },
  newBtn: { backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  newBtnText: { color: colors.dark, fontFamily: fonts.bold, fontSize: 15 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: { fontSize: 14, fontFamily: fonts.bold, color: colors.textPrimary },
  cardTitleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  delta: { fontSize: 13, fontFamily: fonts.extrabold, color: colors.primary },
  statsRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  statsLabel: { color: colors.textMuted, fontSize: 13 },
  statsValue: { color: colors.textPrimary, fontFamily: fonts.bold, fontSize: 13 },
  empty: { color: colors.textSecondary },
  compareRow: { flexDirection: 'row', gap: 12 },
  compareCol: { flex: 1, alignItems: 'center', gap: 6 },
  compareLabel: { fontSize: 12, color: colors.textSecondary },
  comparePhoto: { width: '100%', height: 180, borderRadius: 10 },
  noPhoto: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: colors.border,
  },
  historyRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  historyDate: { color: colors.textPrimary, fontFamily: fonts.semibold },
  historyMeta: { color: colors.textMuted },
  helperText: { fontSize: 12, color: colors.textSecondary, marginTop: 4, lineHeight: 17 },
  errorText: { fontSize: 12, color: colors.danger, marginTop: 4 },
  photoBtnSmall: { alignSelf: 'flex-start', marginTop: 10 },
  photoBtnSmallText: { color: colors.primary, fontFamily: fonts.bold, fontSize: 13 },
  disabledBtn: { opacity: 0.6 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  chip: { paddingHorizontal: 10, paddingVertical: 6, borderRadius: 8, backgroundColor: colors.cardElevated },
  chipActive: { backgroundColor: colors.warningTint },
  chipText: { color: colors.textSecondary, fontSize: 12, fontFamily: fonts.semibold },
  chipTextActive: { color: colors.warning },
  sectionLabel: { fontSize: 13, fontFamily: fonts.bold, color: colors.textPrimary, marginTop: 6 },
  fieldHint: { fontSize: 11, color: colors.textSecondary, marginBottom: 2 },
  modalContent: { padding: 20, gap: 12 },
  modalTitle: { fontSize: 22, fontFamily: fonts.extrabold, color: colors.textPrimary, marginBottom: 6 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
    color: colors.textPrimary,
    backgroundColor: colors.card,
  },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 6 },
  photoThumb: { width: 56, height: 56, borderRadius: 10 },
  photoLabel: { fontSize: 15, color: colors.textPrimary, fontFamily: fonts.semibold },
  saveBtn: { backgroundColor: colors.primary, borderRadius: 12, paddingVertical: 14, alignItems: 'center', marginTop: 10 },
  saveBtnText: { color: colors.dark, fontFamily: fonts.bold },
  cancelBtn: { paddingVertical: 12, alignItems: 'center' },
  cancelBtnText: { color: colors.textSecondary, fontFamily: fonts.semibold },
});
