import { useMemo, useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { calculateTargets, GOAL_LABEL, LOCATION_LABEL, SEX_LABEL } from '@/lib/calc';
import { addDays, formatDateHr, todayStr } from '@/lib/date';
import { DAILY_ACTIVITY_LABEL, DAILY_ACTIVITY_LEVELS, type DailyActivityLevel, type Goal, type Location, type Profile, type Sex } from '@/lib/types';
import { colors, fonts } from '@/lib/theme';
import { FutureDatePicker } from '@/components/FutureDatePicker';

type FormValues = Omit<Profile, 'id' | 'created_at' | 'updated_at'>;

interface Props {
  initial?: Partial<FormValues>;
  submitLabel: string;
  onSubmit: (values: FormValues) => void;
}

const SEX_OPTIONS: Sex[] = ['muski', 'zenski'];
const GOAL_OPTIONS: Goal[] = ['mrsavljenje', 'misicna_masa', 'oboje'];
const LOCATION_OPTIONS: Location[] = ['teretana', 'kuca'];
const DAILY_ACTIVITY_OPTIONS: DailyActivityLevel[] = [...DAILY_ACTIVITY_LEVELS];

export function ProfileForm({ initial, submitLabel, onSubmit }: Props) {
  const [age, setAge] = useState(initial?.age ? String(initial.age) : '');
  const [height, setHeight] = useState(initial?.height_cm ? String(initial.height_cm) : '');
  const [weight, setWeight] = useState(initial?.weight_kg ? String(initial.weight_kg) : '');
  const [sex, setSex] = useState<Sex>(initial?.sex ?? 'muski');
  const [goal, setGoal] = useState<Goal>(initial?.goal ?? 'mrsavljenje');
  const [location, setLocation] = useState<Location>(initial?.location ?? 'teretana');
  const [dailyActivityLevel, setDailyActivityLevel] = useState<DailyActivityLevel>(
    initial?.daily_activity_level ?? 'sjedeci'
  );
  const [daysPerWeek, setDaysPerWeek] = useState(initial?.days_per_week ?? 3);
  const [targetWeight, setTargetWeight] = useState(
    initial?.target_weight_kg ? String(initial.target_weight_kg) : ''
  );
  const [targetDate, setTargetDate] = useState(initial?.target_date ?? '');
  const [ifThenPlan, setIfThenPlan] = useState(initial?.if_then_plan ?? '');
  const [datePickerOpen, setDatePickerOpen] = useState(false);

  const parsedAge = parseInt(age, 10);
  const parsedHeight = parseFloat(height);
  const parsedWeight = parseFloat(weight);

  const valid =
    Number.isFinite(parsedAge) &&
    parsedAge > 0 &&
    Number.isFinite(parsedHeight) &&
    parsedHeight > 0 &&
    Number.isFinite(parsedWeight) &&
    parsedWeight > 0;

  const parsedTargetWeight = parseFloat(targetWeight);
  const dateValid = /^\d{4}-\d{2}-\d{2}$/.test(targetDate) && new Date(targetDate) > new Date();
  const hasTarget = targetWeight.trim() !== '' && targetDate.trim() !== '';
  const targetValid = !hasTarget || (Number.isFinite(parsedTargetWeight) && parsedTargetWeight > 0 && dateValid);

  const preview = useMemo(() => {
    if (!valid) return null;
    return calculateTargets({
      age: parsedAge,
      height_cm: parsedHeight,
      weight_kg: parsedWeight,
      sex,
      goal,
      days_per_week: daysPerWeek,
      daily_activity_level: dailyActivityLevel,
      target_weight_kg: hasTarget && targetValid ? parsedTargetWeight : null,
      target_date: hasTarget && targetValid ? targetDate : null,
    });
  }, [
    valid,
    parsedAge,
    parsedHeight,
    parsedWeight,
    sex,
    goal,
    daysPerWeek,
    dailyActivityLevel,
    hasTarget,
    targetValid,
    parsedTargetWeight,
    targetDate,
  ]);

  function handleSubmit() {
    if (!valid || !preview || !targetValid) return;
    onSubmit({
      age: parsedAge,
      height_cm: parsedHeight,
      weight_kg: parsedWeight,
      sex,
      goal,
      location,
      days_per_week: daysPerWeek,
      daily_activity_level: dailyActivityLevel,
      target_weight_kg: hasTarget ? parsedTargetWeight : null,
      target_date: hasTarget ? targetDate : null,
      if_then_plan: ifThenPlan.trim() === '' ? null : ifThenPlan.trim(),
      calorie_target: preview.calorie_target,
      protein_target_g: preview.protein_target_g,
      fat_target_g: preview.fat_target_g,
    });
  }

  return (
    <View style={styles.container}>
      <Field label="Dob (godine)">
        <TextInput
          importantForAutofill="no"
          style={styles.input}
          keyboardType="number-pad"
          value={age}
          onChangeText={setAge}
          placeholder="npr. 30"
        />
      </Field>

      <Field label="Visina (cm)">
        <TextInput
          importantForAutofill="no"
          style={styles.input}
          keyboardType="decimal-pad"
          value={height}
          onChangeText={setHeight}
          placeholder="npr. 180"
        />
      </Field>

      <Field label="Trenutna kilaža (kg)">
        <TextInput
          importantForAutofill="no"
          style={styles.input}
          keyboardType="decimal-pad"
          value={weight}
          onChangeText={setWeight}
          placeholder="npr. 85"
        />
      </Field>

      <Field label="Spol">
        <Segmented options={SEX_OPTIONS} value={sex} onChange={setSex} labels={SEX_LABEL} />
      </Field>

      <Field label="Cilj">
        <Segmented options={GOAL_OPTIONS} value={goal} onChange={setGoal} labels={GOAL_LABEL} />
      </Field>

      <Field label="Gdje trenira">
        <Segmented options={LOCATION_OPTIONS} value={location} onChange={setLocation} labels={LOCATION_LABEL} />
      </Field>

      <Field label="Svakodnevna aktivnost (izvan treninga, npr. posao)">
        <Segmented
          options={DAILY_ACTIVITY_OPTIONS}
          value={dailyActivityLevel}
          onChange={setDailyActivityLevel}
          labels={DAILY_ACTIVITY_LABEL}
        />
        <Text style={styles.fieldHint}>Trening se računa posebno — ovo je samo za ostatak dana.</Text>
      </Field>

      <Field label={`Dana treninga tjedno: ${daysPerWeek}`}>
        <View style={styles.stepperRow}>
          <TouchableOpacity
            style={styles.stepperBtn}
            onPress={() => setDaysPerWeek((d) => Math.max(0, d - 1))}
          >
            <Text style={styles.stepperBtnText}>−</Text>
          </TouchableOpacity>
          <Text style={styles.stepperValue}>{daysPerWeek}</Text>
          <TouchableOpacity
            style={styles.stepperBtn}
            onPress={() => setDaysPerWeek((d) => Math.min(7, d + 1))}
          >
            <Text style={styles.stepperBtnText}>+</Text>
          </TouchableOpacity>
        </View>
      </Field>

      <Field label="Ciljna kilaža (kg) — opcionalno">
        <TextInput
          importantForAutofill="no"
          style={styles.input}
          keyboardType="decimal-pad"
          value={targetWeight}
          onChangeText={setTargetWeight}
          placeholder="npr. 80"
        />
      </Field>

      <Field label="Ciljni datum — opcionalno">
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
      </Field>

      <Field label='"Ako-onda" plan za prepreke — opcionalno, ali korisno'>
        <TextInput
          importantForAutofill="no"
          style={[styles.input, styles.multiline]}
          value={ifThenPlan}
          onChangeText={setIfThenPlan}
          placeholder='npr. "Ako nemam vremena za trening, radim 15-min verziju umjesto da preskočim."'
          multiline
          numberOfLines={3}
        />
        <Text style={styles.fieldHint}>
          Konkretan plan za najčešću prepreku pomaže dugoročno više od same motivacije — prikazat
          će ti se kad sustav primijeti da popuštaš.
        </Text>
      </Field>

      {preview && (
        <View style={styles.previewBox}>
          <Text style={styles.previewTitle}>Izračunati dnevni ciljevi</Text>
          <Text style={styles.previewLine}>Kalorije: {preview.calorie_target} kcal</Text>
          <Text style={styles.previewLine}>Proteini: {preview.protein_target_g} g</Text>
          <Text style={styles.previewLine}>Masti (minimum): {preview.fat_target_g} g</Text>
          <Text style={styles.previewHint}>
            BMR {preview.bmr} kcal · TDEE {preview.tdee} kcal
          </Text>
          {preview.weekly_rate_kg !== null && preview.weekly_rate_kg !== 0 && (
            <Text style={styles.previewLine}>
              Tempo: {preview.weekly_rate_kg > 0 ? '+' : ''}
              {preview.weekly_rate_kg} kg/tjedno
            </Text>
          )}
          {preview.unsafe_deadline && (
            <Text style={styles.warningText}>
              Zadani rok je prebrz za sigurno postizanje cilja (mršavljenje najviše ~1%, mišićna
              masa ~0,5% tjelesne težine tjedno). Kalorije su prilagođene na sigurnu stopu
              {preview.realistic_date ? ` — realniji datum bio bi oko ${preview.realistic_date}.` : '.'}
            </Text>
          )}
        </View>
      )}

      <TouchableOpacity
        style={[styles.submitBtn, (!valid || !targetValid) && styles.submitBtnDisabled]}
        onPress={handleSubmit}
        disabled={!valid || !targetValid}
      >
        <Text style={styles.submitBtnText}>{submitLabel}</Text>
      </TouchableOpacity>
    </View>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

function Segmented<T extends string>({
  options,
  value,
  onChange,
  labels,
}: {
  options: T[];
  value: T;
  onChange: (v: T) => void;
  labels: Record<T, string>;
}) {
  return (
    <View style={styles.segmented}>
      {options.map((opt) => {
        const active = opt === value;
        return (
          <TouchableOpacity
            key={opt}
            style={[styles.segment, active && styles.segmentActive]}
            onPress={() => onChange(opt)}
          >
            <Text style={[styles.segmentText, active && styles.segmentTextActive]}>{labels[opt]}</Text>
          </TouchableOpacity>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { gap: 4 },
  field: { marginBottom: 18 },
  label: { fontSize: 14, fontFamily: fonts.semibold, color: colors.textPrimary, marginBottom: 8 },
  fieldHint: { fontSize: 11, color: colors.textSecondary, marginTop: 6 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 16,
    color: colors.textPrimary,
    backgroundColor: colors.card,
  },
  multiline: { minHeight: 70, textAlignVertical: 'top' },
  dateValueText: { color: colors.textPrimary, fontSize: 16 },
  dateValuePlaceholder: { color: colors.textMuted, fontSize: 16 },
  segmented: { flexDirection: 'row', gap: 8 },
  segment: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    backgroundColor: colors.card,
  },
  segmentActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  segmentText: { color: colors.textPrimary, fontSize: 13, fontFamily: fonts.medium },
  segmentTextActive: { color: colors.dark },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  stepperBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBtnText: { color: colors.dark, fontSize: 20, fontFamily: fonts.bold },
  stepperValue: {
    fontSize: 18,
    fontFamily: fonts.semibold,
    minWidth: 24,
    textAlign: 'center',
    color: colors.textPrimary,
  },
  previewBox: {
    backgroundColor: colors.primaryTint,
    borderRadius: 12,
    padding: 16,
    marginBottom: 20,
  },
  previewTitle: { fontFamily: fonts.bold, marginBottom: 6, color: colors.textPrimary },
  previewLine: { fontSize: 15, color: colors.textPrimary },
  previewHint: { fontSize: 12, color: colors.textMuted, marginTop: 6 },
  errorText: { color: colors.danger, fontSize: 12, marginTop: 6 },
  warningText: { color: colors.warningText, fontSize: 12, marginTop: 10, lineHeight: 17 },
  submitBtn: {
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginBottom: 32,
  },
  submitBtnDisabled: { opacity: 0.5 },
  submitBtnText: { color: colors.dark, fontSize: 16, fontFamily: fonts.bold },
});
