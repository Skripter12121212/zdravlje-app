import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import {
  KeyboardAvoidingView,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getCardioLogsForRange, getLatestCheckIn, getProfile, getSetting, saveProfile, setSetting } from '@/db/queries';
import { calculateBodyFatPercent, calculateTargets, GOAL_LABEL, LOCATION_LABEL, SEX_LABEL } from '@/lib/calc';
import { addDays, formatDateHr, todayStr } from '@/lib/date';
import { cancelCreatineReminders } from '@/lib/notifications';
import { recognizeHomeEquipment } from '@/lib/ai';
import { FOCUS_GROUP_LABEL, FOCUS_GROUPS } from '@/lib/split';
import { ProfileForm } from '@/components/ProfileForm';
import { EXERCISE_EQUIPMENT_LABEL, HOME_EQUIPMENT, type CheckIn, type Profile } from '@/lib/types';

const WEEKDAY_LABELS = ['Pon', 'Uto', 'Sri', 'Čet', 'Pet', 'Sub', 'Ned'];
const DEFAULT_TRAINING_MINUTES = [45, 45, 45, 45, 45, 45, 45];

/** % tjelesne masti iz zadnjeg check-ina (ako su unesene potrebne mjere), za precizniji protein. */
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

export default function ProfilScreen() {
  const db = useSQLiteContext();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [editing, setEditing] = useState(false);
  const [apiKey, setApiKey] = useState('');
  const [dislikes, setDislikes] = useState('');
  const [aiSaved, setAiSaved] = useState(false);
  const [focusGroups, setFocusGroups] = useState<string[]>([]);
  const [trainingMinutes, setTrainingMinutes] = useState<number[]>(DEFAULT_TRAINING_MINUTES);
  const [homeEquipment, setHomeEquipment] = useState<string[]>([]);
  const [equipmentDescription, setEquipmentDescription] = useState('');
  const [recognizingEquipment, setRecognizingEquipment] = useState(false);
  const [equipmentError, setEquipmentError] = useState('');
  const [trainingSaved, setTrainingSaved] = useState(false);
  const [creatineEnabled, setCreatineEnabled] = useState(false);
  const [creatineStartDate, setCreatineStartDate] = useState<string | null>(null);
  const [metabolismAdjustment, setMetabolismAdjustment] = useState(0);
  const [latestCheckIn, setLatestCheckIn] = useState<CheckIn | null>(null);

  const load = useCallback(async () => {
    setProfile(await getProfile(db));
    setApiKey((await getSetting(db, 'gemini_api_key')) ?? '');
    setDislikes((await getSetting(db, 'dislikes')) ?? '');
    const focusRaw = await getSetting(db, 'focus_muscle_groups');
    setFocusGroups(focusRaw ? JSON.parse(focusRaw) : []);
    const minutesRaw = await getSetting(db, 'training_minutes_per_weekday');
    setTrainingMinutes(minutesRaw ? JSON.parse(minutesRaw) : DEFAULT_TRAINING_MINUTES);
    const equipmentRaw = await getSetting(db, 'home_equipment');
    setHomeEquipment(equipmentRaw ? JSON.parse(equipmentRaw) : []);
    setCreatineEnabled((await getSetting(db, 'creatine_enabled')) === '1');
    setCreatineStartDate(await getSetting(db, 'creatine_start_date'));
    const adjustmentRaw = await getSetting(db, 'metabolism_adjustment_kcal');
    setMetabolismAdjustment(adjustmentRaw ? Number(adjustmentRaw) : 0);
    setLatestCheckIn(await getLatestCheckIn(db));
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const saveAiSettings = async () => {
    await setSetting(db, 'gemini_api_key', apiKey.trim());
    await setSetting(db, 'dislikes', dislikes.trim());
    setAiSaved(true);
    setTimeout(() => setAiSaved(false), 2000);
  };

  const saveTrainingSettings = async () => {
    await setSetting(db, 'focus_muscle_groups', JSON.stringify(focusGroups));
    await setSetting(db, 'training_minutes_per_weekday', JSON.stringify(trainingMinutes));
    await setSetting(db, 'home_equipment', JSON.stringify(homeEquipment));

    if (profile) {
      const strengthMinutes = trainingMinutes.reduce((sum, m) => sum + m, 0);
      const cardioLogs = await getCardioLogsForRange(db, addDays(todayStr(), -6), todayStr());
      const metabolismAdjustmentRaw = await getSetting(db, 'metabolism_adjustment_kcal');
      const calc = calculateTargets({
        age: profile.age,
        height_cm: profile.height_cm,
        weight_kg: profile.weight_kg,
        sex: profile.sex,
        goal: profile.goal,
        days_per_week: profile.days_per_week,
        daily_activity_level: profile.daily_activity_level,
        target_weight_kg: profile.target_weight_kg,
        target_date: profile.target_date,
        weekly_strength_minutes: strengthMinutes,
        weekly_cardio_sessions: cardioLogs.map((c) => ({ type: c.type, duration_minutes: c.duration_minutes })),
        metabolism_adjustment_kcal: metabolismAdjustmentRaw ? Number(metabolismAdjustmentRaw) : 0,
        body_fat_percent: latestBodyFatPercent(profile, latestCheckIn),
      });
      const updated = { ...profile, calorie_target: calc.calorie_target, protein_target_g: calc.protein_target_g };
      await saveProfile(db, updated);
      setProfile(updated);
    }

    setTrainingSaved(true);
    setTimeout(() => setTrainingSaved(false), 2000);
  };

  function toggleFocusGroup(group: string) {
    setFocusGroups((groups) => {
      const next = groups.includes(group) ? groups.filter((g) => g !== group) : [...groups, group];
      setSetting(db, 'focus_muscle_groups', JSON.stringify(next));
      return next;
    });
  }

  function toggleHomeEquipment(item: string) {
    setHomeEquipment((items) => {
      const next = items.includes(item) ? items.filter((i) => i !== item) : [...items, item];
      setSetting(db, 'home_equipment', JSON.stringify(next));
      return next;
    });
  }

  const handleRecognizeEquipment = async () => {
    if (!equipmentDescription.trim()) return;
    setRecognizingEquipment(true);
    setEquipmentError('');
    try {
      const recognized = await recognizeHomeEquipment(db, equipmentDescription.trim());
      setHomeEquipment((items) => {
        const next = Array.from(new Set([...items, ...recognized]));
        setSetting(db, 'home_equipment', JSON.stringify(next));
        return next;
      });
      if (recognized.length === 0) {
        setEquipmentError('AI nije prepoznao nijednu opremu s popisa u tom opisu.');
      }
    } catch (e) {
      setEquipmentError(e instanceof Error ? e.message : 'Prepoznavanje opreme nije uspjelo.');
    } finally {
      setRecognizingEquipment(false);
    }
  };

  function updateMinutesForDay(index: number, delta: number) {
    setTrainingMinutes((mins) => {
      const next = mins.map((m, i) => (i === index ? Math.max(0, Math.min(150, m + delta)) : m));
      setSetting(db, 'training_minutes_per_weekday', JSON.stringify(next));
      return next;
    });
  }

  async function handleToggleCreatineEnabled() {
    if (creatineEnabled) {
      await setSetting(db, 'creatine_enabled', '0');
      const idsRaw = await getSetting(db, `creatine_reminder_ids_${todayStr()}`);
      if (idsRaw) await cancelCreatineReminders(JSON.parse(idsRaw));
      setCreatineEnabled(false);
    } else {
      await setSetting(db, 'creatine_enabled', '1');
      if (!creatineStartDate) {
        const start = todayStr();
        await setSetting(db, 'creatine_start_date', start);
        setCreatineStartDate(start);
      }
      setCreatineEnabled(true);
    }
  }

  if (!profile) return null;

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior="height">
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.card}>
          <Row label="Dob" value={`${profile.age} god.`} />
          <Row label="Visina" value={`${profile.height_cm} cm`} />
          <Row label="Kilaža" value={`${profile.weight_kg} kg`} />
          <Row label="Spol" value={SEX_LABEL[profile.sex]} />
          <Row label="Cilj" value={GOAL_LABEL[profile.goal]} />
          <Row label="Trenira" value={LOCATION_LABEL[profile.location]} />
          <Row label="Dana tjedno" value={String(profile.days_per_week)} />
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Dnevni ciljevi</Text>
          <Row label="Kalorije" value={`${profile.calorie_target} kcal`} />
          <Row label="Proteini" value={`${profile.protein_target_g} g`} />
          {metabolismAdjustment !== 0 && (
            <Text style={styles.helperText}>
              Uključena je korekcija od {metabolismAdjustment > 0 ? '+' : ''}
              {metabolismAdjustment} kcal/dan na temelju tvog stvarnog praćenja (kilaža + obroci) —
              formula je prilagođena tvom pravom metabolizmu.
            </Text>
          )}
        </View>

        {profile.target_weight_kg && profile.target_date && (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>Cilj s rokom</Text>
            <Row label="Ciljna kilaža" value={`${profile.target_weight_kg} kg`} />
            <Row label="Ciljni datum" value={formatDateHr(profile.target_date)} />
            {(() => {
              const calc = calculateTargets({
                age: profile.age,
                height_cm: profile.height_cm,
                weight_kg: profile.weight_kg,
                sex: profile.sex,
                goal: profile.goal,
                days_per_week: profile.days_per_week,
                daily_activity_level: profile.daily_activity_level,
                weekly_strength_minutes: trainingMinutes.reduce((sum, m) => sum + m, 0),
                target_weight_kg: profile.target_weight_kg,
                target_date: profile.target_date,
                body_fat_percent: latestBodyFatPercent(profile, latestCheckIn),
              });
              return (
                <>
                  {calc.weekly_rate_kg !== null && calc.weekly_rate_kg !== 0 ? (
                    <Row label="Tempo" value={`${calc.weekly_rate_kg > 0 ? '+' : ''}${calc.weekly_rate_kg} kg/tjedno`} />
                  ) : (
                    <Row label="Tempo" value="Ciljna kilaža dosegnuta — održavanje" />
                  )}
                  {calc.unsafe_deadline && (
                    <Text style={styles.warningText}>
                      Rok je prebrz za sigurnu stopu — kalorije su prilagođene na sigurniji tempo
                      {calc.realistic_date ? `, realniji datum: ${formatDateHr(calc.realistic_date)}.` : '.'}
                    </Text>
                  )}
                </>
              );
            })()}
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>AI i preference</Text>
          <Text style={styles.fieldLabel}>Gemini API ključ</Text>
          <TextInput
            importantForAutofill="no"
            style={styles.input}
            value={apiKey}
            onChangeText={setApiKey}
            placeholder="Zalijepi svoj Gemini API ključ"
            placeholderTextColor="#A6B5AC"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Text style={styles.helperText}>
            Besplatan ključ dobiješ na aistudio.google.com. Koristi se za prepoznavanje obroka sa
            slike. Ključ ostaje samo u aplikaciji na tvom telefonu.
          </Text>
          <Text style={[styles.fieldLabel, { marginTop: 12 }]}>Alergije / namirnice koje ne jedeš</Text>
          <TextInput
            importantForAutofill="no"
            style={[styles.input, styles.multiline]}
            value={dislikes}
            onChangeText={setDislikes}
            placeholder="Npr. laktoza, kikiriki, gljive..."
            placeholderTextColor="#A6B5AC"
            multiline
          />
          <TouchableOpacity style={styles.saveAiBtn} onPress={saveAiSettings}>
            <Text style={styles.saveAiBtnText}>{aiSaved ? 'Spremljeno ✓' : 'Spremi AI postavke'}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Postavke treninga</Text>
          <Text style={styles.helperText}>
            Koliko vremena odvojiš za trening tjedno utječe i na dnevni cilj kalorija ispod - što
            više i duže treniraš, to se cilj automatski malo povećava kad spremiš promjene.
          </Text>
          <Text style={[styles.fieldLabel, { marginTop: 10 }]}>
            Dodatni fokus (dijelovi tijela koje želiš najviše naglasiti — možeš odabrati više)
          </Text>
          <View style={styles.chipRow}>
            {FOCUS_GROUPS.map((g) => {
              const active = focusGroups.includes(g);
              return (
                <TouchableOpacity
                  key={g}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => toggleFocusGroup(g)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {FOCUS_GROUP_LABEL[g]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <Text style={styles.helperText}>
            Napomena: ciljani gubitak masnoće na jednom dijelu tijela (&bdquo;spot reduction&ldquo;) ne postoji —
            mršavljenje dolazi od ukupnog kalorijskog deficita. Odabrani fokus znači da ti trening
            daje dodatnu vježbu za taj dio tijela (jača i oblikuje mišić ispod), dok kalorijski cilj
            u profilu i dalje vodi gubitak masnoće općenito.
          </Text>

          <Text style={[styles.fieldLabel, { marginTop: 14 }]}>
            Koliko dugo možeš vježbati pojedini dan (minute)
          </Text>
          {WEEKDAY_LABELS.map((label, i) => (
            <View key={label} style={styles.dayMinutesRow}>
              <Text style={styles.dayMinutesLabel}>{label}</Text>
              <View style={styles.stepperRow}>
                <TouchableOpacity style={styles.stepperBtnSmall} onPress={() => updateMinutesForDay(i, -15)}>
                  <Text style={styles.stepperBtnText}>−</Text>
                </TouchableOpacity>
                <Text style={styles.stepperValueSmall}>{trainingMinutes[i]}</Text>
                <TouchableOpacity style={styles.stepperBtnSmall} onPress={() => updateMinutesForDay(i, 15)}>
                  <Text style={styles.stepperBtnText}>+</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))}
          <Text style={styles.helperText}>0 minuta znači da taj dan preskačeš trening bez obzira na raspored.</Text>

          {profile.location === 'kuca' && (
            <>
              <Text style={[styles.fieldLabel, { marginTop: 14 }]}>
                Oprema koju imaš kod kuće (tjelesna težina je uvijek dostupna)
              </Text>
              <Text style={styles.helperText}>
                Umjesto da klikaš ispod, možeš jednostavno opisati svojim riječima što imaš, pa neka
                AI prepozna i označi odgovarajuće kategorije (i dalje možeš ručno ispraviti).
              </Text>
              <TextInput
                style={[styles.input, styles.multiline]}
                value={equipmentDescription}
                onChangeText={setEquipmentDescription}
                placeholder='npr. "imam podesive bučice do 20kg, traku za otpor i klupu"'
                multiline
              />
              <TouchableOpacity
                style={[styles.saveAiBtn, recognizingEquipment && styles.disableBtn, { marginTop: 8 }]}
                onPress={handleRecognizeEquipment}
                disabled={recognizingEquipment}
              >
                <Text style={styles.saveAiBtnText}>
                  {recognizingEquipment ? 'Prepoznajem...' : 'Prepoznaj opremu (AI)'}
                </Text>
              </TouchableOpacity>
              {equipmentError ? <Text style={styles.errorText}>{equipmentError}</Text> : null}
              <View style={[styles.chipRow, { marginTop: 10 }]}>
                {HOME_EQUIPMENT.map((item) => {
                  const active = homeEquipment.includes(item);
                  return (
                    <TouchableOpacity
                      key={item}
                      style={[styles.chip, active && styles.chipActive]}
                      onPress={() => toggleHomeEquipment(item)}
                    >
                      <Text style={[styles.chipText, active && styles.chipTextActive]}>
                        {EXERCISE_EQUIPMENT_LABEL[item]}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
              <Text style={styles.helperText}>
                Ako ništa ne označiš, prikazuju se sve vježbe (pretpostavka da imaš sve). Označi što
                stvarno imaš da ti trening prikazuje samo izvedive vježbe.
              </Text>
            </>
          )}

          <TouchableOpacity style={styles.saveAiBtn} onPress={saveTrainingSettings}>
            <Text style={styles.saveAiBtnText}>
              {trainingSaved
                ? `Spremljeno ✓ · Cilj: ${profile?.calorie_target ?? 0} kcal`
                : 'Spremi postavke treninga'}
            </Text>
          </TouchableOpacity>
        </View>

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Postavke kreatina</Text>
          <Text style={styles.helperText}>
            Kreatin je opcionalan. Kad ga uključiš, na Početnoj dobivaš preporučenu dozu, praćenje
            od kada ga koristiš, satne podsjetnike za uzimanje (od 12h) i malo povećan cilj vode.
          </Text>
          {creatineEnabled && creatineStartDate && (
            <Text style={[styles.fieldLabel, { marginTop: 10 }]}>
              Koristiš ga od {formatDateHr(creatineStartDate)}.
            </Text>
          )}
          <TouchableOpacity
            style={[styles.saveAiBtn, creatineEnabled && styles.disableBtn, { marginTop: 10 }]}
            onPress={handleToggleCreatineEnabled}
          >
            <Text style={[styles.saveAiBtnText, creatineEnabled && styles.disableBtnText]}>
              {creatineEnabled ? 'Prestani pratiti kreatin' : 'Uključi praćenje kreatina'}
            </Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.editBtn} onPress={() => setEditing(true)}>
          <Text style={styles.editBtnText}>Uredi profil</Text>
        </TouchableOpacity>
      </ScrollView>
      </KeyboardAvoidingView>

      <Modal visible={editing} animationType="slide" onRequestClose={() => setEditing(false)}>
        <SafeAreaView style={styles.safe}>
          <KeyboardAvoidingView style={styles.flex} behavior="height">
          <ScrollView contentContainerStyle={styles.container}>
            <Text style={styles.modalTitle}>Uredi profil</Text>
            <ProfileForm
              initial={profile}
              submitLabel="Spremi promjene"
              onSubmit={async (values) => {
                await saveProfile(db, values);
                setEditing(false);
                load();
              }}
            />
            <TouchableOpacity style={styles.cancelBtn} onPress={() => setEditing(false)}>
              <Text style={styles.cancelBtnText}>Odustani</Text>
            </TouchableOpacity>
          </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8F6' },
  flex: { flex: 1 },
  container: { padding: 20, gap: 16 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 16, gap: 4 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#1C2B23', marginBottom: 6 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
    borderTopWidth: 1,
    borderTopColor: '#EEF2F0',
  },
  rowLabel: { color: '#4F6A5C' },
  rowValue: { color: '#1C2B23', fontWeight: '700' },
  warningText: { color: '#A15C1E', fontSize: 12, marginTop: 8, lineHeight: 17 },
  errorText: { color: '#B3261E', fontSize: 12, marginTop: 6, lineHeight: 16 },
  fieldLabel: { color: '#4F6A5C', fontSize: 13, fontWeight: '600', marginBottom: 6 },
  input: {
    backgroundColor: '#F4F8F6',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#1C2B23',
  },
  multiline: { minHeight: 60, textAlignVertical: 'top' },
  helperText: { color: '#7A8B82', fontSize: 11, marginTop: 6, lineHeight: 15 },
  saveAiBtn: {
    backgroundColor: '#E8F2EC',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 14,
  },
  saveAiBtnText: { color: '#2E7D5B', fontWeight: '700' },
  disableBtn: { backgroundColor: '#FBEAEA' },
  disableBtnText: { color: '#C0392B' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: '#D7E0DB',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#fff',
  },
  chipActive: { backgroundColor: '#2E7D5B', borderColor: '#2E7D5B' },
  chipText: { color: '#1C2B23', fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: '#fff' },
  dayMinutesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  dayMinutesLabel: { color: '#1C2B23', fontWeight: '600', fontSize: 14, width: 40 },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepperBtnSmall: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#2E7D5B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBtnText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  stepperValueSmall: { fontSize: 15, fontWeight: '700', color: '#1C2B23', minWidth: 32, textAlign: 'center' },
  editBtn: { backgroundColor: '#2E7D5B', borderRadius: 12, paddingVertical: 14, alignItems: 'center' },
  editBtnText: { color: '#fff', fontWeight: '700' },
  modalTitle: { fontSize: 22, fontWeight: '800', color: '#1C2B23', marginBottom: 10 },
  cancelBtn: { paddingVertical: 12, alignItems: 'center' },
  cancelBtnText: { color: '#7A8B82', fontWeight: '600' },
});
