import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { getMealPlan, getPantryItems, getProfile, getSetting, saveMealPlan, setSetting } from '@/db/queries';
import { weekStartStr, formatDateHr, addDays } from '@/lib/date';
import {
  generateWeeklyMealPlan,
  isVolumeCompliant,
  mealEnergyDensity,
  regenerateMealChecked,
  weeklyPlanCost,
} from '@/lib/mealPlanAi';
import { mealAllergenViolations } from '@/lib/allergens';
import { MissingApiKeyError } from '@/lib/ai';
import { calculateTargets } from '@/lib/calc';
import { isDietBreakWeek } from '@/lib/dietBreak';
import { getDayType } from '@/lib/split';
import {
  DAY_LABEL_HR,
  DEPARTMENT_LABEL,
  isFreezableDepartment,
  KITCHEN_EQUIPMENT,
  KITCHEN_EQUIPMENT_LABEL,
  MEAL_TYPE_LABEL,
  scaleQtyToMonthly,
  toWeeklyBudgetEur,
  WEEKS_PER_MONTH,
  type BudgetPeriod,
  type FoodVolumeLevel,
  type MealPlanData,
  type MealType,
  type PantryItem,
  type Profile,
  type ShoppingListGroup,
} from '@/lib/types';

export default function Plan() {
  const db = useSQLiteContext();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [plan, setPlan] = useState<MealPlanData | null>(null);
  const [dislikes, setDislikes] = useState('');
  const [prepDays, setPrepDays] = useState(3);
  const [kitchenEquipment, setKitchenEquipment] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [swapping, setSwapping] = useState<string | null>(null);
  const [showShoppingList, setShowShoppingList] = useState(false);
  const [dietBreakActive, setDietBreakActive] = useState(false);
  const [effectiveCalorieTarget, setEffectiveCalorieTarget] = useState<number | null>(null);
  const [trainingDayOffsets, setTrainingDayOffsets] = useState<number[]>([]);
  const [foodVolume, setFoodVolume] = useState<FoodVolumeLevel>('srednje');
  const [selectedAllergens, setSelectedAllergens] = useState<string[]>([]);
  const [weeklyBudgetEur, setWeeklyBudgetEur] = useState<number | null>(null);
  const [mealPrepDays, setMealPrepDays] = useState(0);
  const [pantryItems, setPantryItems] = useState<PantryItem[]>([]);

  const weekStart = weekStartStr();

  const load = useCallback(async () => {
    const p = await getProfile(db);
    setProfile(p);
    setDislikes((await getSetting(db, 'dislikes')) ?? '');
    const volumeRaw = await getSetting(db, 'food_volume_preference');
    setFoodVolume((volumeRaw as FoodVolumeLevel) || 'srednje');
    const allergensRaw = await getSetting(db, 'selected_allergens');
    setSelectedAllergens(allergensRaw ? JSON.parse(allergensRaw) : []);
    const budgetPeriodRaw = await getSetting(db, 'budget_period');
    const budgetAmountRaw = await getSetting(db, 'budget_amount_eur');
    const budgetAmount = budgetAmountRaw ? parseFloat(budgetAmountRaw) : NaN;
    setWeeklyBudgetEur(
      Number.isFinite(budgetAmount) && budgetAmount > 0
        ? toWeeklyBudgetEur((budgetPeriodRaw as BudgetPeriod) || 'tjedno', budgetAmount)
        : null
    );
    const savedPrepDays = await getSetting(db, 'prep_days_per_week');
    if (savedPrepDays) setPrepDays(parseInt(savedPrepDays, 10));
    const savedMealPrepDays = await getSetting(db, 'meal_prep_batch_days');
    setMealPrepDays(savedMealPrepDays ? parseInt(savedMealPrepDays, 10) : 0);
    const equipmentRaw = await getSetting(db, 'kitchen_equipment');
    setKitchenEquipment(equipmentRaw ? JSON.parse(equipmentRaw) : []);
    setPantryItems(await getPantryItems(db));
    const existing = await getMealPlan(db, weekStart);
    setPlan(existing?.data ?? null);

    if (p) {
      const minutesRaw = await getSetting(db, 'training_minutes_per_weekday');
      const minutes: number[] = minutesRaw ? JSON.parse(minutesRaw) : [45, 45, 45, 45, 45, 45, 45];
      const offsets: number[] = [];
      for (let offset = 0; offset < 7; offset++) {
        const dateStr = addDays(weekStart, offset);
        const dayType = getDayType(p.days_per_week, dateStr);
        if (dayType !== 'odmor' && (minutes[offset] ?? 45) > 0) offsets.push(offset);
      }
      setTrainingDayOffsets(offsets);
    }

    const dietBreakWeekStart = await getSetting(db, 'diet_break_week_start');
    const isActive = isDietBreakWeek(dietBreakWeekStart, weekStart);
    setDietBreakActive(isActive);
    if (isActive && p) {
      const metabolismAdjustmentRaw = await getSetting(db, 'metabolism_adjustment_kcal');
      const calc = calculateTargets({
        age: p.age,
        height_cm: p.height_cm,
        weight_kg: p.weight_kg,
        sex: p.sex,
        goal: p.goal,
        days_per_week: p.days_per_week,
        daily_activity_level: p.daily_activity_level,
        target_weight_kg: null,
        target_date: null,
        metabolism_adjustment_kcal: metabolismAdjustmentRaw ? Number(metabolismAdjustmentRaw) : 0,
      });
      setEffectiveCalorieTarget(calc.tdee);
    } else {
      setEffectiveCalorieTarget(null);
    }
  }, [db, weekStart]);

  function toggleKitchenEquipment(item: string) {
    setKitchenEquipment((items) =>
      items.includes(item) ? items.filter((i) => i !== item) : [...items, item]
    );
  }

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  async function handleGenerate() {
    if (!profile) return;
    await setSetting(db, 'prep_days_per_week', String(prepDays));
    await setSetting(db, 'kitchen_equipment', JSON.stringify(kitchenEquipment));
    await setSetting(db, 'meal_prep_batch_days', String(mealPrepDays));

    setLoading(true);
    try {
      const data = await generateWeeklyMealPlan(
        db,
        profile,
        dislikes,
        prepDays,
        kitchenEquipment,
        effectiveCalorieTarget ?? profile.calorie_target,
        dietBreakActive,
        trainingDayOffsets,
        foodVolume,
        selectedAllergens,
        weeklyBudgetEur,
        pantryItems,
        mealPrepDays
      );
      await saveMealPlan(db, weekStart, data);
      setPlan(data);
    } catch (err) {
      Alert.alert('Greška', errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleSwap(dayOffset: number, mealIndex: number, mealType: MealType) {
    if (!profile || !plan) return;
    const key = `${dayOffset}-${mealIndex}`;
    setSwapping(key);
    try {
      const replacement = await regenerateMealChecked(
        db,
        profile,
        dislikes,
        mealType,
        'korisnik je zatražio drugu opciju',
        kitchenEquipment,
        effectiveCalorieTarget ?? profile.calorie_target,
        dietBreakActive,
        trainingDayOffsets.includes(dayOffset),
        foodVolume,
        selectedAllergens,
        weeklyBudgetEur,
        pantryItems
      );
      const updated: MealPlanData = {
        ...plan,
        days: plan.days.map((d) =>
          d.day_offset !== dayOffset
            ? d
            : { ...d, meals: d.meals.map((m, i) => (i === mealIndex ? replacement : m)) }
        ),
      };
      await saveMealPlan(db, weekStart, updated);
      setPlan(updated);
    } catch (err) {
      Alert.alert('Greška', errorMessage(err));
    } finally {
      setSwapping(null);
    }
  }

  if (!profile) return null;

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Tjedni AI plan obroka</Text>
          <Text style={styles.helperText}>Tjedan od {formatDateHr(weekStart)}.</Text>
          {dietBreakActive && effectiveCalorieTarget !== null && (
            <Text style={styles.dietBreakNote}>
              Diet break tjedan — plan cilja {effectiveCalorieTarget} kcal/dan (održavanje) umjesto
              uobičajenog deficita.
            </Text>
          )}
          {plan && (
            <Text
              style={[
                styles.budgetLine,
                weeklyBudgetEur != null && weeklyPlanCost(plan) > weeklyBudgetEur && styles.budgetOver,
              ]}
            >
              Procijenjeni tjedni trošak: {weeklyPlanCost(plan).toFixed(2)} €
              {weeklyBudgetEur != null ? ` / cilj ${weeklyBudgetEur.toFixed(2)} €` : ''} (gruba AI
              procjena, ne stvarna cijena)
            </Text>
          )}
          <Text style={[styles.fieldLabel, { marginTop: 10 }]}>
            Koliko dana ovaj tjedan imaš vremena kuhati: {prepDays}
          </Text>
          <View style={styles.stepperRow}>
            <TouchableOpacity
              style={styles.stepperBtn}
              onPress={() => setPrepDays((d) => Math.max(0, d - 1))}
            >
              <Text style={styles.stepperBtnText}>−</Text>
            </TouchableOpacity>
            <Text style={styles.stepperValue}>{prepDays}</Text>
            <TouchableOpacity
              style={styles.stepperBtn}
              onPress={() => setPrepDays((d) => Math.min(7, d + 1))}
            >
              <Text style={styles.stepperBtnText}>+</Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.fieldLabel, { marginTop: 14 }]}>
            Meal-prep: isti obrok ponovi {mealPrepDays > 1 ? `${mealPrepDays} dana zaredom` : 'isključeno'}
          </Text>
          <Text style={styles.helperText}>
            Umjesto da svaki dan kuhaš nešto drugo, skuhaj jedan glavni obrok u većoj količini i jedi
            ga nepromijenjen kroz nekoliko uzastopnih dana.
          </Text>
          <View style={styles.stepperRow}>
            <TouchableOpacity
              style={styles.stepperBtn}
              onPress={() => setMealPrepDays((d) => Math.max(0, d - 1))}
            >
              <Text style={styles.stepperBtnText}>−</Text>
            </TouchableOpacity>
            <Text style={styles.stepperValue}>{mealPrepDays}</Text>
            <TouchableOpacity
              style={styles.stepperBtn}
              onPress={() => setMealPrepDays((d) => Math.min(5, d + 1))}
            >
              <Text style={styles.stepperBtnText}>+</Text>
            </TouchableOpacity>
          </View>

          <Text style={[styles.fieldLabel, { marginTop: 14 }]}>Oprema za kuhanje koju imaš kod kuće</Text>
          <View style={styles.chipRow}>
            {KITCHEN_EQUIPMENT.map((item) => {
              const active = kitchenEquipment.includes(item);
              return (
                <TouchableOpacity
                  key={item}
                  style={[styles.chip, active && styles.chipActive]}
                  onPress={() => toggleKitchenEquipment(item)}
                >
                  <Text style={[styles.chipText, active && styles.chipTextActive]}>
                    {KITCHEN_EQUIPMENT_LABEL[item]}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>

          <TouchableOpacity style={styles.generateBtn} onPress={handleGenerate} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#fff" />
            ) : (
              <Text style={styles.generateBtnText}>
                {plan ? 'Generiraj novi plan za ovaj tjedan' : 'Generiraj tjedni plan'}
              </Text>
            )}
          </TouchableOpacity>
        </View>

        {plan && (
          <>
            <TouchableOpacity
              style={styles.shoppingToggle}
              onPress={() => setShowShoppingList((v) => !v)}
            >
              <Text style={styles.shoppingToggleText}>
                {showShoppingList ? '📋 Sakrij listu za kupovinu' : '🛒 Prikaži listu za kupovinu'}
              </Text>
            </TouchableOpacity>

            {showShoppingList &&
              (() => {
                const freezableGroups = plan.shopping_list.filter((g) => isFreezableDepartment(g.department));
                const perishableGroups = plan.shopping_list.filter((g) => !isFreezableDepartment(g.department));
                const renderItem = (item: ShoppingListGroup['items'][number], i: number, monthly: boolean) => {
                  const name = typeof item === 'string' ? item : item.name;
                  const qtyRaw = typeof item === 'string' ? null : item.qty;
                  const priceRaw = typeof item === 'string' ? null : item.estimated_price_eur;
                  const qty = monthly && qtyRaw ? scaleQtyToMonthly(qtyRaw) : qtyRaw;
                  const price = monthly && priceRaw != null ? priceRaw * WEEKS_PER_MONTH : priceRaw;
                  return (
                    <Text key={i} style={styles.shoppingItem}>
                      • {name}
                      {qty ? ` — ${qty}` : ''}
                      {price != null ? ` — ~${price.toFixed(2)} €` : ''}
                    </Text>
                  );
                };
                return (
                  <>
                    {freezableGroups.length > 0 && (
                      <View style={styles.card}>
                        <Text style={styles.cardTitle}>🧊 Kupi odjednom za mjesec dana</Text>
                        <Text style={styles.helperText}>
                          Meso/riba, smrznuto i suha roba/konzerve dugo traju ili se dobro zamrzavaju —
                          jeftinije je kupiti veću zalihu odjednom (npr. meso zamrznuti) nego svaki
                          tjedan po malo. Količine/cijene ispod su okvirna mjesečna zaliha (tjedna ×
                          ~{WEEKS_PER_MONTH.toFixed(1)}), ne stvarni račun.
                        </Text>
                        {freezableGroups.map((group) => (
                          <View key={group.department} style={{ marginTop: 10 }}>
                            <Text style={styles.departmentTitle}>{DEPARTMENT_LABEL[group.department]}</Text>
                            {group.items.map((item, i) => renderItem(item, i, true))}
                          </View>
                        ))}
                      </View>
                    )}
                    {perishableGroups.length > 0 && (
                      <View style={styles.card}>
                        <Text style={styles.cardTitle}>🥦 Kupuj tjedno</Text>
                        <Text style={styles.helperText}>
                          Voće/povrće, mliječno/jaja i pekara su kvarljivi — kupuj ih svaki tjedan po
                          tekućem planu, ne unaprijed za mjesec.
                        </Text>
                        {perishableGroups.map((group) => (
                          <View key={group.department} style={{ marginTop: 10 }}>
                            <Text style={styles.departmentTitle}>{DEPARTMENT_LABEL[group.department]}</Text>
                            {group.items.map((item, i) => renderItem(item, i, false))}
                          </View>
                        ))}
                      </View>
                    )}
                  </>
                );
              })()}

            {plan.days.map((day) => (
              <View key={day.day_offset} style={styles.card}>
                <Text style={styles.cardTitle}>
                  {DAY_LABEL_HR[day.day_offset]} · {formatDateHr(addDays(weekStart, day.day_offset))}
                  {trainingDayOffsets.includes(day.day_offset) ? ' 🏋️' : ''}
                </Text>
                {day.meals.map((meal, i) => {
                  const key = `${day.day_offset}-${i}`;
                  return (
                    <View key={i} style={styles.mealBlock}>
                      <View style={styles.mealHeaderRow}>
                        <Text style={styles.mealType}>{MEAL_TYPE_LABEL[meal.type]}</Text>
                        <TouchableOpacity
                          onPress={() => handleSwap(day.day_offset, i, meal.type)}
                          disabled={swapping === key}
                        >
                          {swapping === key ? (
                            <ActivityIndicator size="small" color="#2E7D5B" />
                          ) : (
                            <Text style={styles.swapBtn}>Zamijeni</Text>
                          )}
                        </TouchableOpacity>
                      </View>
                      <Text style={styles.mealName}>{meal.name}</Text>
                      <Text style={styles.mealMeta}>
                        {meal.calories} kcal · {meal.protein_g} g proteina · {meal.fat_g} g masti
                      </Text>
                      {mealAllergenViolations(meal, selectedAllergens).length > 0 && (
                        <Text style={styles.allergenWarning}>
                          ⚠ SADRŽI ALERGEN ({mealAllergenViolations(meal, selectedAllergens).join(', ')}) —
                          NE jedi ovaj obrok, klikni &bdquo;Zamijeni&ldquo;
                        </Text>
                      )}
                      {!isVolumeCompliant(meal, foodVolume) && (
                        <Text style={styles.volumeWarning}>
                          ⚠ gušći ({mealEnergyDensity(meal).toFixed(1)} kcal/g) nego traženi volumen —
                          klikni &bdquo;Zamijeni&ldquo; ponovno ako želiš još jedan pokušaj
                        </Text>
                      )}
                      <Text style={styles.ingredients}>
                        {meal.ingredients.map((ing) => `${ing.name} (${ing.qty})`).join(', ')}
                      </Text>
                    </View>
                  );
                })}
              </View>
            ))}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function errorMessage(err: unknown): string {
  if (err instanceof MissingApiKeyError) return err.message;
  if (err instanceof Error && err.message) {
    return `Generiranje plana nije uspjelo: ${err.message}`;
  }
  return 'Generiranje plana nije uspjelo. Provjeri internetsku vezu i API ključ u Profilu.';
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: '#F4F8F6' },
  container: { padding: 20, gap: 16 },
  card: { backgroundColor: '#fff', borderRadius: 14, padding: 16, gap: 4 },
  cardTitle: { fontSize: 14, fontWeight: '700', color: '#1C2B23', marginBottom: 6 },
  helperText: { color: '#7A8B82', fontSize: 12 },
  dietBreakNote: { color: '#A15C1E', fontSize: 12, marginTop: 8, lineHeight: 17 },
  budgetLine: { color: '#2E7D5B', fontSize: 12, fontWeight: '600', marginTop: 8, lineHeight: 17 },
  budgetOver: { color: '#C0392B' },
  fieldLabel: { color: '#4F6A5C', fontSize: 13, fontWeight: '600', marginBottom: 6 },
  stepperRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  stepperBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#2E7D5B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepperBtnText: { color: '#fff', fontSize: 20, fontWeight: '700' },
  stepperValue: { fontSize: 18, fontWeight: '600', minWidth: 24, textAlign: 'center', color: '#1C2B23' },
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
  generateBtn: {
    backgroundColor: '#2E7D5B',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 14,
  },
  generateBtnText: { color: '#fff', fontWeight: '700' },
  shoppingToggle: {
    backgroundColor: '#E8F2EC',
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
  },
  shoppingToggleText: { color: '#2E7D5B', fontWeight: '700' },
  departmentTitle: { fontWeight: '700', color: '#1C2B23', marginBottom: 2 },
  shoppingItem: { color: '#4F6A5C', fontSize: 13, lineHeight: 19 },
  mealBlock: { borderTopWidth: 1, borderTopColor: '#EEF2F0', paddingVertical: 8 },
  mealHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  mealType: { fontSize: 12, fontWeight: '700', color: '#7A8B82', textTransform: 'uppercase' },
  swapBtn: { color: '#2E7D5B', fontSize: 12, fontWeight: '700' },
  mealName: { fontSize: 15, fontWeight: '700', color: '#1C2B23', marginTop: 2 },
  mealMeta: { fontSize: 12, color: '#7A8B82', marginTop: 2 },
  volumeWarning: { fontSize: 11, color: '#A15C1E', marginTop: 3, lineHeight: 15 },
  allergenWarning: { fontSize: 12, color: '#C0392B', fontWeight: '700', marginTop: 3, lineHeight: 16 },
  ingredients: { fontSize: 12, color: '#4F6A5C', marginTop: 4, lineHeight: 17 },
});
