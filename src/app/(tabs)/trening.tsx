import { useCallback, useEffect, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import {
  FlatList,
  Modal,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  addSet,
  getExerciseHistory,
  getExercises,
  getOrCreateSessionForDate,
  getSetsForSession,
} from '@/db/queries';
import { todayStr } from '@/lib/date';
import { suggestNextSession, type Suggestion } from '@/lib/progression';
import type { Exercise, WorkoutSet } from '@/lib/types';

export default function Trening() {
  const db = useSQLiteContext();
  const date = todayStr();

  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [selected, setSelected] = useState<Exercise | null>(null);
  const [suggestion, setSuggestion] = useState<Suggestion | null>(null);
  const [sessionId, setSessionId] = useState<number | null>(null);
  const [sessionSets, setSessionSets] = useState<WorkoutSet[]>([]);

  const [reps, setReps] = useState('');
  const [weight, setWeight] = useState('');
  const [rir, setRir] = useState('');

  useFocusEffect(
    useCallback(() => {
      getExercises(db).then(setExercises);
      getOrCreateSessionForDate(db, date).then(async (id) => {
        setSessionId(id);
        setSessionSets(await getSetsForSession(db, id));
      });
    }, [db, date])
  );

  useEffect(() => {
    if (!selected) {
      return;
    }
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
    const weightNum = parseFloat(weight);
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
    setSessionSets(await getSetsForSession(db, sessionId));
  }

  const setsForSelected = selected
    ? sessionSets.filter((s) => s.exercise_id === selected.id)
    : [];

  const exercisesDoneToday = Array.from(new Set(sessionSets.map((s) => s.exercise_id)))
    .map((id) => exercises.find((e) => e.id === id))
    .filter((e): e is Exercise => !!e);

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.pickerBtn} onPress={() => setPickerOpen(true)}>
          <Text style={styles.pickerBtnText}>
            {selected ? selected.name : 'Odaberi vježbu'}
          </Text>
        </TouchableOpacity>
      </View>

      {selected && suggestion && (
        <View style={[styles.suggestionBox, suggestion.plateau && styles.suggestionWarn]}>
          <Text style={styles.suggestionTitle}>Prijedlog za danas</Text>
          <Text style={styles.suggestionValue}>
            {suggestion.weight_kg > 0 ? `${suggestion.weight_kg} kg` : 'Odaberi početnu kilažu'} ·{' '}
            {suggestion.reps_target} ponavljanja
          </Text>
          <Text style={styles.suggestionNote}>{suggestion.note}</Text>
        </View>
      )}

      {selected && (
        <View style={styles.form}>
          <View style={styles.row}>
            <TextInput
              style={[styles.input, styles.third]}
              placeholder="Kg"
              keyboardType="decimal-pad"
              value={weight}
              onChangeText={setWeight}
            />
            <TextInput
              style={[styles.input, styles.third]}
              placeholder="Ponavljanja"
              keyboardType="number-pad"
              value={reps}
              onChangeText={setReps}
            />
            <TextInput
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
        </View>
      )}

      <FlatList
        data={selected ? setsForSelected : []}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        ListHeaderComponent={
          selected ? (
            <Text style={styles.listTitle}>Serije danas — {selected.name}</Text>
          ) : exercisesDoneToday.length ? (
            <Text style={styles.listTitle}>Odrađeno danas</Text>
          ) : (
            <Text style={styles.empty}>Odaberi vježbu da započneš trening.</Text>
          )
        }
        renderItem={({ item }) => (
          <View style={styles.setRow}>
            <Text style={styles.setText}>Serija {item.set_number}</Text>
            <Text style={styles.setText}>{item.weight_kg} kg × {item.reps}</Text>
            <Text style={styles.setText}>{item.rir !== null ? `RIR ${item.rir}` : '—'}</Text>
          </View>
        )}
        ListFooterComponent={
          !selected && exercisesDoneToday.length > 0 ? (
            <View>
              {exercisesDoneToday.map((ex) => (
                <TouchableOpacity key={ex.id} style={styles.doneRow} onPress={() => setSelected(ex)}>
                  <Text style={styles.doneRowText}>{ex.name}</Text>
                  <Text style={styles.doneRowMeta}>
                    {sessionSets.filter((s) => s.exercise_id === ex.id).length} serija
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          ) : undefined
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
                  setPickerOpen(false);
                }}
              >
                <Text style={styles.exerciseName}>{item.name}</Text>
                <Text style={styles.exerciseMeta}>
                  {item.muscle_group} · {item.min_reps}-{item.max_reps} ponavljanja
                </Text>
              </TouchableOpacity>
            )}
          />
          <TouchableOpacity style={styles.closeBtn} onPress={() => setPickerOpen(false)}>
            <Text style={styles.closeBtnText}>Zatvori</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8F6' },
  header: { padding: 20, paddingBottom: 10 },
  pickerBtn: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 16,
    borderWidth: 1,
    borderColor: '#D7E0DB',
  },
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
    backgroundColor: '#fff',
  },
  addBtn: { backgroundColor: '#2E7D5B', borderRadius: 10, paddingVertical: 12, alignItems: 'center' },
  addBtnText: { color: '#fff', fontWeight: '700' },
  list: { padding: 20, gap: 8 },
  listTitle: { fontSize: 13, fontWeight: '700', color: '#4F6A5C', marginBottom: 6 },
  empty: { textAlign: 'center', color: '#7A8B82', marginTop: 24 },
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
  modalTitle: { fontSize: 20, fontWeight: '800', padding: 20, color: '#1C2B23' },
  exerciseRow: { paddingHorizontal: 20, paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#EEF2F0' },
  exerciseName: { fontSize: 16, fontWeight: '700', color: '#1C2B23' },
  exerciseMeta: { fontSize: 12, color: '#7A8B82', marginTop: 2 },
  closeBtn: { padding: 16, alignItems: 'center' },
  closeBtnText: { color: '#2E7D5B', fontWeight: '700' },
});
