import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  getCardioLogsForRange,
  getLatestCheckIn,
  getProfile,
  getSetting,
  saveProfile,
  setSetting,
} from '@/db/queries';
import { calculateBodyFatPercent, calculateTargets, LOCATION_LABEL } from '@/lib/calc';
import { addDays, todayStr } from '@/lib/date';
import { recognizeHomeEquipment } from '@/lib/ai';
import { FOCUS_GROUP_LABEL, FOCUS_GROUPS } from '@/lib/split';
import { connectHealthConnectSteps, getAvgDailyStepsForCalc, isHealthConnectAvailable } from '@/lib/stepsConnect';
import { connectHealthConnectSleep } from '@/lib/sleepConnect';
import { Card } from '@/components/ui/Card';
import { CardHeader } from '@/components/ui/CardHeader';
import { colors, fonts } from '@/lib/theme';
import { EXERCISE_EQUIPMENT_LABEL, HOME_EQUIPMENT, type CheckIn, type Location, type Profile } from '@/lib/types';

const WEEKDAY_LABELS = ['Pon', 'Uto', 'Sri', 'Čet', 'Pet', 'Sub', 'Ned'];
const DEFAULT_TRAINING_MINUTES = [45, 45, 45, 45, 45, 45, 45];
const LOCATION_OPTIONS: Location[] = ['teretana', 'kuca'];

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

export default function TreningPostavkeScreen() {
  const db = useSQLiteContext();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [latestCheckIn, setLatestCheckIn] = useState<CheckIn | null>(null);
  const [focusGroups, setFocusGroups] = useState<string[]>([]);
  const [trainingMinutes, setTrainingMinutes] = useState<number[]>(DEFAULT_TRAINING_MINUTES);
  const [homeEquipment, setHomeEquipment] = useState<string[]>([]);
  const [equipmentDescription, setEquipmentDescription] = useState('');
  const [recognizingEquipment, setRecognizingEquipment] = useState(false);
  const [equipmentError, setEquipmentError] = useState('');
  const [trainingSaved, setTrainingSaved] = useState(false);
  const [location, setLocation] = useState<Location>('teretana');
  const [daysPerWeek, setDaysPerWeek] = useState(3);
  const [healthConnectEnabled, setHealthConnectEnabled] = useState(false);
  const [healthConnectAvailable, setHealthConnectAvailable] = useState<boolean | null>(null);
  const [connectingHealthConnect, setConnectingHealthConnect] = useState(false);
  const [healthConnectError, setHealthConnectError] = useState('');
  const [sleepEnabled, setSleepEnabled] = useState(false);
  const [connectingSleep, setConnectingSleep] = useState(false);
  const [sleepError, setSleepError] = useState('');

  const load = useCallback(async () => {
    const p = await getProfile(db);
    setProfile(p);
    if (p) {
      setLocation(p.location);
      setDaysPerWeek(p.days_per_week);
    }
    setLatestCheckIn(await getLatestCheckIn(db));
    const focusRaw = await getSetting(db, 'focus_muscle_groups');
    setFocusGroups(focusRaw ? JSON.parse(focusRaw) : []);
    const minutesRaw = await getSetting(db, 'training_minutes_per_weekday');
    setTrainingMinutes(minutesRaw ? JSON.parse(minutesRaw) : DEFAULT_TRAINING_MINUTES);
    const equipmentRaw = await getSetting(db, 'home_equipment');
    setHomeEquipment(equipmentRaw ? JSON.parse(equipmentRaw) : []);
    setHealthConnectEnabled((await getSetting(db, 'health_connect_enabled')) === '1');
    setHealthConnectAvailable(await isHealthConnectAvailable());
    setSleepEnabled((await getSetting(db, 'health_connect_sleep_enabled')) === '1');
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const saveTrainingSettings = async () => {
    await setSetting(db, 'focus_muscle_groups', JSON.stringify(focusGroups));
    await setSetting(db, 'training_minutes_per_weekday', JSON.stringify(trainingMinutes));
    await setSetting(db, 'home_equipment', JSON.stringify(homeEquipment));

    if (profile) {
      const strengthMinutes = trainingMinutes.reduce((sum, m) => sum + m, 0);
      const cardioLogs = await getCardioLogsForRange(db, addDays(todayStr(), -6), todayStr());
      const metabolismAdjustmentRaw = await getSetting(db, 'metabolism_adjustment_kcal');
      const avgDailySteps = await getAvgDailyStepsForCalc(db);
      const calc = calculateTargets({
        age: profile.age,
        height_cm: profile.height_cm,
        weight_kg: profile.weight_kg,
        sex: profile.sex,
        goal: profile.goal,
        days_per_week: daysPerWeek,
        daily_activity_level: profile.daily_activity_level,
        avg_daily_steps: avgDailySteps,
        target_weight_kg: profile.target_weight_kg,
        target_date: profile.target_date,
        weekly_strength_minutes: strengthMinutes,
        weekly_cardio_sessions: cardioLogs.map((c) => ({ type: c.type, duration_minutes: c.duration_minutes })),
        metabolism_adjustment_kcal: metabolismAdjustmentRaw ? Number(metabolismAdjustmentRaw) : 0,
        body_fat_percent: latestBodyFatPercent(profile, latestCheckIn),
      });
      const updated: Profile = {
        ...profile,
        location,
        days_per_week: daysPerWeek,
        calorie_target: calc.calorie_target,
        protein_target_g: calc.protein_target_g,
        fat_target_g: calc.fat_target_g,
      };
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

  const handleConnectHealthConnect = async () => {
    setConnectingHealthConnect(true);
    setHealthConnectError('');
    try {
      const granted = await connectHealthConnectSteps();
      if (granted) {
        await setSetting(db, 'health_connect_enabled', '1');
        setHealthConnectEnabled(true);
      } else {
        setHealthConnectError('Dozvola za korake nije odobrena.');
      }
    } catch (e) {
      setHealthConnectError(e instanceof Error ? e.message : 'Povezivanje nije uspjelo.');
    } finally {
      setConnectingHealthConnect(false);
    }
  };

  const handleDisconnectHealthConnect = async () => {
    await setSetting(db, 'health_connect_enabled', '0');
    setHealthConnectEnabled(false);
  };

  const handleConnectSleep = async () => {
    setConnectingSleep(true);
    setSleepError('');
    try {
      const granted = await connectHealthConnectSleep();
      if (granted) {
        await setSetting(db, 'health_connect_sleep_enabled', '1');
        setSleepEnabled(true);
      } else {
        setSleepError('Dozvola za spavanje nije odobrena.');
      }
    } catch (e) {
      setSleepError(e instanceof Error ? e.message : 'Povezivanje nije uspjelo.');
    } finally {
      setConnectingSleep(false);
    }
  };

  const handleDisconnectSleep = async () => {
    await setSetting(db, 'health_connect_sleep_enabled', '0');
    setSleepEnabled(false);
  };

  function updateMinutesForDay(index: number, delta: number) {
    setTrainingMinutes((mins) => {
      const next = mins.map((m, i) => (i === index ? Math.max(0, Math.min(150, m + delta)) : m));
      setSetting(db, 'training_minutes_per_weekday', JSON.stringify(next));
      return next;
    });
  }

  if (!profile) return null;

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior="height">
      <ScrollView contentContainerStyle={styles.container}>
        <Card>
          <CardHeader icon="barbell-outline" title="Postavke treninga" />
          <Text style={styles.helperText}>
            Koliko vremena odvojiš za trening tjedno utječe i na dnevni cilj kalorija ispod - što
            više i duže treniraš, to se cilj automatski malo povećava kad spremiš promjene.
          </Text>

          <Text style={styles.fieldLabel}>Gdje trenira</Text>
          <View style={styles.chipRow}>
            {LOCATION_OPTIONS.map((opt) => {
              const active = location === opt;
              return (
                <TouchableOpacity
                  key={opt}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => setLocation(opt)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>{LOCATION_LABEL[opt]}</Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <Text style={[styles.fieldLabel, { marginTop: 14 }]}>Dana treninga tjedno: {daysPerWeek}</Text>
          <View style={styles.stepperRow}>
            <TouchableOpacity
              style={styles.stepperBtnSmall}
              onPress={() => setDaysPerWeek((d) => Math.max(0, d - 1))}
            >
              <Text style={styles.stepperBtnText}>−</Text>
            </TouchableOpacity>
            <Text style={styles.stepperValueSmall}>{daysPerWeek}</Text>
            <TouchableOpacity
              style={styles.stepperBtnSmall}
              onPress={() => setDaysPerWeek((d) => Math.min(7, d + 1))}
            >
              <Text style={styles.stepperBtnText}>+</Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.fieldLabel, { marginTop: 14 }]}>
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

          {location === 'kuca' && (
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
                style={[styles.saveBtn, recognizingEquipment && styles.disableBtn, { marginTop: 8 }]}
                onPress={handleRecognizeEquipment}
                disabled={recognizingEquipment}
              >
                <Text style={styles.saveBtnText}>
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

          <TouchableOpacity style={styles.saveBtn} onPress={saveTrainingSettings}>
            <Text style={styles.saveBtnText}>
              {trainingSaved
                ? `Spremljeno ✓ · Cilj: ${profile?.calorie_target ?? 0} kcal`
                : 'Spremi postavke treninga'}
            </Text>
          </TouchableOpacity>
        </Card>

        <Card>
          <CardHeader icon="walk-outline" title="Health Connect (koraci)" />
          <Text style={styles.helperText}>
            Povezivanjem čitamo broj koraka koje je tvoj telefon (npr. preko Samsung Health) već
            zabilježio u Android Health Connect — aplikacija ništa sama ne mjeri niti šalje bilo što
            na internet, samo čita taj broj. Kad je povezano, stvarni prosjek koraka zamjenjuje
            ručnu &bdquo;Svakodnevnu aktivnost&ldquo; u Ciljevima za precizniji izračun kalorija.
          </Text>
          {healthConnectAvailable === false && (
            <Text style={styles.errorText}>
              Health Connect nije dostupan na ovom uređaju (treba Android 14+ ili instaliranu Health
              Connect aplikaciju).
            </Text>
          )}
          {healthConnectAvailable !== false && (
            <>
              {healthConnectEnabled ? (
                <>
                  <TouchableOpacity
                    style={[styles.saveBtn, { marginTop: 10 }]}
                    onPress={handleDisconnectHealthConnect}
                  >
                    <Text style={styles.saveBtnText}>Povezano ✓ · Isključi</Text>
                  </TouchableOpacity>
                  <View style={styles.hcNoticeBox}>
                    <Text style={styles.hcNoticeTitle}>Pokazuje 0 koraka?</Text>
                    <Text style={styles.hcNoticeText}>
                      Samsung Health ne šalje korake u Health Connect automatski — to treba posebno
                      uključiti: otvori Samsung Health → ikonica profila (gore desno) → Postavke →
                      Health Connect, i uključi dijeljenje podataka za korake. Nakon toga prva
                      sinkronizacija može potrajati nekoliko minuta (pomaže i da na trenutak otvoriš
                      Samsung Health da je &bdquo;probudiš&ldquo;).
                    </Text>
                  </View>
                </>
              ) : (
                <TouchableOpacity
                  style={[styles.saveBtn, connectingHealthConnect && styles.disableBtn, { marginTop: 10 }]}
                  onPress={handleConnectHealthConnect}
                  disabled={connectingHealthConnect}
                >
                  <Text style={styles.saveBtnText}>
                    {connectingHealthConnect ? 'Povezujem...' : 'Poveži Health Connect'}
                  </Text>
                </TouchableOpacity>
              )}
              {healthConnectError ? <Text style={styles.errorText}>{healthConnectError}</Text> : null}
            </>
          )}
        </Card>

        <Card>
          <CardHeader icon="moon-outline" title="Health Connect (spavanje)" />
          <Text style={styles.helperText}>
            Povezivanjem čitamo trajanje sna koje je tvoj telefon ili sat (npr. preko Samsung Health)
            već zabilježio u Android Health Connect — ništa se dodatno ne mjeri niti šalje na
            internet, samo se čita taj podatak. Prikazuje se na Početnoj.
          </Text>
          {healthConnectAvailable === false && (
            <Text style={styles.errorText}>
              Health Connect nije dostupan na ovom uređaju (treba Android 14+ ili instaliranu Health
              Connect aplikaciju).
            </Text>
          )}
          {healthConnectAvailable !== false && (
            <>
              {sleepEnabled ? (
                <>
                  <TouchableOpacity style={[styles.saveBtn, { marginTop: 10 }]} onPress={handleDisconnectSleep}>
                    <Text style={styles.saveBtnText}>Povezano ✓ · Isključi</Text>
                  </TouchableOpacity>
                  <View style={styles.hcNoticeBox}>
                    <Text style={styles.hcNoticeTitle}>Pokazuje 0 sna?</Text>
                    <Text style={styles.hcNoticeText}>
                      Samsung Health mora imati uključeno praćenje i dijeljenje spavanja prema Health
                      Connectu (Samsung Health → ikonica profila → Postavke → Health Connect), a
                      spavanje mora biti stvarno zabilježeno (ručno u Samsung Health app ili automatski
                      preko Galaxy Watcha) — telefon sam po sebi ne detektira spavanje bez sata.
                    </Text>
                  </View>
                </>
              ) : (
                <TouchableOpacity
                  style={[styles.saveBtn, connectingSleep && styles.disableBtn, { marginTop: 10 }]}
                  onPress={handleConnectSleep}
                  disabled={connectingSleep}
                >
                  <Text style={styles.saveBtnText}>
                    {connectingSleep ? 'Povezujem...' : 'Poveži Health Connect'}
                  </Text>
                </TouchableOpacity>
              )}
              {sleepError ? <Text style={styles.errorText}>{sleepError}</Text> : null}
            </>
          )}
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
  fieldLabel: { color: colors.textMuted, fontSize: 13, fontFamily: fonts.semibold, marginBottom: 6 },
  helperText: { color: colors.textSecondary, fontSize: 11, marginTop: 6, lineHeight: 15 },
  input: {
    backgroundColor: colors.bg,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.textPrimary,
  },
  multiline: { minHeight: 60, textAlignVertical: 'top' },
  saveBtn: {
    backgroundColor: colors.primaryTint,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 14,
  },
  saveBtnText: { color: colors.primary, fontFamily: fonts.bold },
  disableBtn: { backgroundColor: colors.warningTint },
  errorText: { color: colors.danger, fontSize: 12, marginTop: 6, lineHeight: 16 },
  hcNoticeBox: {
    marginTop: 12,
    borderWidth: 1,
    borderColor: colors.warningText,
    backgroundColor: colors.warningTint,
    borderRadius: 10,
    padding: 12,
  },
  hcNoticeTitle: { color: colors.warningText, fontFamily: fonts.bold, fontSize: 13, marginBottom: 4 },
  hcNoticeText: { color: colors.warningText, fontSize: 12, lineHeight: 17 },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: colors.card,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.textPrimary, fontSize: 13, fontFamily: fonts.semibold },
  chipTextActive: { color: colors.dark },
  dayMinutesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 6,
  },
  dayMinutesLabel: { color: colors.textPrimary, fontFamily: fonts.semibold, fontSize: 14, width: 40 },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  stepperBtnSmall: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBtnText: { color: colors.dark, fontSize: 16, fontFamily: fonts.bold },
  stepperValueSmall: { fontSize: 15, fontFamily: fonts.bold, color: colors.textPrimary, minWidth: 32, textAlign: 'center' },
});
