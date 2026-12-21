import { useEffect, useRef, useState } from 'react';
import { useSQLiteContext } from 'expo-sqlite';
import * as ImagePicker from 'expo-image-picker';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  type ScrollViewInstance,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { addMeal, getMealPlan } from '@/db/queries';
import { dayOffsetInWeek, weekStartStr } from '@/lib/date';
import { useKeyboardAwareScroll } from '@/lib/scrollToInput';
import {
  estimateMealFromIngredients,
  estimateMealFromPhoto,
  MissingApiKeyError,
  type MealIngredient,
} from '@/lib/ai';
import { MEAL_TYPE_LABEL, type MealType, type PlannedMeal } from '@/lib/types';

function errorMessage(err: unknown): string {
  if (err instanceof MissingApiKeyError) return err.message;
  return 'Izračun nije uspio. Provjeri internetsku vezu i API ključ u Profilu.';
}

export function AddMealModal({
  visible,
  date,
  mealType,
  onClose,
  onSaved,
}: {
  visible: boolean;
  date: string;
  mealType: MealType;
  onClose: () => void;
  onSaved: () => void;
}) {
  const db = useSQLiteContext();
  const formScrollRef = useRef<ScrollViewInstance>(null);
  const ingredientsScrollRef = useRef<ScrollViewInstance>(null);
  const { onFocus: onFormFocus, onScroll: onFormScroll, onLayout: onFormLayout } =
    useKeyboardAwareScroll(formScrollRef);
  const {
    onFocus: onIngredientsFocus,
    onScroll: onIngredientsScroll,
    onLayout: onIngredientsLayout,
  } = useKeyboardAwareScroll(ingredientsScrollRef);
  const [name, setName] = useState('');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [estimating, setEstimating] = useState(false);
  const [saving, setSaving] = useState(false);

  const [planMeals, setPlanMeals] = useState<PlannedMeal[]>([]);
  const [planModalOpen, setPlanModalOpen] = useState(false);

  const [ingredientsModalOpen, setIngredientsModalOpen] = useState(false);
  const [ingredientRows, setIngredientRows] = useState<MealIngredient[]>([{ name: '', qty: '' }]);
  const [ingredientsMealName, setIngredientsMealName] = useState('');
  const [calculating, setCalculating] = useState(false);

  useEffect(() => {
    getMealPlan(db, weekStartStr(date)).then((plan) => {
      const today = plan?.data.days.find((d) => d.day_offset === dayOffsetInWeek(date));
      setPlanMeals((today?.meals ?? []).filter((m) => m.type === mealType));
    });
  }, [db, date, mealType]);

  async function handleSave() {
    const cal = parseInt(calories, 10);
    const prot = parseFloat(protein);
    if (!name.trim() || !Number.isFinite(cal) || !Number.isFinite(prot)) {
      Alert.alert('Nedostaju podaci', 'Upiši naziv, kalorije i proteine prije spremanja.');
      return;
    }

    setSaving(true);
    try {
      const now = new Date();
      const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      await addMeal(db, { date, time, name: name.trim(), calories: cal, protein_g: prot, type: mealType });
      onSaved();
      onClose();
    } finally {
      setSaving(false);
    }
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
    } catch (err) {
      Alert.alert('Greška', errorMessage(err));
    } finally {
      setEstimating(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.safe} edges={['top', 'bottom']}>
        <KeyboardAvoidingView style={styles.flex} behavior="height">
        <ScrollView
          ref={formScrollRef}
          contentContainerStyle={styles.form}
          onScroll={onFormScroll}
          scrollEventThrottle={16}
          onLayout={onFormLayout}
        >
          <Text style={styles.title}>{MEAL_TYPE_LABEL[mealType]}</Text>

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

          <TextInput
            importantForAutofill="no"
            style={styles.input}
            placeholder="Naziv obroka"
            value={name}
            onChangeText={setName}
            onFocus={onFormFocus}
          />
          <View style={styles.row}>
            <TextInput
              importantForAutofill="no"
              style={[styles.input, styles.half]}
              placeholder="Kalorije"
              keyboardType="number-pad"
              value={calories}
              onChangeText={setCalories}
              onFocus={onFormFocus}
            />
            <TextInput
              importantForAutofill="no"
              style={[styles.input, styles.half]}
              placeholder="Proteini (g)"
              keyboardType="decimal-pad"
              value={protein}
              onChangeText={setProtein}
              onFocus={onFormFocus}
            />
          </View>

          <TouchableOpacity style={styles.addBtn} onPress={handleSave} disabled={saving}>
            {saving ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.addBtnText}>Spremi</Text>
            )}
          </TouchableOpacity>
          <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
            <Text style={styles.closeBtnText}>Odustani</Text>
          </TouchableOpacity>
        </ScrollView>
        </KeyboardAvoidingView>

        <Modal visible={planModalOpen} animationType="slide" onRequestClose={() => setPlanModalOpen(false)}>
          <SafeAreaView style={styles.safe}>
            <Text style={styles.title}>Odaberi iz plana ({MEAL_TYPE_LABEL[mealType]})</Text>
            <FlatList
              data={planMeals}
              keyExtractor={(_, i) => String(i)}
              contentContainerStyle={styles.list}
              ListEmptyComponent={<Text style={styles.empty}>Nema plana za ovaj obrok danas.</Text>}
              renderItem={({ item }) => (
                <TouchableOpacity style={styles.planRow} onPress={() => handlePickFromPlan(item)}>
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
            <KeyboardAvoidingView style={styles.flex} behavior="height">
            <ScrollView
              ref={ingredientsScrollRef}
              contentContainerStyle={styles.list}
              onScroll={onIngredientsScroll}
              scrollEventThrottle={16}
              onLayout={onIngredientsLayout}
            >
              <Text style={styles.title}>Izračunaj iz sastojaka</Text>
              <TextInput
                importantForAutofill="no"
                style={styles.input}
                placeholder="Naziv obroka (opcionalno)"
                value={ingredientsMealName}
                onChangeText={setIngredientsMealName}
                onFocus={onIngredientsFocus}
              />
              {ingredientRows.map((row, i) => (
                <View key={i} style={styles.row}>
                  <TextInput
                    importantForAutofill="no"
                    style={[styles.input, styles.ingredientName]}
                    placeholder="Sastojak (npr. piletina)"
                    value={row.name}
                    onChangeText={(v) => updateIngredientRow(i, 'name', v)}
                    onFocus={onIngredientsFocus}
                  />
                  <TextInput
                    importantForAutofill="no"
                    style={[styles.input, styles.ingredientQty]}
                    placeholder="Količina (npr. 200g)"
                    value={row.qty}
                    onChangeText={(v) => updateIngredientRow(i, 'qty', v)}
                    onFocus={onIngredientsFocus}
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
            </KeyboardAvoidingView>
          </SafeAreaView>
        </Modal>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8F6' },
  flex: { flex: 1 },
  form: { padding: 20, gap: 10 },
  title: { fontSize: 20, fontWeight: '800', color: '#1C2B23', marginBottom: 4, paddingHorizontal: 20 },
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
  closeBtn: { paddingVertical: 14, alignItems: 'center' },
  closeBtnText: { color: '#7A8B82', fontWeight: '600' },
  list: { padding: 20, gap: 10 },
  empty: { textAlign: 'center', color: '#7A8B82', marginTop: 24 },
  mealName: { fontSize: 15, fontWeight: '700', color: '#1C2B23' },
  mealMeta: { fontSize: 12, color: '#7A8B82', marginTop: 2 },
  planRow: { backgroundColor: '#fff', borderRadius: 12, padding: 14, gap: 2, marginBottom: 8 },
  ingredientName: { flex: 2 },
  ingredientQty: { flex: 1 },
  addRowBtn: { alignSelf: 'flex-start', paddingVertical: 6 },
  addRowBtnText: { color: '#2E7D5B', fontWeight: '700', fontSize: 13 },
});
