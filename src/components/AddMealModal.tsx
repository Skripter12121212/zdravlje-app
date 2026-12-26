import { useEffect, useState } from 'react';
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
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { addMeal, getMealPlan } from '@/db/queries';
import { dayOffsetInWeek, weekStartStr } from '@/lib/date';
import {
  estimateMealFromIngredients,
  estimateMealFromPhoto,
  MissingApiKeyError,
  type MealIngredient,
} from '@/lib/ai';
import { MEAL_TYPE_LABEL, type MealType, type PlannedMeal } from '@/lib/types';
import { colors } from '@/lib/theme';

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
  const [name, setName] = useState('');
  const [calories, setCalories] = useState('');
  const [protein, setProtein] = useState('');
  const [fat, setFat] = useState('');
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
    const fatVal = fat.trim() === '' ? null : parseFloat(fat);
    if (!name.trim() || !Number.isFinite(cal) || !Number.isFinite(prot) || (fatVal !== null && !Number.isFinite(fatVal))) {
      Alert.alert('Nedostaju podaci', 'Upiši naziv, kalorije i proteine prije spremanja.');
      return;
    }

    setSaving(true);
    try {
      const now = new Date();
      const time = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
      await addMeal(db, { date, time, name: name.trim(), calories: cal, protein_g: prot, fat_g: fatVal, type: mealType });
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
    setFat(String(meal.fat_g));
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
      setFat(String(estimate.fat_g));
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
      setFat(String(estimate.fat_g));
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
        <ScrollView contentContainerStyle={styles.form}>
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
                <ActivityIndicator color={colors.primary} />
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
          <TextInput
            importantForAutofill="no"
            style={styles.input}
            placeholder="Masti (g) — opcionalno"
            keyboardType="decimal-pad"
            value={fat}
            onChangeText={setFat}
          />

          <TouchableOpacity style={styles.addBtn} onPress={handleSave} disabled={saving}>
            {saving ? (
              <ActivityIndicator color={colors.dark} />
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
                    {item.calories} kcal · {item.protein_g} g proteina · {item.fat_g} g masti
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
            <ScrollView contentContainerStyle={styles.list}>
              <Text style={styles.title}>Izračunaj iz sastojaka</Text>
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
                  <ActivityIndicator color={colors.dark} />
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
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  form: { padding: 20, gap: 10 },
  title: { fontSize: 20, fontWeight: '800', color: colors.textPrimary, marginBottom: 4, paddingHorizontal: 20 },
  row: { flexDirection: 'row', gap: 10 },
  half: { flex: 1 },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 14,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.textPrimary,
    backgroundColor: colors.card,
  },
  sourceLabel: { color: colors.textMuted, fontSize: 12, fontWeight: '600', marginTop: 2 },
  sourceRow: { flexDirection: 'row', gap: 8 },
  sourceBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 10,
    alignItems: 'center',
  },
  sourceBtnDisabled: { borderColor: colors.border, opacity: 0.5 },
  sourceBtnText: { color: colors.primary, fontWeight: '700', fontSize: 12 },
  addBtn: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  addBtnText: { color: colors.dark, fontWeight: '700' },
  closeBtn: { paddingVertical: 14, alignItems: 'center' },
  closeBtnText: { color: colors.textSecondary, fontWeight: '600' },
  list: { padding: 20, gap: 10 },
  empty: { textAlign: 'center', color: colors.textSecondary, marginTop: 24 },
  mealName: { fontSize: 15, fontWeight: '700', color: colors.textPrimary },
  mealMeta: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  planRow: { backgroundColor: colors.card, borderRadius: 12, padding: 14, gap: 2, marginBottom: 8 },
  ingredientName: { flex: 2 },
  ingredientQty: { flex: 1 },
  addRowBtn: { alignSelf: 'flex-start', paddingVertical: 6 },
  addRowBtnText: { color: colors.primary, fontWeight: '700', fontSize: 13 },
});
