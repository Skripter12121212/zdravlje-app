import { useCallback, useState } from 'react';
import { useFocusEffect } from 'expo-router';
import { useSQLiteContext } from 'expo-sqlite';
import { KeyboardAvoidingView, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { addPantryItem, deletePantryItem, getPantryItems, getSetting, setSetting } from '@/db/queries';
import { formatDateHr, monthStartStr, todayStr } from '@/lib/date';
import { cancelCreatineReminders } from '@/lib/notifications';
import { Card } from '@/components/ui/Card';
import { CardHeader } from '@/components/ui/CardHeader';
import { colors } from '@/lib/theme';
import {
  ALLERGENS,
  BUDGET_PERIOD_LABEL,
  BUDGET_PERIODS,
  FOOD_VOLUME_LABEL,
  FOOD_VOLUME_LEVELS,
  toWeeklyBudgetEur,
  WEEKS_PER_MONTH,
  type BudgetPeriod,
  type FoodVolumeLevel,
  type PantryItem,
} from '@/lib/types';

export default function PrehranaPostavkeScreen() {
  const db = useSQLiteContext();
  const [apiKey, setApiKey] = useState('');
  const [dislikes, setDislikes] = useState('');
  const [foodVolume, setFoodVolume] = useState<FoodVolumeLevel>('srednje');
  const [budgetPeriod, setBudgetPeriod] = useState<BudgetPeriod>('tjedno');
  const [budgetAmount, setBudgetAmount] = useState('');
  const [selectedAllergens, setSelectedAllergens] = useState<string[]>([]);
  const [allergensSaved, setAllergensSaved] = useState(false);
  const [aiSaved, setAiSaved] = useState(false);
  const [creatineEnabled, setCreatineEnabled] = useState(false);
  const [creatineStartDate, setCreatineStartDate] = useState<string | null>(null);
  const [pantryItems, setPantryItems] = useState<PantryItem[]>([]);
  const [newPantryName, setNewPantryName] = useState('');
  const [newPantryQty, setNewPantryQty] = useState('');
  const [newPantryPrice, setNewPantryPrice] = useState('');

  const load = useCallback(async () => {
    setApiKey((await getSetting(db, 'gemini_api_key')) ?? '');
    setDislikes((await getSetting(db, 'dislikes')) ?? '');
    const volumeRaw = await getSetting(db, 'food_volume_preference');
    setFoodVolume((volumeRaw as FoodVolumeLevel) || 'srednje');
    const allergensRaw = await getSetting(db, 'selected_allergens');
    setSelectedAllergens(allergensRaw ? JSON.parse(allergensRaw) : []);
    const periodRaw = await getSetting(db, 'budget_period');
    setBudgetPeriod((periodRaw as BudgetPeriod) || 'tjedno');
    setBudgetAmount((await getSetting(db, 'budget_amount_eur')) ?? '');
    setCreatineEnabled((await getSetting(db, 'creatine_enabled')) === '1');
    setCreatineStartDate(await getSetting(db, 'creatine_start_date'));
    setPantryItems(await getPantryItems(db));
  }, [db]);

  useFocusEffect(
    useCallback(() => {
      load();
    }, [load])
  );

  const toggleAllergen = (id: string) => {
    setSelectedAllergens((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  };

  const saveAllergens = async () => {
    await setSetting(db, 'selected_allergens', JSON.stringify(selectedAllergens));
    setAllergensSaved(true);
    setTimeout(() => setAllergensSaved(false), 2000);
  };

  const saveAiSettings = async () => {
    await setSetting(db, 'gemini_api_key', apiKey.trim());
    await setSetting(db, 'dislikes', dislikes.trim());
    await setSetting(db, 'food_volume_preference', foodVolume);
    await setSetting(db, 'budget_period', budgetPeriod);
    await setSetting(db, 'budget_amount_eur', budgetAmount.trim());
    setAiSaved(true);
    setTimeout(() => setAiSaved(false), 2000);
  };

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

  const removePantry = async (id: number) => {
    await deletePantryItem(db, id);
    setPantryItems(await getPantryItems(db));
  };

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

  const monthStart = monthStartStr();
  const monthSpend = pantryItems
    .filter((p) => p.purchased_date >= monthStart)
    .reduce((sum, p) => sum + p.price_eur, 0);
  const budgetAmountNum = parseFloat(budgetAmount.replace(',', '.'));
  const monthlyBudgetEur =
    Number.isFinite(budgetAmountNum) && budgetAmountNum > 0
      ? budgetPeriod === 'mjesecno'
        ? budgetAmountNum
        : budgetAmountNum * WEEKS_PER_MONTH
      : null;

  return (
    <SafeAreaView style={styles.safe} edges={['bottom']}>
      <KeyboardAvoidingView style={styles.flex} behavior="height">
      <ScrollView contentContainerStyle={styles.container}>
        <Card>
          <CardHeader icon="warning-outline" title="Alergije" />
          <Text style={styles.helperText}>
            Ovo je tvrda, sigurnosna zabrana — AI plan obroka se nakon generiranja kodno provjerava
            protiv odabranih alergena (uključujući sinonime i prerađevine, npr. &bdquo;mliječni
            proizvodi&ldquo; hvata i sir/jogurt/vrhnje) i obrok koji ih sadrži se automatski odbija
            i zamjenjuje. Za
            obične stvari koje ne voliš (ali bi ih tolerirao u tragovima ili kao sastojak), koristi
            polje ispod — ovo polje je samo za ono što MORA biti potpuno izbjegnuto.
          </Text>
          <View style={[styles.segmented, { marginTop: 10 }]}>
            {ALLERGENS.map((a) => {
              const active = selectedAllergens.includes(a.id);
              return (
                <TouchableOpacity
                  key={a.id}
                  style={[styles.allergenChip, active && styles.allergenChipActive]}
                  onPress={() => toggleAllergen(a.id)}
                >
                  <Text style={[styles.allergenChipText, active && styles.allergenChipTextActive]}>
                    {a.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
          <TouchableOpacity style={styles.saveBtn} onPress={saveAllergens}>
            <Text style={styles.saveBtnText}>{allergensSaved ? 'Spremljeno ✓' : 'Spremi alergije'}</Text>
          </TouchableOpacity>
        </Card>

        <Card>
          <CardHeader icon="sparkles-outline" title="AI i preference" />
          <Text style={styles.fieldLabel}>Gemini API ključ</Text>
          <TextInput
            importantForAutofill="no"
            style={styles.input}
            value={apiKey}
            onChangeText={setApiKey}
            placeholder="Zalijepi svoj Gemini API ključ"
            placeholderTextColor={colors.textSecondary}
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
          />
          <Text style={styles.helperText}>
            Besplatan ključ dobiješ na aistudio.google.com. Koristi se za prepoznavanje obroka sa
            slike. Ključ ostaje samo u aplikaciji na tvom telefonu.
          </Text>
          <Text style={[styles.fieldLabel, { marginTop: 12 }]}>Ostalo što ne voliš / nijanse</Text>
          <TextInput
            importantForAutofill="no"
            style={[styles.input, styles.multiline]}
            value={dislikes}
            onChangeText={setDislikes}
            placeholder={
              'Npr. gljive, ne volim jaja samostalno (kajgana) ali volim ih u kolačima, rajčicu ' +
              'samo u tragovima kao pojačivač okusa (ne juhu od rajčice)...'
            }
            placeholderTextColor={colors.textSecondary}
            multiline
          />
          <Text style={styles.helperText}>
            Ovo AI uzima u obzir kao preferenciju, ali nije kodno garantirano kao alergije iznad —
            za nijanse (npr. &bdquo;OK u tragovima, ne kao glavni sastojak&ldquo;) je ovo pravo
            mjesto, baš jer ih nema smisla tvrdo zabraniti.
          </Text>
          <Text style={[styles.fieldLabel, { marginTop: 12 }]}>Koliko količinski voliš jesti</Text>
          <Text style={styles.helperText}>
            Ne mijenja kalorije ni proteine — samo bira namirnice manje ili veće zasitnosti (volumen,
            vlakna) tako da isti broj kalorija djeluje manje ili više obilno na tanjuru.
          </Text>
          <View style={[styles.segmented, { marginTop: 8 }]}>
            {FOOD_VOLUME_LEVELS.map((opt) => (
              <TouchableOpacity
                key={opt}
                style={[styles.segment, foodVolume === opt && styles.segmentActive]}
                onPress={() => setFoodVolume(opt)}
              >
                <Text style={[styles.segmentText, foodVolume === opt && styles.segmentTextActive]}>
                  {FOOD_VOLUME_LABEL[opt]}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={[styles.fieldLabel, { marginTop: 12 }]}>Budžet za namirnice — opcionalno</Text>
          <Text style={styles.helperText}>
            Cilj je i dalje što ukusnija hrana, ali uz jeftinije namirnice (riža, jaja, piletinska
            bedra, sezonsko povrće...) umjesto skupih. Ako plan ipak prijeđe budžet, app ga jednom
            automatski pokuša ponovno jeftinije — procjena cijene je gruba (hrvatske cijene), ne
            stvarni račun.
          </Text>
          <View style={[styles.segmented, { marginTop: 8 }]}>
            {BUDGET_PERIODS.map((opt) => (
              <TouchableOpacity
                key={opt}
                style={[styles.segment, budgetPeriod === opt && styles.segmentActive]}
                onPress={() => setBudgetPeriod(opt)}
              >
                <Text style={[styles.segmentText, budgetPeriod === opt && styles.segmentTextActive]}>
                  {BUDGET_PERIOD_LABEL[opt]}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
          <TextInput
            importantForAutofill="no"
            style={[styles.input, { marginTop: 8 }]}
            value={budgetAmount}
            onChangeText={setBudgetAmount}
            placeholder={budgetPeriod === 'tjedno' ? 'Npr. 60 (€ tjedno)' : 'Npr. 260 (€ mjesečno)'}
            placeholderTextColor={colors.textSecondary}
            keyboardType="decimal-pad"
          />
          {!!parseFloat(budgetAmount) && (
            <Text style={styles.helperText}>
              ≈ {toWeeklyBudgetEur(budgetPeriod, parseFloat(budgetAmount)).toFixed(2)} € tjedno
            </Text>
          )}

          <TouchableOpacity style={styles.saveBtn} onPress={saveAiSettings}>
            <Text style={styles.saveBtnText}>{aiSaved ? 'Spremljeno ✓' : 'Spremi AI postavke'}</Text>
          </TouchableOpacity>
        </Card>

        <Card>
          <CardHeader icon="basket-outline" title="Zaliha namirnica" />
          <Text style={styles.helperText}>
            Upiši što si stvarno kupio (npr. na veliko u Metrou/Staniću) — AI pri sljedećem
            generiranju plana prioritetno koristi ovo umjesto da predlaže novu kupovinu istog.
            Količina se NE miče automatski kad pojedeš obrok — ti ručno obrišeš stavku kad je
            potrošiš.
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
          <TouchableOpacity style={styles.saveBtn} onPress={addPantry}>
            <Text style={styles.saveBtnText}>Dodaj na zalihu</Text>
          </TouchableOpacity>
        </Card>

        <Card>
          <CardHeader icon="flask-outline" title="Postavke kreatina" />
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
            style={[styles.saveBtn, creatineEnabled && styles.disableBtn, { marginTop: 10 }]}
            onPress={handleToggleCreatineEnabled}
          >
            <Text style={[styles.saveBtnText, creatineEnabled && styles.disableBtnText]}>
              {creatineEnabled ? 'Prestani pratiti kreatin' : 'Uključi praćenje kreatina'}
            </Text>
          </TouchableOpacity>
        </Card>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.bg },
  flex: { flex: 1 },
  container: { padding: 20, gap: 16 },
  fieldLabel: { color: colors.textMuted, fontSize: 13, fontWeight: '600', marginBottom: 6 },
  helperText: { color: colors.textSecondary, fontSize: 11, marginTop: 6, lineHeight: 15 },
  input: {
    backgroundColor: colors.bg,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.textPrimary,
  },
  multiline: { minHeight: 60, textAlignVertical: 'top' },
  segmented: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  segment: {
    flex: 1,
    minWidth: 100,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: colors.border,
    alignItems: 'center',
    backgroundColor: colors.card,
  },
  segmentActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  segmentText: { color: colors.textPrimary, fontSize: 12, fontWeight: '500', textAlign: 'center' },
  segmentTextActive: { color: '#fff' },
  allergenChip: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  allergenChipActive: { backgroundColor: colors.danger, borderColor: colors.danger },
  allergenChipText: { color: colors.textPrimary, fontSize: 12, fontWeight: '500' },
  allergenChipTextActive: { color: '#fff', fontWeight: '700' },
  saveBtn: {
    backgroundColor: colors.primaryTint,
    borderRadius: 10,
    paddingVertical: 12,
    alignItems: 'center',
    marginTop: 14,
  },
  saveBtnText: { color: colors.primary, fontWeight: '700' },
  disableBtn: { backgroundColor: colors.warningTint },
  disableBtnText: { color: colors.danger },
  pantryRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  pantryText: { color: colors.textPrimary, fontSize: 12, flex: 1 },
  pantryDelete: { color: colors.danger, fontSize: 14, fontWeight: '700', paddingHorizontal: 6 },
  budgetOver: { color: colors.danger, fontWeight: '700' },
});
