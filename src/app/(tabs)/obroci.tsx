import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import * as ImagePicker from 'expo-image-picker';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { addMeal, deleteMeal, getMealsForDate } from '@/db/queries';
import { todayStr } from '@/lib/date';
import { estimateMealFromPhoto, MissingApiKeyError } from '@/lib/ai';
import type { Meal } from '@/lib/types';

export default function Obroci() {
  const db = useSQLiteContext();
  const [meals, setMeals] = useState<Meal[]>([]);
  const [name, setName] = useState('');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [estimating, setEstimating] = useState(false);

  const date = todayStr();

  const load = useCallback(async () => {
    setMeals(await getMealsForDate(db, date));
  }, [db, date]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function handleAdd() {
    const cal = parseInt(calories, 10);
    const prot = parseFloat(protein);
    if (!name.trim() || !Number.isFinite(cal) || !Number.isFinite(prot)) return;

    const now = new Date();
    const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

    await addMeal(db, { date, time, name: name.trim(), calories: cal, protein_g: prot });
    setName('');
    setCalories('');
    setProtein('');
    load();
  }

  async function handleDelete(id: number) {
    await deleteMeal(db, id);
    load();
  }

  async function handleSlikajObrok() {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Nema dozvole', 'Potrebna je dozvola za kameru da bi se obrok mogao slikati.');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: 'images',
      quality: 0.6,
      base64: true,
    });
    if (result.canceled || result.assets.length === 0 || !result.assets[0].base64) return;

    setEstimating(true);
    try {
      const estimate = await estimateMealFromPhoto(db, result.assets[0].base64);
      setName(estimate.name);
      setCalories(String(estimate.calories));
      setProtein(String(estimate.protein_g));
      Alert.alert(
        'Procjena spremna',
        'AI je procijenio obrok. Provjeri i po potrebi ispravi vrijednosti prije spremanja.'
      );
    } catch (err) {
      const message =
        err instanceof MissingApiKeyError
          ? err.message
          : 'Procjena nije uspjela. Provjeri internetsku vezu i API ključ u Profilu.';
      Alert.alert('Greška', message);
    } finally {
      setEstimating(false);
    }
  }

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <View style={styles.form}>
        <TextInput
          importantForAutofill="no"
          style={styles.input}
          placeholder="Naziv obroka"
          value={name}
          onChangeText={setName}
        />
        <View style={styles.row}>
          <TextInput
            importantForAutofill="no"
            style={[styles.input, styles.half]}
            placeholder="Kalorije"
            keyboardType="number-pad"
            value={calories}
            onChangeText={setCalories}
          />
          <TextInput
            importantForAutofill="no"
            style={[styles.input, styles.half]}
            placeholder="Proteini (g)"
            keyboardType="decimal-pad"
            value={protein}
            onChangeText={setProtein}
          />
        </View>
        <TouchableOpacity
          style={styles.photoBtn}
          onPress={handleSlikajObrok}
          disabled={estimating}
        >
          {estimating ? (
            <ActivityIndicator color="#2E7D5B" />
          ) : (
            <Text style={styles.photoBtnText}>📷 Slikaj obrok (AI procjena)</Text>
          )}
        </TouchableOpacity>
        <TouchableOpacity style={styles.addBtn} onPress={handleAdd}>
          <Text style={styles.addBtnText}>Dodaj obrok</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={meals}
        keyExtractor={(item) => String(item.id)}
        contentContainerStyle={styles.list}
        ListEmptyComponent={<Text style={styles.empty}>Danas još nema unesenih obroka.</Text>}
        renderItem={({ item }) => (
          <View style={styles.mealRow}>
            <View style={styles.mealInfo}>
              <Text style={styles.mealName}>{item.name}</Text>
              <Text style={styles.mealMeta}>
                {item.time} · {item.calories} kcal · {item.protein_g} g proteina
              </Text>
            </View>
            <TouchableOpacity onPress={() => handleDelete(item.id)}>
              <Text style={styles.deleteBtn}>Obriši</Text>
            </TouchableOpacity>
          </View>
        )}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8F6' },
  form: { padding: 20, gap: 10, backgroundColor: '#fff' },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  input: {
    borderWidth: 1,
    borderColor: '#D7E0DB',
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: '#1C2B23',
    backgroundColor: '#fff',
  },
  addBtn: {
    backgroundColor: '#2E7D5B',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  addBtnText: { color: '#fff', fontWeight: '700' },
  photoBtn: {
    borderWidth: 1,
    borderColor: '#2E7D5B',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  photoBtnText: { color: '#2E7D5B', fontWeight: '700' },
  list: { padding: 20, gap: 10 },
  empty: { textAlign: 'center', color: '#7A8B82', marginTop: 24 },
  mealRow: {
    backgroundColor: '#fff',
    borderRadius: 12,
    padding: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  mealInfo: { flex: 1 },
  mealName: { fontSize: 15, fontWeight: '700', color: '#1C2B23' },
  mealMeta: { fontSize: 12, color: '#7A8B82', marginTop: 2 },
  deleteBtn: { color: '#C0392B', fontSize: 13, fontWeight: '600' },
});
