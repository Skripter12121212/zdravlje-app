import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import * as ImagePicker from 'expo-image-picker';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { addMeal, deleteMeal, getMealPlan, getMealsForDate } from '@/db/queries';
import { dayOffsetInWeek, todayStr, weekStartStr } from '@/lib/date';
import {
  estimateMealFromIngredients,
  estimateMealFromPhoto,
  MissingApiKeyError,
  type MealIngredient,
} from '@/lib/ai';
import { MEAL_TYPE_LABEL, type Meal, type PlannedMeal } from '@/lib/types';

export default function Obroci() {
  const db = useSQLiteContext();
  const [meals, setMeals] = useState<Meal[]>([]);
  const [name, setName] = useState('');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [estimating, setEstimating] = useState(false);

  const [planMeals, setPlanMeals] = useState<PlannedMeal[]>([]);
  const [planModalOpen, setPlanModalOpen] = useState(false);

  const [ingredientsModalOpen, setIngredientsModalOpen] = useState(false);
  const [ingredientRows, setIngredientRows] = useState<MealIngredient[]>([{ name: '', qty: '' }]);
  const [ingredientsMealName, setIngredientsMealName] = useState('');
  const [calculating, setCalculating] = useState(false);

  const date = todayStr();

  const load = useCallback(async () => {
    setMeals(await getMealsForDate(db, date));
    const plan = await getMealPlan(db, weekStartStr(date));
    const today = plan?.data.days.find((d) => d.day_offset === dayOffsetInWeek(date));
    setPlanMeals(today?.meals ?? []);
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

  function handlePickFromPlan(meal: PlannedMeal) {
    setName(meal.name);
    setCalories(String(meal.calories));
    setProtein(String(meal.protein_g));
    setPlanModalOpen(false);
  }

  function openIngredientsModal() {
    setIngredientsMealName(name);
    setIngredientRows([{ name: '', qty: '' }]);
    setIngredientsModalOpen(true);
  }

  function updateIngredientRow(index: number, field: keyof MealIngredient, value: string) {
    setIngredientRows((rows) => rows.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
  }

  async function handleCalculateFromIngredients() {
    setCalculating(true);
    try {
      const estimate = await estimateMealFromIngredients(db, ingredientsMealName, ingredientRows);
      setName(estimate.name);
      setCalories(String(estimate.calories));
      setProtein(String(estimate.protein_g));
      setIngredientsModalOpen(false);
    } catch (err) {
      Alert.alert('Greška', errorMessage(err));
    } finally {
      setCalculating(false);
    }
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
      Alert.alert('Greška', errorMessage(err));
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

        <Text style={styles.sourceLabel}>Kako znaš što si pojeo?</Text>
        <View style={styles.sourceRow}>
          <TouchableOpacity
            style={[styles.sourceBtn, planMeals.length === 0 && styles.sourceBtnDisabled]}
            onPress={() => setPlanModalOpen(true)}
            disabled={planMeals.length === 0}
          >
            <Text style={styles.sourceBtnText}>📋 Iz plana</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.sourceBtn} onPress={openIngredientsModal}>
            <Text style={styles.sourceBtnText}>🧮 Sastojci</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.sourceBtn} onPress={handleSlikajObrok} disabled={estimating}>
            {estimating ? (
              <ActivityIndicator color="#2E7D5B" />
            ) : (
              <Text style={styles.sourceBtnText}>📷 Slikaj</Text>
            )}
          </TouchableOpacity>
        </View>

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

      <Modal visible={planModalOpen} animationType="slide" onRequestClose={() => setPlanModalOpen(false)}>
        <SafeAreaView style={styles.safe}>
          <Text style={styles.modalTitle}>Odaberi obrok iz plana za danas</Text>
          <FlatList
            data={planMeals}
            keyExtractor={(_, i) => String(i)}
            contentContainerStyle={styles.list}
            ListEmptyComponent={<Text style={styles.empty}>Nema plana za danas.</Text>}
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.planRow} onPress={() => handlePickFromPlan(item)}>
                <Text style={styles.planType}>{MEAL_TYPE_LABEL[item.type]}</Text>
                <Text style={styles.mealName}>{item.name}</Text>
                <Text style={styles.mealMeta}>
                  {item.calories} kcal · {item.protein_g} g proteina
                </Text>
              </TouchableOpacity>
            )}
          />
          <TouchableOpacity style={styles.closeBtn} onPress={() => setPlanModalOpen(false)}>
            <Text style={styles.closeBtnText}>Zatvori</Text>
          </TouchableOpacity>
        </SafeAreaView>
      </Modal>

      <Modal
        visible={ingredientsModalOpen}
        animationType="slide"
        onRequestClose={() => setIngredientsModalOpen(false)}
      >
        <SafeAreaView style={styles.safe}>
          <ScrollView contentContainerStyle={styles.list}>
            <Text style={styles.modalTitle}>Izračunaj iz sastojaka</Text>
            <TextInput
              importantForAutofill="no"
              style={styles.input}
              placeholder="Naziv obroka (opcionalno)"
              value={ingredientsMealName}
              onChangeText={setIngredientsMealName}
            />
            {ingredientRows.map((row, i) => (
              <View key={i} style={styles.row}>
                <TextInput
                  importantForAutofill="no"
                  style={[styles.input, styles.ingredientName]}
                  placeholder="Sastojak (npr. piletina)"
                  value={row.name}
                  onChangeText={(v) => updateIngredientRow(i, 'name', v)}
                />
                <TextInput
                  importantForAutofill="no"
                  style={[styles.input, styles.ingredientQty]}
                  placeholder="Količina (npr. 200g)"
                  value={row.qty}
                  onChangeText={(v) => updateIngredientRow(i, 'qty', v)}
                />
              </View>
            ))}
            <TouchableOpacity
              style={styles.addRowBtn}
              onPress={() => setIngredientRows((rows) => [...rows, { name: '', qty: '' }])}
            >
              <Text style={styles.addRowBtnText}>+ Dodaj sastojak</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.addBtn}
              onPress={handleCalculateFromIngredients}
              disabled={calculating}
            >
              {calculating ? (
                <ActivityIndicator color="#fff" />
              ) : (
                <Text style={styles.addBtnText}>Izračunaj</Text>
              )}
            </TouchableOpacity>
            <TouchableOpacity style={styles.closeBtn} onPress={() => setIngredientsModalOpen(false)}>
              <Text style={styles.closeBtnText}>Odustani</Text>
            </TouchableOpacity>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

function errorMessage(err: unknown): string {
  if (err instanceof MissingApiKeyError) return err.message;
  return 'Izračun nije uspio. Provjeri internetsku vezu i API ključ u Profilu.';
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
  sourceLabel: { color: '#4F6A5C', fontSize: 12, fontWeight: '600', marginTop: 2 },
  sourceRow: { flexDirection: 'row', gap: 8 },
  sourceBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: '#2E7D5B',
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  sourceBtnDisabled: { borderColor: '#D7E0DB', opacity: 0.5 },
  sourceBtnText: { color: '#2E7D5B', fontWeight: '700', fontSize: 12 },
  addBtn: {
    backgroundColor: '#2E7D5B',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  addBtnText: { color: '#fff', fontWeight: '700' },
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
  modalTitle: { fontSize: 20, fontWeight: '800', color: '#1C2B23', marginBottom: 10 },
  planRow: { backgroundColor: '#fff', borderRadius: 12, padding: 14, gap: 2 },
  planType: { fontSize: 11, fontWeight: '700', color: '#7A8B82', textTransform: 'uppercase' },
  ingredientName: { flex: 2 },
  ingredientQty: { flex: 1 },
  addRowBtn: { alignSelf: 'flex-start', paddingVertical: 6 },
  addRowBtnText: { color: '#2E7D5B', fontWeight: '700', fontSize: 13 },
  closeBtn: { paddingVertical: 14, alignItems: 'center' },
  closeBtnText: { color: '#7A8B82', fontWeight: '600' },
});
