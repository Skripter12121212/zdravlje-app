import { useCallback, useEffect, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Ionicons } from '@expo/vector-icons';
import {
  FlatList,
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
import {
  addCoreCircuitLog,
  addSet,
  getExerciseHistory,
  getExerciseIdsTrainedInRange,
  getExercises,
  getLastUsedDates,
  getOrCreateSessionForDate,
  getProfile,
  getRecentCoreCircuitLogs,
  getSetsByMuscleGroup,
  getSetting,
  getSetsForDate,
  getSetsForSession,
  getSleepForDate,
  setSetting,
} from '@/db/queries';
import { addDays, dayLabelHr, dayOffsetInWeek, todayStr, weekStartStr } from '@/lib/date';
import { volumeStatus, VOLUME_STATUS_LABEL, WEEKLY_VOLUME_MIN, WEEKLY_VOLUME_MAX } from '@/lib/volume';
import { applyDeloadToSets, applyDeloadToWeight, PLATEAU_COUNT_THRESHOLD } from '@/lib/deload';
import { openFormVideo } from '@/lib/exerciseVideo';
import { hasExerciseDemo } from '@/lib/exerciseDemo';
import { EXERCISE_FORM_CUES } from '@/lib/exerciseCues';
import { ExerciseDemo } from '@/components/ExerciseDemo';
import { CoreCircuitModal } from '@/components/CoreCircuitModal';
import { getCoreCircuitTier, nextCoreCircuitTier } from '@/lib/coreCircuit';
import { recommendedRirTarget } from '@/lib/rir';
import { shouldReduceTrainingIntensity, SLEEP_WARNING_THRESHOLD_HOURS } from '@/lib/sleep';
import { nextSetSuggestion } from '@/lib/autoregulation';
import { getWarmupSets } from '@/lib/warmup';
import { recommendedRestSeconds, formatRestTime } from '@/lib/restTimer';
import { suggestNextSession, type Suggestion } from '@/lib/progression';
import {
  DAY_TYPE_LABEL,
  FOCUS_GROUP_LABEL,
  getDayType,
  getExercisesForDayType,
  getSubstitutes,
  getTargetSets,
  rankSubstitutes,
} from '@/lib/split';
import type { Exercise, Profile, WorkoutSet } from '@/lib/types';

export default function Trening() {
  const db = useSQLiteContext();
  const [date, setDate] = useState(todayStr());
  const isToday = date === todayStr();

  const [profile, setProfile] = useState<Profile | null>(null);
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [substitutions, setSubstitutions] = useState<Record<number, number>>({});
  const [focusGroups, setFocusGroups] = useState<string[]>([]);
  const [trainingMinutes, setTrainingMinutes] = useState<number | null>(null);
  const [homeEquipment, setHomeEquipment] = useState<string[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [subsModalFor, setSubsModalFor] = useState<Exercise | null>(null);
  const [recommendedSub, setRecommendedSub] = useState<{ original: Exercise; replacement: Exercise } | null>(
    null
  );
  const [selected, setSelected] = useState<Exercise | null>(null);
  const [showDemo, setShowDemo] = useState(false);
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [sessionSets, setSessionSets] = useState<WorkoutSet[]>([]);
  const [coreTier, setCoreTier] = useState(1);
  const [coreDoneToday, setCoreDoneToday] = useState(false);
  const [coreCircuitOpen, setCoreCircuitOpen] = useState(false);
  const [restSecondsLeft, setRestSecondsLeft] = useState<number | null>(null);
  const [restExerciseId, setRestExerciseId] = useState<number | null>(null);
  const [weeklySets, setWeeklySets] = useState<Record<string, number>>({});
  const [deloadWeekStart, setDeloadWeekStart] = useState<string | null>(null);
  const [deloadPromptVisible, setDeloadPromptVisible] = useState(false);
  const [sleepHoursToday, setSleepHoursToday] = useState<number | null>(null);

  useEffect(() => {
    if (restSecondsLeft === null || restSecondsLeft <= 0) return undefined;
    const t = setTimeout(() => setRestSecondsLeft((s) => (s !== null ? s - 1 : null)), 1000);
    return () => clearTimeout(t);
  }, [restSecondsLeft]);

  const [reps, setReps] = useState('');
  const [weight, setWeight] = useState('');
  const [rir, setRir] = useState('');

  const load = useCallback(async () => {
    setSelected(null);
    const [p, ex] = await Promise.all([getProfile(db), getExercises(db)]);
    setProfile(p);
    setExercises(ex);

    const subsRaw = await getSetting(db, `subs_${date}`);
    setSubstitutions(subsRaw ? JSON.parse(subsRaw) : {});

    const [focusRaw, minutesRaw, equipmentRaw] = await Promise.all([
      getSetting(db, 'focus_muscle_groups'),
      getSetting(db, 'training_minutes_per_weekday'),
      getSetting(db, 'home_equipment'),
    ]);
    setFocusGroups(focusRaw ? JSON.parse(focusRaw) : []);
    setHomeEquipment(equipmentRaw ? JSON.parse(equipmentRaw) : []);
    if (minutesRaw) {
      const perWeekday: number[] = JSON.parse(minutesRaw);
      setTrainingMinutes(perWeekday[dayOffsetInWeek(date)] ?? null);
    } else {
      setTrainingMinutes(null);
    }

    if (isToday) {
      const id = await getOrCreateSessionForDate(db, date);
      setSessionId(id);
      setSessionSets(await getSetsForSession(db, id));
    } else {
      setSessionId(null);
      setSessionSets(await getSetsForDate(db, date));
    }

    const recentCoreLogs = await getRecentCoreCircuitLogs(db, 2);
    setCoreTier(nextCoreCircuitTier(recentCoreLogs));
    setCoreDoneToday(recentCoreLogs[0]?.date === date);

    const weekStart = weekStartStr(date);
    setWeeklySets(await getSetsByMuscleGroup(db, weekStart, addDays(weekStart, 6)));
    setSleepHoursToday(await getSleepForDate(db, date));

    const storedDeloadWeek = await getSetting(db, 'deload_week_start');
    setDeloadWeekStart(storedDeloadWeek && storedDeloadWeek === weekStart ? storedDeloadWeek : null);

    const decidedWeek = await getSetting(db, 'deload_decided_week');
    if (decidedWeek !== weekStart) {
      const trainedIds = await getExerciseIdsTrainedInRange(db, weekStart, addDays(weekStart, 6));
      let plateauCount = 0;
      for (const exId of trainedIds) {
        const matchedEx = ex.find((e) => e.id === exId);
        if (!matchedEx) continue;
        const history = await getExerciseHistory(db, exId);
        if (suggestNextSession(matchedEx, history).plateau) plateauCount++;
      }
      setDeloadPromptVisible(plateauCount >= PLATEAU_COUNT_THRESHOLD);
    } else {
      setDeloadPromptVisible(false);
    }
  }, [db, date, isToday]);

  async function handleDeloadDecision(accept: boolean) {
    const weekStart = weekStartStr(date);
    if (accept) {
      await setSetting(db, 'deload_week_start', weekStart);
      setDeloadWeekStart(weekStart);
    }
    await setSetting(db, 'deload_decided_week', weekStart);
    setDeloadPromptVisible(false);
  }

  async function handleCoreCircuitFinish(rating: number) {
    await addCoreCircuitLog(db, { date: todayStr(), tier: coreTier, rating });
    setCoreCircuitOpen(false);
    load();
  }

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  useEffect(() => {
    if (!selected) return;
    getExerciseHistory(db, selected.id, 6).then((history) => {
      const past = history.filter((h) => h.date !== date);
      setSuggestion(suggestNextSession(selected, past));
      const last = past[0];
      if (last) setWeight(String(last.sets[0].weight_kg));
    });
  }, [db, selected, date]);

  async function handleAddSet() {
    if (!selected || !sessionId) return;
    const repsNum = parseInt(reps, 10);
    const weightNum = selected.increment_kg === 0 ? 0 : parseFloat(weight);
    const rirNum = rir.trim() === '' ? null : parseInt(rir, 10);
    if (!Number.isFinite(repsNum) || !Number.isFinite(weightNum)) return;

    const setNumber = sessionSets.filter((s) => s.exercise_id === selected.id).length + 1;
    await addSet(db, {
      session_id: sessionId,
      exercise_id: selected.id,
      set_number: setNumber,
      reps: repsNum,
      weight_kg: weightNum,
      rir: rirNum,
    });
    setReps('');
    setRir('');
    const updatedSets = await getSetsForSession(db, sessionId);
    setSessionSets(updatedSets);
    setRestSecondsLeft(recommendedRestSeconds(selected));
    setRestExerciseId(selected.id);

    const justLogged = updatedSets.filter((s) => s.exercise_id === selected.id).slice(-1)[0];
    if (justLogged) {
      const live = nextSetSuggestion(
        selected,
        justLogged,
        recommendedRirTarget(selected, setNumber + 1, targetSetsForSelected, lowSleepToday)
      );
      if (selected.increment_kg > 0) setWeight(String(live.weight_kg));
    }
  }

  async function handleSubstitute(original: Exercise, replacement: Exercise) {
    const updated = { ...substitutions, [original.id]: replacement.id };
    setSubstitutions(updated);
    await setSetting(db, `subs_${date}`, JSON.stringify(updated));
    setSubsModalFor(null);
    setRecommendedSub(null);
    if (selected?.id === original.id) {
      setSelected(replacement);
      setShowDemo(false);
    }
  }

  async function handlePlateauSwapRequest(exercise: Exercise) {
    const candidates = getSubstitutes(exercise, exercises, equipmentFilter);
    const lastUsed = await getLastUsedDates(db, candidates.map((c) => c.id));
    const ranked = rankSubstitutes(exercise, exercises, equipmentFilter, lastUsed);
    if (ranked.length === 0) {
      setSubsModalFor(exercise);
      return;
    }
    setSelected(null);
    setRecommendedSub({ original: exercise, replacement: ranked[0] });
  }

  const dayType = profile ? getDayType(profile.days_per_week, date) : 'odmor';
  const equipmentFilter =
    !profile || profile.location === 'teretana' || homeEquipment.length === 0 ? null : homeEquipment;
  const assigned = profile
    ? getExercisesForDayType(dayType, exercises, {
        focusGroups,
        minutesAvailable: trainingMinutes,
        equipment: equipmentFilter,
        daysPerWeek: profile.days_per_week,
        date,
      }).map((e) => exercises.find((x) => x.id === substitutions[e.id]) ?? e)
    : [];

  const setsForSelected = selected
    ? sessionSets.filter((s) => s.exercise_id === selected.id)
    : [];
  const isDeloadActive = deloadWeekStart !== null && deloadWeekStart === weekStartStr(date);
  const targetSetsForSelected = selected
    ? (() => {
        const base = getTargetSets(focusGroups.includes(selected.muscle_group));
        return isDeloadActive ? applyDeloadToSets(base) : base;
      })()
    : 3;
  const lowSleepToday = shouldReduceTrainingIntensity(sleepHoursToday);
  const rirTargetForSelected = selected
    ? recommendedRirTarget(selected, setsForSelected.length + 1, targetSetsForSelected, lowSleepToday)
    : null;
  const deloadWeightForSelected =
    suggestion && isDeloadActive && suggestion.weight_kg > 0
      ? applyDeloadToWeight(suggestion.weight_kg)
      : null;
  const lastLoggedSet = setsForSelected[setsForSelected.length - 1] ?? null;
  const liveSetSuggestion =
    selected && lastLoggedSet ? nextSetSuggestion(selected, lastLoggedSet, rirTargetForSelected) : null;
  const warmupSets =
    selected && setsForSelected.length === 0
      ? getWarmupSets(deloadWeightForSelected ?? suggestion?.weight_kg ?? 0, selected.increment_kg)
      : [];

  const exercisesDoneToday = Array.from(new Set(sessionSets.map((s) => s.exercise_id)))
    .map((id) => exercises.find((e) => e.id === id))
    .filter((e): e is Exercise => !!e);

  const hasCoreCircuit = (dayType === 'noge' || dayType === 'cijelo_tijelo') && trainingMinutes !== 0;

  if (selected) {
    return (
      <SafeAreaView style={styles.safe} edges={['bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior="height">
        <View style={styles.header}>
          <TouchableOpacity style={styles.backRow} onPress={() => setSelected(null)}>
            <Ionicons name="chevron-back" size={20} color="#2E7D5B" />
            <Text style={styles.backText}>Natrag na raspored</Text>
          </TouchableOpacity>
          <Text style={styles.exerciseTitle}>{selected.name}</Text>
        </View>

        {suggestion && (
          <View style={[styles.suggestionBox, suggestion.plateau && styles.suggestionWarn]}>
            <Text style={styles.suggestionTitle}>Prijedlog za danas</Text>
            <Text style={styles.suggestionValue}>
              {selected.increment_kg > 0
                ? `${
                    suggestion.weight_kg > 0
                      ? `${deloadWeightForSelected ?? suggestion.weight_kg} kg`
                      : 'Odaberi početnu kilažu'
                  } · `
                : ''}
              {suggestion.reps_target} {selected.tracking_type === 'time' ? 'sekundi' : 'ponavljanja'}
            </Text>
            <Text style={styles.suggestionNote}>{suggestion.note}</Text>
            {deloadWeightForSelected !== null && (
              <Text style={styles.suggestionNote}>
                Deload tjedan — opterećenje smanjeno ~10% za oporavak.
              </Text>
            )}
            {lowSleepToday && (
              <Text style={styles.suggestionNote}>
                Manje od {SLEEP_WARNING_THRESHOLD_HOURS}h sna sinoć — cilj RIR danas je +1 (ne idi do otkaza).
              </Text>
            )}
            <Text style={styles.suggestionSets}>
              Cilj: {targetSetsForSelected} radne serije
              {setsForSelected.length > 0
                ? ` · odrađeno ${setsForSelected.length}/${targetSetsForSelected}`
                : ''}
              {setsForSelected.length >= targetSetsForSelected ? ' ✓' : ''}
            </Text>
            {rirTargetForSelected && (
              <Text style={styles.suggestionSets}>Cilj RIR za sljedeću seriju: {rirTargetForSelected}</Text>
            )}
            {warmupSets.length > 0 && (
              <View style={styles.warmupBox}>
                <Text style={styles.warmupTitle}>Zagrijavanje prije prve radne serije</Text>
                {warmupSets.map((w, i) => (
                  <Text key={i} style={styles.warmupItem}>
                    {i + 1}. serija: {w.weight_kg} kg × {w.reps} ponavljanja
                  </Text>
                ))}
              </View>
            )}
            {suggestion.plateau && (
              <TouchableOpacity
                style={styles.swapOnPlateauBtn}
                onPress={() => handlePlateauSwapRequest(selected)}
              >
                <Text style={styles.swapOnPlateauBtnText}>Predloži zamjensku vježbu</Text>
              </TouchableOpacity>
            )}
          </View>
        )}

        {hasExerciseDemo(selected.name) ? (
          <>
            <TouchableOpacity style={styles.howToBtn} onPress={() => setShowDemo((v) => !v)}>
              <Ionicons name="play-circle-outline" size={18} color="#2E7D5B" />
              <Text style={styles.howToBtnText}>
                {showDemo ? 'Sakrij ispravnu tehniku' : 'Pogledaj ispravnu tehniku'}
              </Text>
            </TouchableOpacity>
            {showDemo && <ExerciseDemo key={selected.name} exerciseName={selected.name} />}
          </>
        ) : (
          <TouchableOpacity style={styles.howToBtn} onPress={() => openFormVideo(selected.name)}>
            <Ionicons name="play-circle-outline" size={18} color="#2E7D5B" />
            <Text style={styles.howToBtnText}>Kako se pravilno radi (video)</Text>
          </TouchableOpacity>
        )}

        {EXERCISE_FORM_CUES[selected.name] && (
          <View style={styles.cuesBox}>
            <Text style={styles.cuesTitle}>Provjeri kod sebe</Text>
            {EXERCISE_FORM_CUES[selected.name].map((cue) => (
              <Text key={cue} style={styles.cuesItem}>
                • {cue}
              </Text>
            ))}
          </View>
        )}

        {isToday ? (
          <ScrollView contentContainerStyle={styles.form} keyboardShouldPersistTaps="handled">
            <Text style={styles.listTitle}>Serije — {selected.name}</Text>
            {Array.from({ length: Math.max(targetSetsForSelected, setsForSelected.length + 1) }).map(
              (_, i) => {
                const setNumber = i + 1;
                const logged = setsForSelected[i];
                const isLocked = i > setsForSelected.length;

                if (logged) {
                  return (
                    <View key={logged.id} style={styles.setSlotDone}>
                      <Text style={styles.setSlotDoneText}>
                        Serija {setNumber} ✓{' '}
                        {selected.increment_kg > 0 ? `${logged.weight_kg} kg × ` : ''}
                        {logged.reps} {selected.tracking_type === 'time' ? 's' : 'pon.'}
                        {logged.rir !== null ? ` · RIR ${logged.rir}` : ''}
                      </Text>
                    </View>
                  );
                }

                if (isLocked) {
                  return (
                    <View key={`locked-${i}`} style={styles.setSlotLocked}>
                      <Ionicons name="lock-closed-outline" size={14} color="#A6B5AC" />
                      <Text style={styles.setSlotLockedText}>Serija {setNumber}</Text>
                    </View>
                  );
                }

                return (
                  <View key="active" style={styles.setSlotActive}>
                    <Text style={styles.setSlotActiveLabel}>Serija {setNumber}</Text>
                    {liveSetSuggestion && (
                      <Text style={styles.setSlotSuggestion}>
                        Preporuka za ovu seriju:{' '}
                        {selected.increment_kg > 0 ? `${liveSetSuggestion.weight_kg} kg · ` : ''}
                        {liveSetSuggestion.reps_target}{' '}
                        {selected.tracking_type === 'time' ? 'sekundi' : 'ponavljanja'}
                        {rirTargetForSelected ? ` · RIR ${rirTargetForSelected}` : ''} —{' '}
                        {liveSetSuggestion.note}
                      </Text>
                    )}
                    <View style={styles.row}>
                      {selected.increment_kg > 0 && (
                        <TextInput
                          importantForAutofill="no"
                          style={[styles.input, styles.third]}
                          placeholder="Kg"
                          keyboardType="decimal-pad"
                          value={weight}
                          onChangeText={setWeight}
                        />
                      )}
                      <TextInput
                        importantForAutofill="no"
                        style={[styles.input, styles.third]}
                        placeholder={selected.tracking_type === 'time' ? 'Sekunde' : 'Ponavljanja'}
                        keyboardType="number-pad"
                        value={reps}
                        onChangeText={setReps}
                      />
                      <TextInput
                        importantForAutofill="no"
                        style={[styles.input, styles.third]}
                        placeholder="RIR"
                        keyboardType="number-pad"
                        value={rir}
                        onChangeText={setRir}
                      />
                    </View>
                    <TouchableOpacity style={styles.addBtn} onPress={handleAddSet}>
                      <Text style={styles.addBtnText}>Dodaj seriju</Text>
                    </TouchableOpacity>
                    {restSecondsLeft !== null && restSecondsLeft > 0 && restExerciseId === selected.id && (
                      <View style={styles.restBar}>
                        <TouchableOpacity
                          style={styles.restBarAdjustBtn}
                          onPress={() =>
                            setRestSecondsLeft((s) => (s !== null ? Math.max(0, s - 15) : null))
                          }
                        >
                          <Text style={styles.restBarAdjustText}>−15s</Text>
                        </TouchableOpacity>
                        <Text style={styles.restBarText}>Odmor: {formatRestTime(restSecondsLeft)}</Text>
                        <TouchableOpacity
                          style={styles.restBarAdjustBtn}
                          onPress={() => setRestSecondsLeft((s) => (s !== null ? s + 15 : null))}
                        >
                          <Text style={styles.restBarAdjustText}>+15s</Text>
                        </TouchableOpacity>
                        <TouchableOpacity onPress={() => setRestSecondsLeft(null)}>
                          <Text style={styles.restBarSkip}>Preskoči</Text>
                        </TouchableOpacity>
                      </View>
                    )}
                  </View>
                );
              }
            )}
          </ScrollView>
        ) : (
          <FlatList
            data={setsForSelected}
            keyExtractor={(item) => String(item.id)}
            contentContainerStyle={styles.list}
            ListHeaderComponent={<Text style={styles.listTitle}>Serije — {selected.name}</Text>}
            ListEmptyComponent={<Text style={styles.empty}>Još nema unesenih serija.</Text>}
            renderItem={({ item }) => (
              <View style={styles.setRow}>
                <Text style={styles.setText}>Serija {item.set_number}</Text>
                <Text style={styles.setText}>
                  {selected.increment_kg > 0 ? `${item.weight_kg} kg × ` : ''}
                  {item.reps} {selected.tracking_type === 'time' ? 's' : 'pon.'}
                </Text>
                <Text style={styles.setText}>{item.rir !== null ? `RIR ${item.rir}` : '—'}</Text>
              </View>
            )}
          />
        )}
      </KeyboardAvoidingView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <TouchableOpacity style={styles.topBackRow} onPress={() => router.navigate('/')}>
        <Ionicons name="chevron-back" size={20} color="#2E7D5B" />
        <Text style={styles.backText}>Natrag na Početnu</Text>
      </TouchableOpacity>

      <View style={styles.dayNav}>
        <TouchableOpacity onPress={() => setDate((d) => addDays(d, -1))}>
          <Ionicons name="chevron-back" size={22} color="#2E7D5B" />
        </TouchableOpacity>
        <Text style={styles.dayLabel}>{dayLabelHr(date)}</Text>
        <TouchableOpacity onPress={() => setDate((d) => addDays(d, 1))}>
          <Ionicons name="chevron-forward" size={22} color="#2E7D5B" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={assigned}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          <View style={styles.splitHeader}>
            <Text style={styles.splitTitle}>{DAY_TYPE_LABEL[dayType]}</Text>
            {focusGroups.length > 0 && (
              <Text style={styles.empty}>
                Fokus: {focusGroups.map((g) => FOCUS_GROUP_LABEL[g]).join(', ')}
              </Text>
            )}
            {dayType === 'odmor' && (
              <Text style={styles.empty}>Danas je planiran dan odmora.</Text>
            )}
            {deloadPromptVisible && (
              <View style={styles.deloadCard}>
                <Text style={styles.deloadTitle}>
                  Više vježbi je u zastoju odjednom — vrijeme za deload tjedan?
                </Text>
                <Text style={styles.deloadText}>
                  Pola volumena i ~10% lakše opterećenje do kraja tjedna, radi oporavka. Normalan
                  trening se nastavlja idući tjedan.
                </Text>
                <View style={styles.deloadRow}>
                  <TouchableOpacity style={styles.deloadAcceptBtn} onPress={() => handleDeloadDecision(true)}>
                    <Text style={styles.deloadAcceptBtnText}>Prihvati deload</Text>
                  </TouchableOpacity>
                  <TouchableOpacity style={styles.deloadDismissBtn} onPress={() => handleDeloadDecision(false)}>
                    <Text style={styles.deloadDismissBtnText}>Ne, nastavljam normalno</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}
            {isDeloadActive && (
              <View style={styles.deloadCard}>
                <Text style={styles.deloadTitle}>Deload tjedan aktivan</Text>
                <Text style={styles.deloadText}>
                  Volumen i opterećenje su smanjeni do kraja tjedna radi oporavka.
                </Text>
              </View>
            )}
            {dayType !== 'odmor' && (
              <View style={styles.volumeCard}>
                <Text style={styles.volumeTitle}>
                  Tjedni volumen ({WEEKLY_VOLUME_MIN}-{WEEKLY_VOLUME_MAX} serija je optimalna zona)
                </Text>
                {Array.from(new Set(assigned.map((e) => e.muscle_group))).map((group) => {
                  const sets = weeklySets[group] ?? 0;
                  const status = volumeStatus(sets);
                  return (
                    <Text key={group} style={styles.volumeRow}>
                      {group}: {sets} serija — {VOLUME_STATUS_LABEL[status]}
                    </Text>
                  );
                })}
              </View>
            )}
          </View>
        }
        renderItem={({ item }) => {
          const doneSets = sessionSets.filter((s) => s.exercise_id === item.id).length;
          const baseTargetSets = getTargetSets(focusGroups.includes(item.muscle_group));
          const targetSets = isDeloadActive ? applyDeloadToSets(baseTargetSets) : baseTargetSets;
          return (
            <View style={styles.planRow}>
              <TouchableOpacity style={styles.planRowMain} onPress={() => { setSelected(item); setShowDemo(false); }}>
                <Text style={styles.planRowText}>{item.name}</Text>
                <Text style={styles.planRowMeta}>
                  {item.muscle_group} · {targetSets} serije × {item.min_reps}-{item.max_reps}{' '}
                  {item.tracking_type === 'time' ? 'sekundi' : 'ponavljanja'}
                  {doneSets > 0 ? ` · ${doneSets}/${targetSets} odrađeno` : ''}
                </Text>
              </TouchableOpacity>
              {isToday && (
                <TouchableOpacity onPress={() => setSubsModalFor(item)}>
                  <Text style={styles.swapBtn}>Zamijeni</Text>
                </TouchableOpacity>
              )}
            </View>
          );
        }}
        ListFooterComponent={
          <View>
            {exercisesDoneToday.filter((e) => !assigned.find((a) => a.id === e.id)).length > 0 && (
              <Text style={[styles.splitTitle, { marginTop: 16 }]}>Dodatno odrađeno</Text>
            )}
            {exercisesDoneToday
              .filter((e) => !assigned.find((a) => a.id === e.id))
              .map((ex) => (
                <TouchableOpacity key={ex.id} style={styles.doneRow} onPress={() => { setSelected(ex); setShowDemo(false); }}>
                  <Text style={styles.doneRowText}>{ex.name}</Text>
                  <Text style={styles.doneRowMeta}>
                    {sessionSets.filter((s) => s.exercise_id === ex.id).length} serija
                  </Text>
                </TouchableOpacity>
              ))}
            {hasCoreCircuit && isToday && (
              <TouchableOpacity style={styles.coreCircuitBtn} onPress={() => setCoreCircuitOpen(true)}>
                <Text style={styles.coreCircuitBtnText}>
                  {coreDoneToday
                    ? `Trbušni krug odrađen danas (razina ${coreTier}) ✓ — ponovi`
                    : `Trbušni krug — razina ${coreTier}`}
                </Text>
                <Text style={styles.coreCircuitBtnHint}>
                  Trbuh se radi na kraju treninga, odvojeno — pritisni za tajmer.
                </Text>
              </TouchableOpacity>
            )}
            {hasCoreCircuit && !isToday && (
              <View style={styles.coreCircuitPreview}>
                <Text style={styles.coreCircuitPreviewText}>+ Trbušni krug (na kraju treninga)</Text>
              </View>
            )}
            {isToday && (
              <TouchableOpacity style={styles.addOutsideBtn} onPress={() => setPickerOpen(true)}>
                <Text style={styles.addOutsideBtnText}>+ Dodaj vježbu izvan plana</Text>
              </TouchableOpacity>
            )}
          </View>
        }
      />

      <Modal visible={pickerOpen} animationType="slide" onRequestClose={() => setPickerOpen(false)}>
        <SafeAreaView style={styles.safe}>
          <Text style={styles.modalTitle}>Odaberi vježbu</Text>
          <FlatList
            data={exercises}
            keyExtractor={(item) => String(item.id)}
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.exerciseRow}
                onPress={() => {
                  setSelected(item);
                  setShowDemo(false);
                  setPickerOpen(false);
                }}
              >
                <Text style={styles.exerciseName}>{item.name}</Text>
                <Text style={styles.exerciseMeta}>
                  {item.muscle_group} · {item.min_reps}-{item.max_reps} {item.tracking_type === 'time' ? 'sekundi' : 'ponavljanja'}
                </Text>
              </TouchableOpacity>
            )}
          />
          <TouchableOpacity style={styles.closeBtn} onPress={() => setPickerOpen(false)}>
            <Text style={styles.closeBtnText}>Zatvori</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </Modal>

      <Modal
        visible={!!recommendedSub}
        animationType="slide"
        transparent
        onRequestClose={() => setRecommendedSub(null)}
      >
        <View style={styles.recommendOverlay}>
          <View style={styles.recommendCard}>
            <Text style={styles.modalTitle}>Napredak na &quot;{recommendedSub?.original.name}&quot; staje</Text>
            <Text style={styles.recommendLabel}>Preporučena zamjena za bolji napredak:</Text>
            <Text style={styles.recommendName}>{recommendedSub?.replacement.name}</Text>
            <Text style={styles.recommendReason}>
              Ista mišićna skupina, novi podražaj za mišić (vježba koju si najdulje nisi radio ili je
              nikad nisi radio) — tako se tijelo ponovno prilagođava i napredak nastavlja.
            </Text>
            <TouchableOpacity
              style={styles.recommendAcceptBtn}
              onPress={() =>
                recommendedSub && handleSubstitute(recommendedSub.original, recommendedSub.replacement)
              }
            >
              <Text style={styles.recommendAcceptBtnText}>Prihvati zamjenu</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.recommendSecondaryBtn}
              onPress={() => {
                const original = recommendedSub?.original;
                setRecommendedSub(null);
                if (original) setSubsModalFor(original);
              }}
            >
              <Text style={styles.recommendSecondaryBtnText}>Prikaži sve opcije (npr. zbog ozljede)</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.recommendSecondaryBtn} onPress={() => setRecommendedSub(null)}>
              <Text style={styles.recommendSecondaryBtnText}>Zadrži trenutnu vježbu</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={!!subsModalFor}
        animationType="slide"
        onRequestClose={() => setSubsModalFor(null)}
      >
        <SafeAreaView style={styles.safe}>
          <Text style={styles.modalTitle}>
            Zamijeni {subsModalFor?.name ?? ''} (npr. zbog ozljede)
          </Text>
          <FlatList
            data={subsModalFor ? getSubstitutes(subsModalFor, exercises, equipmentFilter) : []}
            keyExtractor={(item) => String(item.id)}
            ListEmptyComponent={
              <Text style={styles.empty}>Nema drugih vježbi za istu mišićnu skupinu.</Text>
            }
            renderItem={({ item }) => (
              <TouchableOpacity
                style={styles.exerciseRow}
                onPress={() => subsModalFor && handleSubstitute(subsModalFor, item)}
              >
                <Text style={styles.exerciseName}>{item.name}</Text>
                <Text style={styles.exerciseMeta}>
                  {item.muscle_group} · {item.min_reps}-{item.max_reps} {item.tracking_type === 'time' ? 'sekundi' : 'ponavljanja'}
                </Text>
              </TouchableOpacity>
            )}
          />
          <TouchableOpacity style={styles.closeBtn} onPress={() => setSubsModalFor(null)}>
            <Text style={styles.closeBtnText}>Zatvori</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </Modal>

      <CoreCircuitModal
        visible={coreCircuitOpen}
        tierDef={getCoreCircuitTier(coreTier)}
        onFinish={handleCoreCircuitFinish}
        onCancel={() => setCoreCircuitOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8F6' },
  flex: { flex: 1 },
  header: { padding: 20, paddingBottom: 10 },
  backRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 10 },
  topBackRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
  },
  backText: { color: '#2E7D5B', fontWeight: '700', marginLeft: 4 },
  exerciseTitle: { fontSize: 20, fontWeight: '800', color: '#1C2B23' },
  dayNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 16,
    paddingVertical: 14,
  },
  dayLabel: { fontSize: 16, fontWeight: '700', color: '#1C2B23', minWidth: 110, textAlign: 'center' },
  splitHeader: { paddingHorizontal: 20, marginBottom: 8 },
  splitTitle: { fontSize: 14, fontWeight: '700', color: '#4F6A5C' },
  pickerBtnText: { fontSize: 16, fontWeight: '700', color: '#1C2B23' },
  suggestionBox: {
    marginHorizontal: 20,
    backgroundColor: '#EAF4EF',
    borderRadius: 12,
    padding: 14,
    marginBottom: 10,
  },
  suggestionWarn: { backgroundColor: '#FBEEE6' },
  suggestionTitle: { fontSize: 12, color: '#4F6A5C', fontWeight: '700' },
  suggestionValue: { fontSize: 18, fontWeight: '800', color: '#1C2B23', marginTop: 2 },
  suggestionNote: { fontSize: 12, color: '#4F6A5C', marginTop: 4, lineHeight: 17 },
  suggestionSets: { fontSize: 12, color: '#2E7D5B', fontWeight: '700', marginTop: 6 },
  swapOnPlateauBtn: {
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 10,
  },
  swapOnPlateauBtnText: { color: '#A15C1E', fontWeight: '700', fontSize: 13 },
  howToBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    marginHorizontal: 20,
    marginBottom: 10,
    paddingVertical: 8,
  },
  howToBtnText: { color: '#2E7D5B', fontWeight: '700', fontSize: 13 },
  cuesBox: {
    backgroundColor: '#EAF4EF',
    borderRadius: 12,
    padding: 14,
    marginHorizontal: 20,
    marginBottom: 12,
    gap: 4,
  },
  cuesTitle: { color: '#1C2B23', fontWeight: '800', fontSize: 13, marginBottom: 4 },
  cuesItem: { color: '#4F6A5C', fontSize: 13, lineHeight: 18 },
  warmupBox: { marginTop: 6, gap: 2 },
  warmupTitle: { color: '#1C2B23', fontWeight: '700', fontSize: 12 },
  warmupItem: { color: '#7A8B82', fontSize: 12 },
  form: { paddingHorizontal: 20, gap: 10, marginBottom: 6 },
  row: { flexDirection: 'row', gap: 10 },
  third: { flex: 1 },
  input: {
    borderWidth: 1,
    borderColor: '#D7E0DB',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: '#1C2B23',
    backgroundColor: '#fff',
  },
  addBtn: { backgroundColor: '#2E7D5B', borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  addBtnText: { color: '#fff', fontWeight: '700' },
  setSlotDone: {
    backgroundColor: '#EAF4EF',
    borderRadius: 10,
    padding: 12,
  },
  setSlotDoneText: { color: '#1C2B23', fontWeight: '700', fontSize: 14 },
  setSlotLocked: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    padding: 12,
  },
  setSlotLockedText: { color: '#A6B5AC', fontWeight: '600', fontSize: 14 },
  setSlotActive: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    gap: 10,
    borderWidth: 1,
    borderColor: '#2E7D5B',
  },
  setSlotActiveLabel: { color: '#1C2B23', fontWeight: '800', fontSize: 15 },
  setSlotSuggestion: { color: '#4F6A5C', fontSize: 13, lineHeight: 18 },
  list: { padding: 20, gap: 8 },
  listTitle: { fontSize: 13, fontWeight: '700', color: '#4F6A5C', marginBottom: 6 },
  empty: { textAlign: 'center', color: '#7A8B82', marginTop: 10 },
  planRow: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  planRowMain: { flex: 1 },
  planRowText: { fontWeight: '700', color: '#1C2B23', fontSize: 15 },
  planRowMeta: { color: '#7A8B82', fontSize: 12, marginTop: 2 },
  swapBtn: { color: '#2E7D5B', fontSize: 12, fontWeight: '700', marginLeft: 10 },
  setRow: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  setText: { fontSize: 14, color: '#1C2B23', fontWeight: '600' },
  doneRow: {
    backgroundColor: '#fff',
    borderRadius: 10,
    padding: 14,
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  doneRowText: { fontWeight: '700', color: '#1C2B23' },
  doneRowMeta: { color: '#7A8B82' },
  addOutsideBtn: { paddingVertical: 14, alignItems: 'center' },
  addOutsideBtnText: { color: '#2E7D5B', fontWeight: '700' },
  coreCircuitBtn: {
    backgroundColor: '#FBE4D2',
    borderRadius: 10,
    padding: 14,
    marginTop: 10,
  },
  deloadCard: {
    backgroundColor: '#FBE4D2',
    borderRadius: 10,
    padding: 14,
    marginTop: 10,
  },
  deloadTitle: { color: '#A15C1E', fontWeight: '800', fontSize: 14, marginBottom: 4 },
  deloadText: { color: '#A15C1E', fontSize: 13 },
  deloadRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
  deloadAcceptBtn: { backgroundColor: '#2E7D5B', borderRadius: 8, paddingVertical: 10, paddingHorizontal: 14 },
  deloadAcceptBtnText: { color: '#fff', fontWeight: '700' },
  deloadDismissBtn: { paddingVertical: 10, paddingHorizontal: 14 },
  deloadDismissBtnText: { color: '#A15C1E', fontWeight: '700' },
  volumeCard: {
    backgroundColor: '#EAF4EF',
    borderRadius: 10,
    padding: 12,
    marginTop: 10,
  },
  volumeTitle: { color: '#1C2B23', fontWeight: '800', fontSize: 13, marginBottom: 6 },
  volumeRow: { color: '#4F6A5C', fontSize: 13, marginTop: 2 },
  restBar: {
    marginTop: 12,
    backgroundColor: '#EAF4EF',
    borderRadius: 10,
    padding: 12,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  restBarText: { color: '#1C2B23', fontWeight: '800', fontSize: 16 },
  restBarAdjustBtn: {
    backgroundColor: '#fff',
    borderRadius: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
  },
  restBarAdjustText: { color: '#2E7D5B', fontWeight: '700', fontSize: 13 },
  restBarSkip: { color: '#2E7D5B', fontWeight: '700' },
  coreCircuitBtnText: { color: '#A15C1E', fontWeight: '800', fontSize: 14 },
  coreCircuitBtnHint: { color: '#A15C1E', fontSize: 12, marginTop: 4 },
  coreCircuitPreview: {
    borderWidth: 1,
    borderColor: '#E4C9A8',
    borderStyle: 'dashed',
    borderRadius: 10,
    padding: 12,
    marginTop: 10,
  },
  coreCircuitPreviewText: { color: '#A15C1E', fontWeight: '600', fontSize: 13 },
  modalTitle: { fontSize: 20, fontWeight: '800', padding: 20, color: '#1C2B23' },
  exerciseRow: { paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#EEF2F0' },
  exerciseName: { fontSize: 16, fontWeight: '700', color: '#1C2B23' },
  exerciseMeta: { fontSize: 12, color: '#7A8B82', marginTop: 2 },
  closeBtn: { padding: 16, alignItems: 'center' },
  closeBtnText: { color: '#2E7D5B', fontWeight: '700' },
  recommendOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    padding: 20,
  },
  recommendCard: {
    backgroundColor: '#fff',
    borderRadius: 16,
    paddingBottom: 12,
  },
  recommendLabel: { fontSize: 13, color: '#7A8B82', paddingHorizontal: 20, marginTop: -8 },
  recommendName: { fontSize: 20, fontWeight: '800', color: '#1C2B23', paddingHorizontal: 20, marginTop: 4 },
  recommendReason: { fontSize: 13, color: '#4A5A50', paddingHorizontal: 20, marginTop: 10, lineHeight: 18 },
  recommendAcceptBtn: {
    backgroundColor: '#2E7D5B',
    borderRadius: 10,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 18,
    marginHorizontal: 20,
  },
  recommendAcceptBtnText: { color: '#fff', fontWeight: '800', fontSize: 15 },
  recommendSecondaryBtn: { paddingVertical: 12, alignItems: 'center' },
  recommendSecondaryBtnText: { color: '#7A8B82', fontWeight: '600', fontSize: 13 },
});
