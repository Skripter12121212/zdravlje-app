import { useCallback, useMemo, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getCardioLogsForRange, getLatestCheckIn, getProfile, getSetting, saveProfile } from '@/db/queries';
import { calculateBodyFatPercent, calculateTargets, GOAL_LABEL } from '@/lib/calc';
import { addDays, formatDateHr, todayStr } from '@/lib/date';
import { getAvgDailyStepsForCalc } from '@/lib/stepsConnect';
import { FutureDatePicker } from '@/components/FutureDatePicker';
import { Card } from '@/components/ui/Card';
import { CardHeader } from '@/components/ui/CardHeader';
import { colors, fonts } from '@/lib/theme';
import { DAILY_ACTIVITY_LABEL, DAILY_ACTIVITY_LEVELS, type CheckIn, type DailyActivityLevel, type Goal, type Profile } from '@/lib/types';

const DEFAULT_TRAINING_MINUTES = [45, 45, 45, 45, 45, 45, 45];
const GOAL_OPTIONS: Goal[] = ['mrsavljenje', 'misicna_masa', 'oboje'];
const DAILY_ACTIVITY_OPTIONS: DailyActivityLevel[] = [...DAILY_ACTIVITY_LEVELS];

function latestBodyFatPercent(profile: Profile, latestCheckIn: CheckIn | null): number | null {
  if (!latestCheckIn) return null;
  return calculateBodyFatPercent({
    sex: profile.sex,
    height_cm: profile.height_cm,
    neck_cm: latestCheckIn.neck_cm,
    waist_cm: latestCheckIn.waist_cm,
    hips_cm: latestCheckIn.hips_cm,
  });
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

export default function CiljeviScreen() {
  const db = useSQLiteContext();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [latestCheckIn, setLatestCheckIn] = useState<CheckIn | null>(null);
  const [trainingMinutes, setTrainingMinutes] = useState<number[]>(DEFAULT_TRAINING_MINUTES);

  const [goal, setGoal] = useState<Goal>('mrsavljenje');
  const [dailyActivityLevel, setDailyActivityLevel] = useState<DailyActivityLevel>('sjedeci');
  const [targetWeight, setTargetWeight] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [ifThenPlan, setIfThenPlan] = useState('');
  const [saved, setSaved] = useState(false);
  const [avgDailySteps, setAvgDailySteps] = useState<number | null>(null);
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  const load = useCallback(async () => {
    const p = await getProfile(db);
    setProfile(p);
    if (p) {
      setGoal(p.goal);
      setDailyActivityLevel(p.daily_activity_level);
      setTargetWeight(p.target_weight_kg ? String(p.target_weight_kg) : '');
      setTargetDate(p.target_date ?? '');
      setIfThenPlan(p.if_then_plan ?? '');
    }
    setLatestCheckIn(await getLatestCheckIn(db));
    const minutesRaw = await getSetting(db, 'training_minutes_per_weekday');
    setTrainingMinutes(minutesRaw ? JSON.parse(minutesRaw) : DEFAULT_TRAINING_MINUTES);
    setAvgDailySteps(await getAvgDailyStepsForCalc(db));
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const parsedTargetWeight = parseFloat(targetWeight);
  const dateValid = /^\d{4}-\d{2}-\d{2}$/.test(targetDate) && new Date(targetDate) > new Date();
  const hasTarget = targetWeight.trim() !== '' && targetDate.trim() !== '';
  const targetValid = !hasTarget || (Number.isFinite(parsedTargetWeight) && parsedTargetWeight > 0 && dateValid);

  const preview = useMemo(() => {
    if (!profile || !targetValid) return null;
    return calculateTargets({
      age: profile.age,
      height_cm: profile.height_cm,
      weight_kg: profile.weight_kg,
      sex: profile.sex,
      goal,
      days_per_week: profile.days_per_week,
      daily_activity_level: dailyActivityLevel,
      avg_daily_steps: avgDailySteps,
      weekly_strength_minutes: trainingMinutes.reduce((sum, m) => sum + m, 0),
      target_weight_kg: hasTarget ? parsedTargetWeight : null,
      target_date: hasTarget ? targetDate : null,
      body_fat_percent: latestBodyFatPercent(profile, latestCheckIn),
    });
  }, [profile, goal, dailyActivityLevel, avgDailySteps, trainingMinutes, hasTarget, parsedTargetWeight, targetDate, targetValid, latestCheckIn]);

  async function handleSave() {
    if (!profile || !targetValid || !preview) return;
    const cardioLogs = await getCardioLogsForRange(db, addDays(todayStr(), -6), todayStr());
    const metabolismAdjustmentRaw = await getSetting(db, 'metabolism_adjustment_kcal');
    const calc = calculateTargets({
      age: profile.age,
      height_cm: profile.height_cm,
      weight_kg: profile.weight_kg,
      sex: profile.sex,
      goal,
      days_per_week: profile.days_per_week,
      daily_activity_level: dailyActivityLevel,
      avg_daily_steps: avgDailySteps,
      weekly_strength_minutes: trainingMinutes.reduce((sum, m) => sum + m, 0),
      weekly_cardio_sessions: cardioLogs.map((c) => ({ type: c.type, duration_minutes: c.duration_minutes })),
      metabolism_adjustment_kcal: metabolismAdjustmentRaw ? Number(metabolismAdjustmentRaw) : 0,
      target_weight_kg: hasTarget ? parsedTargetWeight : null,
      target_date: hasTarget ? targetDate : null,
      body_fat_percent: latestBodyFatPercent(profile, latestCheckIn),
    });
    const updated: Profile = {
      ...profile,
      goal,
      daily_activity_level: dailyActivityLevel,
      target_weight_kg: hasTarget ? parsedTargetWeight : null,
      target_date: hasTarget ? targetDate : null,
      if_then_plan: ifThenPlan.trim() === '' ? null : ifThenPlan.trim(),
      calorie_target: calc.calorie_target,
      protein_target_g: calc.protein_target_g,
      fat_target_g: calc.fat_target_g,
    };
    await saveProfile(db, updated);
    setProfile(updated);
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  }

  if (!profile) return null;

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior="height">
      <ScrollView contentContainerStyle={styles.container}>
        <Card>
          <CardHeader icon="flag-outline" title="Cilj" />
          <View style={styles.segmented}>
            {GOAL_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt}
                style={[styles.segment, goal === opt && styles.segmentActive]}
                onPress={() => setGoal(opt)}
              >
                <Text style={[styles.segmentText, goal === opt && styles.segmentTextActive]}>
                  {GOAL_LABEL[opt]}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.fieldLabel, { marginTop: 14 }]}>
            Svakodnevna aktivnost (izvan treninga, npr. posao)
          </Text>
          <View style={[styles.segmented, avgDailySteps !== null && styles.segmentedDisabled]}>
            {DAILY_ACTIVITY_OPTIONS.map((opt) => (
              <TouchableOpacity
                key={opt}
                style={[styles.segment, dailyActivityLevel === opt && styles.segmentActive]}
                onPress={() => setDailyActivityLevel(opt)}
                disabled={avgDailySteps !== null}
              >
                <Text style={[styles.segmentText, dailyActivityLevel === opt && styles.segmentTextActive]}>
                  {DAILY_ACTIVITY_LABEL[opt]}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          {avgDailySteps !== null ? (
            <Text style={styles.helperText}>
              Health Connect je povezan — koristimo stvarni prosjek od {avgDailySteps.toLocaleString('hr-HR')}{' '}
              koraka/dan umjesto izbora iznad (precizniji izračun). Isključi u Profil &gt; Trening ako
              želiš ručno birati.
            </Text>
          ) : (
            <Text style={styles.helperText}>Trening se računa posebno — ovo je samo za ostatak dana.</Text>
          )}

          <Text style={[styles.fieldLabel, { marginTop: 14 }]}>Ciljna kilaža (kg) — opcionalno</Text>
          <TextInput
            style={styles.input}
            keyboardType="decimal-pad"
            value={targetWeight}
            onChangeText={setTargetWeight}
            placeholder="npr. 80"
            placeholderTextColor={colors.textSecondary}
          />

          <Text style={[styles.fieldLabel, { marginTop: 12 }]}>Ciljni datum — opcionalno</Text>
          <TouchableOpacity style={styles.input} onPress={() => setDatePickerOpen(true)}>
            <Text style={targetDate ? styles.dateValueText : styles.dateValuePlaceholder}>
              {targetDate ? formatDateHr(targetDate) : 'Odaberi datum'}
            </Text>
          </TouchableOpacity>
          <FutureDatePicker
            visible={datePickerOpen}
            selectedDate={targetDate || null}
            minDate={addDays(todayStr(), 1)}
            onSelect={setTargetDate}
            onClose={() => setDatePickerOpen(false)}
          />
          {hasTarget && !targetValid && (
            <Text style={styles.errorText}>Kilaža mora biti broj veći od 0.</Text>
          )}

          <Text style={[styles.fieldLabel, { marginTop: 12 }]}>
            &bdquo;Ako-onda&ldquo; plan za prepreke — opcionalno, ali korisno
          </Text>
          <TextInput
            style={[styles.input, styles.multiline]}
            value={ifThenPlan}
            onChangeText={setIfThenPlan}
            placeholder='npr. "Ako nemam vremena za trening, radim 15-min verziju umjesto da preskočim."'
            placeholderTextColor={colors.textSecondary}
            multiline
          />
          <Text style={styles.helperText}>
            Konkretan plan za najčešću prepreku pomaže dugoročno više od same motivacije — prikazat
            će ti se kad sustav primijeti da popuštaš.
          </Text>

          <TouchableOpacity
            style={[styles.saveBtn, !targetValid && styles.saveBtnDisabled]}
            onPress={handleSave}
            disabled={!targetValid}
          >
            <Text style={styles.saveBtnText}>{saved ? 'Spremljeno ✓' : 'Spremi ciljeve'}</Text>
          </TouchableOpacity>
        </Card>

        <Card>
          <CardHeader icon="restaurant-outline" title="Dnevni ciljevi (izračunato)" />
          <Row label="Kalorije" value={`${(preview ?? profile).calorie_target} kcal`} />
          <Row label="Proteini" value={`${(preview ?? profile).protein_target_g} g`} />
          <Row label="Masti (minimum)" value={`${(preview ?? profile).fat_target_g} g`} />
          {preview && preview.weekly_rate_kg !== null && preview.weekly_rate_kg !== 0 && (
            <Row label="Tempo" value={`${preview.weekly_rate_kg > 0 ? '+' : ''}${preview.weekly_rate_kg} kg/tjedno`} />
          )}
          {preview?.unsafe_deadline && (
            <Text style={styles.warningText}>
              Zadani rok je prebrz za sigurnu stopu (mršavljenje najviše ~1%, mišićna masa ~0,5%
              tjelesne težine tjedno). Kalorije su prilagođene na sigurniji tempo
              {preview.realistic_date ? `, realniji datum: ${formatDateHr(preview.realistic_date)}.` : '.'}
            </Text>
          )}
          <Text style={styles.helperText}>
            Ovo se ažurira čim promijeniš nešto iznad — klikni &bdquo;Spremi ciljeve&ldquo; da se stvarno
            primijeni.
          </Text>
        </Card>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  container: { padding: 20, gap: 28 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  rowLabel: { color: colors.textMuted },
  rowValue: { color: colors.textPrimary, fontFamily: fonts.bold },
  warningText: { color: colors.warningText, fontSize: 12, marginTop: 8, lineHeight: 17 },
  helperText: { color: colors.textSecondary, fontSize: 11, marginTop: 6, lineHeight: 15 },
  errorText: { color: colors.danger, fontSize: 12, marginTop: 6 },
  fieldLabel: { color: colors.textMuted, fontSize: 13, fontFamily: fonts.semibold, marginBottom: 6 },
  input: {
    backgroundColor: colors.bg,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.textPrimary,
  },
  multiline: { minHeight: 70, textAlignVertical: 'top' },
  dateValueText: { color: colors.textPrimary, fontSize: 15 },
  dateValuePlaceholder: { color: colors.textSecondary, fontSize: 15 },
  segmented: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  segment: {
    flex: 1,
    minWidth: 90,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    backgroundColor: colors.card,
  },
  segmentedDisabled: { opacity: 0.5 },
  segmentActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  segmentText: { color: colors.textPrimary, fontSize: 13, fontFamily: fonts.medium },
  segmentTextActive: { color: colors.dark },
  saveBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 16,
  },
  saveBtnDisabled: { opacity: 0.5 },
  saveBtnText: { color: colors.dark, fontFamily: fonts.bold },
});
