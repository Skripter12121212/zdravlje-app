import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { Ionicons } from '@expo/vector-icons';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  addPantryItem,
  deletePantryItem,
  getCategoryPhotos,
  getMealPlan,
  getPantryItems,
  getProfile,
  getRecentMealNames,
  getSetting,
  saveMealPlan,
  setSetting,
} from '@/db/queries';
import { CalendarPicker } from '@/components/CalendarPicker';
import { weekStartStr, dayOffsetInWeek, dayLabelHr, formatDateHr, addDays, todayStr, monthStartStr } from '@/lib/date';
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
import { getAvgDailyStepsForCalc } from '@/lib/stepsConnect';
import { isDietBreakWeek } from '@/lib/dietBreak';
import { getDayType } from '@/lib/split';
import { colors, fonts } from '@/lib/theme';
import { CategoryPhoto } from '@/components/CategoryPhoto';
import { mealPhotoCategoryById, mealPhotoCategoryId } from '@/lib/mealPhotoCategories';
import { pickCategoryPhoto } from '@/lib/categoryPhotos';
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
  const [expandedMeal, setExpandedMeal] = useState<number | null>(null);
  const [showShoppingList, setShowShoppingList] = useState(false);
  const [showPantry, setShowPantry] = useState(false);
  const [dietBreakActive, setDietBreakActive] = useState(false);
  const [effectiveCalorieTarget, setEffectiveCalorieTarget] = useState<number | null>(null);
  const [trainingDayOffsets, setTrainingDayOffsets] = useState<number[]>([]);
  const [foodVolume, setFoodVolume] = useState<FoodVolumeLevel>('srednje');
  const [selectedAllergens, setSelectedAllergens] = useState<string[]>([]);
  const [budgetPeriod, setBudgetPeriod] = useState<BudgetPeriod>('tjedno');
  const [budgetAmount, setBudgetAmount] = useState('');
  const [mealPrepDays, setMealPrepDays] = useState(0);
  const [pantryItems, setPantryItems] = useState<PantryItem[]>([]);
  const [newPantryName, setNewPantryName] = useState('');
  const [newPantryQty, setNewPantryQty] = useState('');
  const [newPantryPrice, setNewPantryPrice] = useState('');
  const [selectedDate, setSelectedDate] = useState(todayStr());
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [categoryPhotos, setCategoryPhotos] = useState<Record<string, string>>({});

  const weekStart = weekStartStr(selectedDate);
  const dayOffset = dayOffsetInWeek(selectedDate);

  const budgetAmountNum = parseFloat(budgetAmount.replace(',', '.'));
  const weeklyBudgetEur =
    Number.isFinite(budgetAmountNum) && budgetAmountNum > 0
      ? toWeeklyBudgetEur(budgetPeriod, budgetAmountNum)
      : null;
  const monthlyBudgetEur = weeklyBudgetEur != null ? weeklyBudgetEur * WEEKS_PER_MONTH : null;

  const load = useCallback(async () => {
    const p = await getProfile(db);
    setProfile(p);
    setDislikes((await getSetting(db, 'dislikes')) ?? '');
    const volumeRaw = await getSetting(db, 'food_volume_preference');
    setFoodVolume((volumeRaw as FoodVolumeLevel) || 'srednje');
    const allergensRaw = await getSetting(db, 'selected_allergens');
    setSelectedAllergens(allergensRaw ? JSON.parse(allergensRaw) : []);
    const periodRaw = await getSetting(db, 'budget_period');
    setBudgetPeriod((periodRaw as BudgetPeriod) || 'tjedno');
    setBudgetAmount((await getSetting(db, 'budget_amount_eur')) ?? '');
    const savedPrepDays = await getSetting(db, 'prep_days_per_week');
    if (savedPrepDays) setPrepDays(parseInt(savedPrepDays, 10));
    const savedMealPrepDays = await getSetting(db, 'meal_prep_batch_days');
    setMealPrepDays(savedMealPrepDays ? parseInt(savedMealPrepDays, 10) : 0);
    const equipmentRaw = await getSetting(db, 'kitchen_equipment');
    setKitchenEquipment(equipmentRaw ? JSON.parse(equipmentRaw) : []);
    setPantryItems(await getPantryItems(db));
    setCategoryPhotos(await getCategoryPhotos(db));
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
      const avgDailySteps = await getAvgDailyStepsForCalc(db);
      const calc = calculateTargets({
        age: p.age,
        height_cm: p.height_cm,
        weight_kg: p.weight_kg,
        sex: p.sex,
        goal: p.goal,
        days_per_week: p.days_per_week,
        daily_activity_level: p.daily_activity_level,
        avg_daily_steps: avgDailySteps,
        target_weight_kg: null,
        target_date: null,
        metabolism_adjustment_kcal: metabolismAdjustmentRaw ? Number(metabolismAdjustmentRaw) : 0,
      });
      setEffectiveCalorieTarget(calc.tdee);
    } else {
      setEffectiveCalorieTarget(null);
    }
  }, [db, weekStart]);

  function selectDate(date: string) {
    setSelectedDate(date);
    setExpandedMeal(null);
  }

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
      const recentMealNames = await getRecentMealNames(db, weekStart);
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
        mealPrepDays,
        recentMealNames
      );
      await saveMealPlan(db, weekStart, data);
      setPlan(data);
    } catch (err) {
      Alert.alert('Greška', errorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  async function handleSwap(mealIndex: number, mealType: MealType) {
    if (!profile || !plan) return;
    const key = `${dayOffset}-${mealIndex}`;
    setSwapping(key);
    try {
      const recentMealNames = await getRecentMealNames(db, weekStart);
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
        pantryItems,
        recentMealNames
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

  const addPantry = async () => {
    const price = parseFloat(newPantryPrice.replace(',', '.'));
    if (!newPantryName.trim() || !newPantryQty.trim() || !Number.isFinite(price) || price < 0) return;
    await addPantryItem(db, {
      name: newPantryName.trim(),
      qty: newPantryQty.trim(),
      price_eur: price,
      purchased_date: todayStr(),
    });
    setNewPantryName('');
    setNewPantryQty('');
    setNewPantryPrice('');
    setPantryItems(await getPantryItems(db));
  };

  async function handlePickCategoryPhoto(categoryId: string) {
    const uri = await pickCategoryPhoto(db, categoryId);
    if (uri) setCategoryPhotos((prev) => ({ ...prev, [categoryId]: uri }));
  }

  const removePantry = async (id: number) => {
    await deletePantryItem(db, id);
    setPantryItems(await getPantryItems(db));
  };

  if (!profile) return null;

  const day = plan?.days.find((d) => d.day_offset === dayOffset) ?? null;
  const monthStart = monthStartStr();
  const monthSpend = pantryItems
    .filter((p) => p.purchased_date >= monthStart)
    .reduce((sum, p) => sum + p.price_eur, 0);

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <View style={styles.dayNav}>
        <TouchableOpacity style={styles.dayNavBtn} onPress={() => selectDate(addDays(selectedDate, -1))}>
          <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <TouchableOpacity onPress={() => setCalendarOpen(true)}>
          <Text style={styles.dayLabel}>{dayLabelHr(selectedDate)}</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.dayNavBtn} onPress={() => selectDate(addDays(selectedDate, 1))}>
          <Ionicons name="chevron-forward" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        {selectedDate !== todayStr() && (
          <TouchableOpacity style={styles.todayBtn} onPress={() => selectDate(todayStr())}>
            <Text style={styles.todayBtnText}>Danas</Text>
          </TouchableOpacity>
        )}
      </View>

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
        </View>

        <TouchableOpacity style={styles.panelToggle} onPress={() => setShowSettings((v) => !v)}>
          <Text style={styles.panelToggleText}>
            {showSettings ? '⚙️ Sakrij postavke plana' : '⚙️ Postavke plana i generiranje'}
          </Text>
        </TouchableOpacity>

        {(showSettings || !plan) && (
          <View style={styles.card}>
            <Text style={[styles.fieldLabel, { marginTop: 0 }]}>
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
                <ActivityIndicator color={colors.dark} />
              ) : (
                <Text style={styles.generateBtnText}>
                  {plan ? 'Generiraj novi plan za ovaj tjedan' : 'Generiraj tjedni plan'}
                </Text>
              )}
            </TouchableOpacity>
          </View>
        )}

        <TouchableOpacity style={styles.panelToggle} onPress={() => setShowPantry((v) => !v)}>
          <Text style={styles.panelToggleText}>
            {showPantry ? '🧺 Sakrij zalihu namirnica' : '🧺 Zaliha namirnica'}
          </Text>
        </TouchableOpacity>

        {showPantry && (
          <View style={styles.card}>
            <Text style={styles.helperText}>
              Upiši što si stvarno kupio (npr. na veliko u Metrou/Staniću) — AI pri sljedećem
              generiranju plana prioritetno koristi ovo umjesto da predlaže novu kupovinu istog.
              Količina se NE miče automatski kad pojedeš obrok — ručno obrišeš stavku kad je potrošiš.
            </Text>
            {pantryItems.length > 0 && (
              <View style={{ marginTop: 10, gap: 6 }}>
                {pantryItems.map((item) => (
                  <View key={item.id} style={styles.pantryRow}>
                    <Text style={styles.pantryText}>
                      • {item.name} — {item.qty} — {item.price_eur.toFixed(2)} € ({formatDateHr(item.purchased_date)})
                    </Text>
                    <TouchableOpacity onPress={() => removePantry(item.id)}>
                      <Text style={styles.pantryDelete}>✕</Text>
                    </TouchableOpacity>
                  </View>
                ))}
              </View>
            )}
            {monthlyBudgetEur != null && (
              <Text style={[styles.helperText, { marginTop: 10 }]}>
                Ovaj mjesec potrošeno na zalihu: {monthSpend.toFixed(2)} € / mjesečni budžet{' '}
                {monthlyBudgetEur.toFixed(2)} € — preostalo{' '}
                <Text style={monthlyBudgetEur - monthSpend < 0 ? styles.budgetOver : undefined}>
                  {(monthlyBudgetEur - monthSpend).toFixed(2)} €
                </Text>
                {' '}(ne uključuje tjedne kvarljive namirnice iz plana obroka).
              </Text>
            )}
            <Text style={[styles.fieldLabel, { marginTop: 12 }]}>Dodaj novu stavku</Text>
            <TextInput
              importantForAutofill="no"
              style={styles.input}
              value={newPantryName}
              onChangeText={setNewPantryName}
              placeholder="Naziv (npr. Piletinska prsa)"
              placeholderTextColor={colors.textSecondary}
            />
            <View style={{ flexDirection: 'row', gap: 8, marginTop: 8 }}>
              <TextInput
                importantForAutofill="no"
                style={[styles.input, { flex: 1 }]}
                value={newPantryQty}
                onChangeText={setNewPantryQty}
                placeholder="Količina (npr. 3 kg)"
                placeholderTextColor={colors.textSecondary}
              />
              <TextInput
                importantForAutofill="no"
                style={[styles.input, { flex: 1 }]}
                value={newPantryPrice}
                onChangeText={setNewPantryPrice}
                placeholder="Cijena (€)"
                placeholderTextColor={colors.textSecondary}
                keyboardType="decimal-pad"
              />
            </View>
            <TouchableOpacity style={styles.generateBtn} onPress={addPantry}>
              <Text style={styles.generateBtnText}>Dodaj na zalihu</Text>
            </TouchableOpacity>
          </View>
        )}

        {plan && (
          <>
            <TouchableOpacity
              style={styles.panelToggle}
              onPress={() => setShowShoppingList((v) => !v)}
            >
              <Text style={styles.panelToggleText}>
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

            {day ? (
              <>
                <Text style={styles.dayHeading}>
                  {DAY_LABEL_HR[day.day_offset]} · {formatDateHr(selectedDate)}
                  {trainingDayOffsets.includes(day.day_offset) ? ' 🏋️' : ''}
                </Text>
                {day.meals.map((meal, i) => {
                  const key = `${day.day_offset}-${i}`;
                  const expanded = expandedMeal === i;
                  const photoCategoryId = mealPhotoCategoryId(
                    meal.name,
                    meal.ingredients.map((ing) => ing.name)
                  );
                  return (
                    <View key={i} style={styles.mealCard}>
                      <View style={styles.mealHeaderRow}>
                        <Text style={styles.mealType}>{MEAL_TYPE_LABEL[meal.type]}</Text>
                        <TouchableOpacity
                          onPress={() => handleSwap(i, meal.type)}
                          disabled={swapping === key}
                        >
                          {swapping === key ? (
                            <ActivityIndicator size="small" color={colors.primary} />
                          ) : (
                            <Text style={styles.swapBtn}>Zamijeni</Text>
                          )}
                        </TouchableOpacity>
                      </View>
                      <View style={styles.mealMainRow}>
                        <CategoryPhoto
                          uri={categoryPhotos[photoCategoryId]}
                          categoryId={photoCategoryId}
                          kind="obrok"
                          icon={mealPhotoCategoryById(photoCategoryId).icon}
                          label={meal.name}
                          size={56}
                          onPress={() => handlePickCategoryPhoto(photoCategoryId)}
                        />
                        <TouchableOpacity
                          style={styles.mealMainText}
                          onPress={() => setExpandedMeal(expanded ? null : i)}
                        >
                          <Text style={styles.mealName}>{meal.name}</Text>
                          <Text style={styles.mealMeta}>
                            {meal.calories} kcal · {meal.protein_g} g proteina · {meal.fat_g} g masti
                          </Text>
                        </TouchableOpacity>
                      </View>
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
                      {!expanded && (
                        <Text style={styles.expandHint} onPress={() => setExpandedMeal(i)}>
                          Prikaži sastojke i recept ›
                        </Text>
                      )}
                      {expanded && (
                        <View style={{ marginTop: 6 }}>
                          <Text style={styles.recipeLabel}>Sastojci</Text>
                          <Text style={styles.ingredients}>
                            {meal.ingredients.map((ing) => `${ing.name} (${ing.qty})`).join(', ')}
                          </Text>
                          <Text style={[styles.recipeLabel, { marginTop: 8 }]}>Recept</Text>
                          <Text style={styles.recipeText}>
                            {meal.recipe || 'Recept nije dostupan za ovaj plan — generiraj novi.'}
                          </Text>
                        </View>
                      )}
                    </View>
                  );
                })}
              </>
            ) : (
              <View style={styles.card}>
                <Text style={styles.helperText}>
                  Nema plana za {DAY_LABEL_HR[dayOffset]} ({formatDateHr(selectedDate)}) — plan postoji
                  samo za tjedan generiran iznad.
                </Text>
              </View>
            )}
          </>
        )}
      </ScrollView>

      <CalendarPicker
        visible={calendarOpen}
        selectedDate={selectedDate}
        profile={profile}
        onSelect={selectDate}
        onClose={() => setCalendarOpen(false)}
      />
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
  safe: { flex: 1, backgroundColor: colors.bg },
  dayNav: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    paddingTop: 12,
    paddingBottom: 4,
    backgroundColor: colors.bg,
  },
  dayNavBtn: { padding: 6 },
  dayLabel: { fontSize: 16, fontFamily: fonts.extrabold, color: colors.textPrimary, minWidth: 110, textAlign: 'center' },
  todayBtn: {
    position: 'absolute',
    right: 20,
    backgroundColor: colors.primaryTint,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
  },
  todayBtnText: { color: colors.primary, fontFamily: fonts.bold, fontSize: 12 },
  container: { padding: 20, gap: 28 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    gap: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  cardTitle: { fontSize: 14, fontFamily: fonts.bold, color: colors.textPrimary, marginBottom: 6 },
  helperText: { color: colors.textSecondary, fontSize: 12 },
  dietBreakNote: { color: colors.warningText, fontSize: 12, marginTop: 8, lineHeight: 17 },
  budgetLine: { color: colors.primary, fontSize: 12, fontFamily: fonts.semibold, marginTop: 8, lineHeight: 17 },
  budgetOver: { color: colors.danger },
  fieldLabel: { color: colors.textMuted, fontSize: 13, fontFamily: fonts.semibold, marginBottom: 6 },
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
  stepperValue: { fontSize: 18, fontFamily: fonts.semibold, minWidth: 24, textAlign: 'center', color: colors.textPrimary },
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
  generateBtn: {
    backgroundColor: colors.primary,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 14,
  },
  generateBtnText: { color: colors.dark, fontFamily: fonts.bold },
  panelToggle: {
    alignSelf: 'flex-start',
    backgroundColor: colors.primaryTint,
    borderRadius: 20,
    paddingVertical: 7,
    paddingHorizontal: 14,
  },
  panelToggleText: { color: colors.primary, fontFamily: fonts.bold, fontSize: 12 },
  input: {
    backgroundColor: colors.bg,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.textPrimary,
    marginTop: 8,
  },
  pantryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  pantryText: { color: colors.textPrimary, fontSize: 12, flex: 1 },
  pantryDelete: { color: colors.danger, fontSize: 14, fontFamily: fonts.bold, paddingHorizontal: 6 },
  departmentTitle: { fontFamily: fonts.bold, color: colors.textPrimary, marginBottom: 2 },
  shoppingItem: { color: colors.textMuted, fontSize: 13, lineHeight: 19 },
  dayHeading: { fontSize: 14, fontFamily: fonts.bold, color: colors.textPrimary },
  mealCard: {
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 16,
    gap: 4,
    borderWidth: 1,
    borderColor: colors.border,
  },
  mealHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  mealMainRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 },
  mealMainText: { flex: 1 },
  mealType: { fontSize: 12, fontFamily: fonts.bold, color: colors.textSecondary, textTransform: 'uppercase' },
  swapBtn: { color: colors.primary, fontSize: 12, fontFamily: fonts.bold },
  mealName: { fontSize: 15, fontFamily: fonts.bold, color: colors.textPrimary, marginTop: 2 },
  mealMeta: { fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  volumeWarning: { fontSize: 11, color: colors.warningText, marginTop: 3, lineHeight: 15 },
  allergenWarning: { fontSize: 12, color: colors.danger, fontFamily: fonts.bold, marginTop: 3, lineHeight: 16 },
  expandHint: { fontSize: 12, color: colors.primary, fontFamily: fonts.semibold, marginTop: 6 },
  recipeLabel: { fontSize: 12, fontFamily: fonts.bold, color: colors.textPrimary },
  ingredients: { fontSize: 12, color: colors.textMuted, marginTop: 4, lineHeight: 17 },
  recipeText: { fontSize: 13, color: colors.textPrimary, marginTop: 4, lineHeight: 19 },
});
