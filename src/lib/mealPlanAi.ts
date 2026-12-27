import type { SQLiteDatabase } from 'expo-sqlite';
import { getSetting } from '@/db/queries';
import { MissingApiKeyError } from '@/lib/ai';
import { GEMINI_API_URL, GEMINI_TIMEOUT_MS } from '@/lib/aiConfig';
import { mealAllergenViolations } from '@/lib/allergens';
import {
  ALLERGENS,
  type FoodVolumeLevel,
  type MealPlanData,
  type MealType,
  type PantryItem,
  type PlannedMeal,
  type Profile,
} from '@/lib/types';

const DEPARTMENTS = [
  'voce_povrce',
  'mesnica_riba',
  'mljecni_jaja',
  'pekara',
  'suha_roba',
  'smrznuto',
  'ostalo',
];

const MEAL_TYPES = ['dorucak', 'rucak', 'vecera', 'uzina'];

const dayPlanSchema = {
  type: 'OBJECT',
  properties: {
    day_offset: { type: 'INTEGER' },
    meals: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          type: { type: 'STRING', enum: MEAL_TYPES },
          name: { type: 'STRING' },
          calories: { type: 'INTEGER' },
          protein_g: { type: 'NUMBER' },
          fat_g: { type: 'NUMBER' },
          total_weight_g: { type: 'INTEGER' },
          ingredients: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                name: { type: 'STRING' },
                qty: { type: 'STRING' },
                department: { type: 'STRING', enum: DEPARTMENTS },
              },
              required: ['name', 'qty', 'department'],
            },
          },
          recipe: { type: 'STRING' },
        },
        required: [
          'type', 'name', 'calories', 'protein_g', 'fat_g', 'total_weight_g', 'ingredients', 'recipe',
        ],
      },
    },
  },
  required: ['day_offset', 'meals'],
};

const planSchema = {
  type: 'OBJECT',
  properties: {
    days: { type: 'ARRAY', items: dayPlanSchema },
    shopping_list: {
      type: 'ARRAY',
      items: {
        type: 'OBJECT',
        properties: {
          department: { type: 'STRING', enum: DEPARTMENTS },
          items: {
            type: 'ARRAY',
            items: {
              type: 'OBJECT',
              properties: {
                name: { type: 'STRING' },
                qty: { type: 'STRING' },
                estimated_price_eur: { type: 'NUMBER' },
              },
              required: ['name', 'qty', 'estimated_price_eur'],
            },
          },
        },
        required: ['department', 'items'],
      },
    },
  },
  required: ['days', 'shopping_list'],
};

async function callGemini(apiKey: string, prompt: string, schema: object): Promise<any> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${GEMINI_API_URL}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', responseSchema: schema },
      }),
      signal: controller.signal,
    });
  } catch (err) {
    if (err instanceof Error && err.name === 'AbortError') {
      throw new Error('AI zahtjev je predugo trajao (45s) — pokušaj ponovno.');
    }
    throw err;
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`AI zahtjev nije uspio (${response.status}): ${text.slice(0, 200)}`);
  }

  const json = await response.json();
  const text: string | undefined = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('AI odgovor je prazan.');
  return JSON.parse(text);
}

/**
 * Ukus/raznolikost NIJE kozmetika — korisnik je eksplicitno rekao da ne želi "fitness hranu"
 * (bezukusna piletina s rižom) nego jela u kojima stvarno uživa, inače dugoročna pridržavanja
 * (adherence) nema, bez obzira koliko su brojke na papiru savršene. Zato je dio svakog prompta.
 */
const TASTE_INSTRUCTION =
  'VRLO VAŽNO — ukus i raznolikost nisu manje bitni od brojki: korisnik želi jela u kojima ' +
  'stvarno uživa dok je na dijeti, ne bezukusnu "fitness hranu" (npr. gola piletina s rižom). ' +
  'Koristi začine, umake, marinade i raznovrsne hrvatske/mediteranske/internacionalne recepte ' +
  '— isti ukupni kalorijski/proteinski cilj se može postići s puno više okusa (npr. piletina ' +
  'marinirana u limunu/češnjaku/papriki, tjestenina s bogatim umakom od manje masnih sastojaka, ' +
  'curry, wok, tacos s posnijim nadjevom...). Izbjegavaj repetitivne "dijetne" obroke iz tjedna ' +
  'u tjedan.';

/**
 * Isti kalorijski/proteinski cilj se može "osjećati" vrlo različito sito ovisno o volumenu i
 * vlaknima hrane (Rolls i sur. — "volumetrics"), ne samo o brojkama. Ovo NE mijenja cilj, samo
 * bira namirnice drugačije energetske gustoće da obrok odgovara koliko korisnik stvarno voli
 * jesti količinski — ignorirati ovo bi za nekoga tko voli puno jesti značilo neodrživ plan
 * (npr. skyr + jabuka za doručak), bez obzira koliko su brojke na papiru točne.
 */
function foodVolumeInstruction(level: FoodVolumeLevel): string {
  if (level === 'puno') {
    return (
      '- preferirani volumen hrane: PUNO — korisnik voli jesti puno i obroci s malo hrane na ' +
      'tanjuru (npr. šaka oraščića, jogurt s komadom voća) ga NE bi zasitili, bez obzira na ' +
      'kalorije/proteine u njima. Za isti kalorijski/proteinski cilj biraj namirnice niske ' +
      'energetske gustoće i visokog udjela vlakana/vode (puno povrća, salate, juhe/variva, ' +
      'cjelovite žitarice, mahunarke, krumpir, veće porcije nemasnog mesa/ribe/jogurta) umjesto ' +
      'kalorijski gustih namirnica u malim porcijama (orašasti plodovi, ulja, sirevi, čokolada) ' +
      '— cilj je da obrok izgleda i osjeća se obilno na tanjuru uz iste brojke.'
    );
  }
  if (level === 'malo') {
    return (
      '- preferirani volumen hrane: MALO — korisnik preferira kompaktnije, gušće obroke bez ' +
      'puno volumena (ne mora cijeli tanjur biti pun povrća/salate da bude zadovoljan), može ' +
      'slobodnije koristiti energetski gušće namirnice unutar istog kalorijskog/proteinskog cilja.'
    );
  }
  return '- preferirani volumen hrane: SREDNJE — uobičajena ravnoteža, bez posebnog naglaska na volumen.';
}

/**
 * Energetska gustoća (kcal/g) kao provjeriva, kodna granica za "preferirani volumen hrane" —
 * ne oslanja se samo na to da AI dobro protumači uputu u promptu. Kategorije po Rolls i sur.
 * ("volumetrics"): vrlo niska <0.6, niska 0.6-1.5, srednja 1.5-4.0, visoka >4.0 kcal/g. "puno"
 * traži prosjek obroka u niskoj kategoriji, "srednje" samo isključuje ekstremno guste obroke,
 * "malo" nema ograničenje (kompaktniji obrok je upravo ono što je zatraženo).
 */
export const FOOD_VOLUME_MAX_DENSITY: Record<FoodVolumeLevel, number | null> = {
  malo: null,
  srednje: 3.0,
  puno: 1.8,
};

export function mealEnergyDensity(meal: Pick<PlannedMeal, 'calories' | 'total_weight_g'>): number {
  return meal.total_weight_g > 0 ? meal.calories / meal.total_weight_g : Infinity;
}

export function isVolumeCompliant(
  meal: Pick<PlannedMeal, 'calories' | 'total_weight_g'>,
  foodVolume: FoodVolumeLevel
): boolean {
  const max = FOOD_VOLUME_MAX_DENSITY[foodVolume];
  return max === null || mealEnergyDensity(meal) <= max;
}

/** Procjena cijene NIJE kozmetika — korisnik je eksplicitno rekao da cilj nije samo ukusniji nego
 * i povoljniji obrok (tjedni budžet za namirnice). Favorizira jeftine osnovne namirnice bez da
 * žrtvuje okus (začini/marinade su jeftini, premium meso/riba nisu), u skladu s TASTE_INSTRUCTION. */
function budgetInstruction(weeklyBudgetEur: number | null, overageNote: string): string {
  if (weeklyBudgetEur == null) return '';
  return (
    `\n- TJEDNI BUDŽET ZA NAMIRNICE: ${weeklyBudgetEur.toFixed(2)} € — favoriziraj povoljne ` +
    'osnovne namirnice (riža, tjestenina, zobene pahuljice, grah/leća/slanutak, jaja, piletinska ' +
    'bedra umjesto prsa/fileta, smrznuto/sezonsko povrće, veća ekonomična pakiranja) i izbjegavaj ' +
    'skupe premium namirnice (file odreska, losos, škampi, egzotično voće/orašasti plodovi u ' +
    'velikim količinama) osim povremeno. Ukus i dalje mora biti odličan (vidi uputu o okusu ispod) ' +
    '— začini/marinade su jeftini i ne utječu na budžet, jeftinija osnovna namirnica uz dobar ' +
    'začin je i dalje ukusan obrok. Cijenu procjenjuješ samo na razini zbirne liste za kupovinu ' +
    '(shopping_list), jedanput po stvarnoj ukupnoj količini za cijeli tjedan, nikako po obroku — ' +
    'isti sastojak (npr. riža, ulje) koristi se u više obroka, pa cijena po obroku duplo/višestruko ' +
    'broji istu kupljenu namirnicu i umjetno napuhuje trošak. Po hrvatskim cijenama u Konzumu/' +
    'Lidlu/Kauflandu/Sparu.' +
    overageNote
  );
}

/** Namirnice koje korisnik već ima na zalihi (ručno upisano, npr. kupnja na veliko u Metrou/
 * Staniću) — AI ih treba prioritetno iskoristiti umjesto da predlaže kupovinu nove iste/slične
 * namirnice. Namjerno samo naziv+količina (ne i cijena/datum) jer je to sve što je bitno za
 * odabir sastojaka. */
function pantryContext(pantryItems: Pick<PantryItem, 'name' | 'qty'>[]): string {
  if (pantryItems.length === 0) return '';
  const lines = pantryItems.map((p) => `${p.name} (${p.qty})`).join(', ');
  return (
    `\n- NA ZALIHI (korisnik je ovo već kupio, npr. na veliko u Metrou/Staniću) — iskoristi ovo ` +
    'PRIJE nego predložiš kupovinu nove iste/slične namirnice; ako je na zalihi dovoljno, ne mora ' +
    `ići u shopping_list: ${lines}.`
  );
}

/** Eksplicitni zahtjev za meal-prep — korisnik ponekad želi namjerno skuhati isti obrok u većoj
 * količini i ponoviti ga više dana zaredom (umjesto da se to dogodi slučajno/implicitno). Ovo je
 * jedino mjesto gdje je namjerno ponavljanje istog obroka traženo, pa se ne sukobljava s uputom o
 * raznolikosti ispod. */
function mealPrepInstruction(mealPrepDays: number): string {
  if (mealPrepDays <= 1) return '';
  return (
    `\n- MEAL-PREP: korisnik želi barem jedan glavni obrok (ručak ili večera) skuhati u većoj ` +
    `količini i ponoviti GA POTPUNO ISTOG kroz ${mealPrepDays} uzastopna dana zaredom (uzastopni ` +
    'day_offset) umjesto da svaki dan kuha nešto drugo — ovo namjerno ponavljanje NE krši uputu o ' +
    'raznolikosti ispod, to je tražena iznimka.'
  );
}

/** Lista nedavno korištenih naziva obroka (zadnjih par tjedana) — daje AI-u "pamćenje" prošlosti
 * da se obroci ne ponavljaju tjedan za tjednom (svaki tjedan bi inače bio generiran potpuno
 * neovisno). Namjerno nije stroga zabrana (korisnik možda baš voli taj obrok), nego uputa da
 * prioritizira nešto drugo. */
function recentMealsInstruction(recentMealNames: string[]): string {
  if (recentMealNames.length === 0) return '';
  return (
    `\n- IZBJEGAVAJ PONAVLJANJE: ovi obroci su već korišteni u zadnjih nekoliko tjedana — ` +
    `osim namjernog meal-prepa (ako je zatražen ispod), ne predlaži iste ili gotovo identične ` +
    `obroke ponovno, nego smisli nove kombinacije/recepte: ${recentMealNames.join(', ')}.`
  );
}

function buildProfileContext(
  profile: Profile,
  dislikes: string,
  prepDaysPerWeek: number,
  kitchenEquipment: string[],
  effectiveCalorieTarget: number,
  isDietBreakWeek: boolean,
  trainingContextLine: string,
  foodVolume: FoodVolumeLevel,
  selectedAllergenIds: string[],
  weeklyBudgetEur: number | null,
  budgetOverageNote: string = '',
  pantryItems: Pick<PantryItem, 'name' | 'qty'>[] = [],
  mealPrepDays: number = 0,
  recentMealNames: string[] = []
): string {
  const equipmentLine =
    kitchenEquipment.length > 0
      ? kitchenEquipment.join(', ')
      : 'nije navedeno, pretpostavi samo osnovni štednjak (bez pećnice, air fryera i sl.)';
  const dietBreakLine = isDietBreakWeek
    ? '\n- NAPOMENA: ovo je "diet break" tjedan — korisnik je privremeno na kalorijskom održavanju umjesto na deficitu, cilj kalorija ispod je taj (viši) broj, ne uobičajeni deficit'
    : '';
  const allergenLabels = ALLERGENS.filter((a) => selectedAllergenIds.includes(a.id)).map((a) => a.label);
  const allergensLine =
    allergenLabels.length > 0
      ? `\n- ALERGIJE — ŽIVOTNO VAŽNO, 0 TOLERANCIJE, uključujući izvedenice/prerađevine koje ih sadrže: ${allergenLabels.join(', ')}. Ovo se provjerava u kodu nakon generiranja; obrok koji sadrži i trag ovoga bit će odbijen.`
      : '';
  return `
Profil korisnika:
- cilj: ${profile.goal === 'mrsavljenje' ? 'mršavljenje' : profile.goal === 'misicna_masa' ? 'rast mišićne mase' : 'rekompozicija (mršavljenje + mišići)'}
- dnevni cilj kalorija: ${effectiveCalorieTarget} kcal${dietBreakLine}
- dnevni cilj proteina: ${profile.protein_target_g} g
- minimalni dnevni cilj masti: ${profile.fat_target_g} g (POD, ne strop — nikad ne idi ispod toga radi hormonalnog zdravlja; ostatak kalorija nakon proteina i ove masti idu u ugljikohidrate)${allergensLine}
- stvari koje ne voli (preferencija, ne nužno alergija — poštuj, ali manje strogo nego alergije iznad): ${dislikes || 'nema navedenih'}
- koliko dana tjedno ima vremena za kuhanje/pripremu hrane: ${prepDaysPerWeek} od 7 (ostale dane će jesti pripremljene obroke iz meal-prepa ili vrlo brze obroke)
- oprema za kuhanje koju ima kod kuće: ${equipmentLine} — koristi ISKLJUČIVO recepte izvedive s tom opremom (npr. ako nema pećnicu, ne predlaži pečenje u pećnici; ako nema air fryer, ne predlaži air fryer recepte)
- mjerne jedinice: metrički sustav (g, ml, kom), dućani su hrvatski (Konzum, Lidl, Kaufland, Spar)
${trainingContextLine}
${foodVolumeInstruction(foodVolume)}${budgetInstruction(weeklyBudgetEur, budgetOverageNote)}
- RAZNOLIKOST: osim namjernog meal-prepa (ako je zatražen ispod), ne ponavljaj isti obrok ili istu jeftinu/zamrzivu namirnicu kao glavni sastojak svaki drugi dan samo radi uštede — kroz tjedan koristi barem 3-4 različita izvora proteina i različite obroke, čak i unutar jeftinih opcija (npr. piletina, tuna, jaja, grah, leća, puretina naizmjenično, ne stalno ista jedna-dvije).${recentMealsInstruction(recentMealNames)}${pantryContext(pantryItems)}${mealPrepInstruction(mealPrepDays)}
${TASTE_INSTRUCTION}
`;
}

/** Zbroj procijenjenih cijena iz zbirne liste za kupovinu (shopping_list) — namjerno NE zbraja
 * cijenu po obroku, jer bi isti sastojak korišten u više obroka (riža, ulje, začini...) bio
 * naplaćen više puta i umjetno napuhao tjedni trošak. Lista za kupovinu već spaja količine istog
 * sastojka kroz cijeli tjedan, pa je to jedino mjesto gdje je zbroj cijena stvaran. Izvedeno iz
 * podataka (kao isVolumeCompliant), ne pohranjeno zasebno. */
export function weeklyPlanCost(data: Pick<MealPlanData, 'shopping_list'>): number {
  return data.shopping_list.reduce(
    (sum, group) => sum + group.items.reduce((groupSum, item) => groupSum + (item.estimated_price_eur ?? 0), 0),
    0
  );
}

/** Spaja provjeru volumena i alergena u jedan razlog za ponovni pokušaj — null znači da je obrok
 * potpuno u redu. Alergeni se provjeravaju BEZ obzira na foodVolume (sigurnosno kritično, ne
 * uvjetovano preferencijom), volumen samo ako razina to traži (vidi FOOD_VOLUME_MAX_DENSITY). */
function complianceIssue(
  meal: PlannedMeal,
  foodVolume: FoodVolumeLevel,
  selectedAllergenIds: string[]
): string | null {
  const parts: string[] = [];
  if (!isVolumeCompliant(meal, foodVolume)) {
    const density = mealEnergyDensity(meal).toFixed(1);
    parts.push(
      `prekalorijski gust za traženi volumen hrane (${density} kcal/g na ${meal.total_weight_g}g ` +
        `za ${meal.calories}kcal) — treba OSJETNO veći i razrjeđeniji obrok (puno povrća/salate/juhe, vlakana, vode)`
    );
  }
  const allergens = mealAllergenViolations(meal, selectedAllergenIds);
  if (allergens.length > 0) {
    parts.push(
      `SIGURNOSNI PROBLEM — sadrži zabranjeni alergen (${allergens.join(', ')}) unatoč izričitoj ` +
        'uputi da se nikad ne koristi — OBAVEZNO ukloni potpuno, ne samo smanji količinu'
    );
  }
  if (parts.length === 0) return null;
  return `prethodni prijedlog ("${meal.name}") nije zadovoljio zahtjeve: ${parts.join('; ')}. Zadrži ISTI kalorijski i proteinski cilj.`;
}

/** Dio iznad kojeg se tjedni budžet smatra premašenim dovoljno da je vrijedno ponovnog pokušaja
 * (mala tolerancija jer je procjena cijene inherentno manje precizna od kalorija/mase). */
const BUDGET_RETRY_TOLERANCE = 1.1;

export async function generateWeeklyMealPlan(
  db: SQLiteDatabase,
  profile: Profile,
  dislikes: string,
  prepDaysPerWeek: number,
  kitchenEquipment: string[],
  effectiveCalorieTarget: number = profile.calorie_target,
  isDietBreakWeek = false,
  trainingDayOffsets: number[] = [],
  foodVolume: FoodVolumeLevel = 'srednje',
  selectedAllergenIds: string[] = [],
  weeklyBudgetEur: number | null = null,
  pantryItems: Pick<PantryItem, 'name' | 'qty'>[] = [],
  mealPrepDays: number = 0,
  recentMealNames: string[] = []
): Promise<MealPlanData> {
  const data = await generateWeeklyMealPlanAttempt(
    db,
    profile,
    dislikes,
    prepDaysPerWeek,
    kitchenEquipment,
    effectiveCalorieTarget,
    isDietBreakWeek,
    trainingDayOffsets,
    foodVolume,
    selectedAllergenIds,
    weeklyBudgetEur,
    '',
    pantryItems,
    mealPrepDays,
    recentMealNames
  );

  if (weeklyBudgetEur == null) return data;
  const total = weeklyPlanCost(data);
  if (total <= weeklyBudgetEur * BUDGET_RETRY_TOLERANCE) return data;

  const overageNote =
    `\n- NAPOMENA: prethodni prijedlog je procijenjen na ${total.toFixed(2)} €, što je ` +
    `${(total - weeklyBudgetEur).toFixed(2)} € iznad budžeta — ovaj put stvarno zamijeni skuplje ` +
    'namirnice/obroke jeftinijim osnovnim namirnicama dok ne staneš unutar budžeta, bez žrtvovanja okusa.';

  try {
    return await generateWeeklyMealPlanAttempt(
      db,
      profile,
      dislikes,
      prepDaysPerWeek,
      kitchenEquipment,
      effectiveCalorieTarget,
      isDietBreakWeek,
      trainingDayOffsets,
      foodVolume,
      selectedAllergenIds,
      weeklyBudgetEur,
      overageNote,
      pantryItems,
      mealPrepDays,
      recentMealNames
    );
  } catch {
    return data;
  }
}

async function generateWeeklyMealPlanAttempt(
  db: SQLiteDatabase,
  profile: Profile,
  dislikes: string,
  prepDaysPerWeek: number,
  kitchenEquipment: string[],
  effectiveCalorieTarget: number,
  isDietBreakWeek: boolean,
  trainingDayOffsets: number[],
  foodVolume: FoodVolumeLevel,
  selectedAllergenIds: string[],
  weeklyBudgetEur: number | null,
  budgetOverageNote: string,
  pantryItems: Pick<PantryItem, 'name' | 'qty'>[],
  mealPrepDays: number,
  recentMealNames: string[] = []
): Promise<MealPlanData> {
  const apiKey = await getSetting(db, 'gemini_api_key');
  if (!apiKey) throw new MissingApiKeyError();

  const trainingContextLine =
    trainingDayOffsets.length > 0
      ? `- dani treninga ovaj tjedan (day_offset, 0=ponedjeljak..6=nedjelja): ${trainingDayOffsets.join(', ')} — na te dane rasporedi nešto veći udio ugljikohidrata (posebno u obroku prije/nakon treninga) radi energije i oporavka mišića; na dane odmora malo manje ugljikohidrata uz isti ukupni kalorijski cilj (isti princip kao kod "carb cycling")`
      : '- korisnik trenutno ne trenira / nema definiran raspored treninga ovaj tjedan';

  const prompt = `Ti si osobni nutricionist. Napravi tjedni plan obroka (7 dana, day_offset 0=ponedjeljak do 6=nedjelja) za korisnika u nastavku. Svaki dan treba doručak, ručak, večeru i po želji jednu užinu, tako da dnevni zbroj kalorija i proteina bude blizu cilja (±5%), a masti barem na minimumu navedenom ispod. Za svaki obrok procijeni i ukupnu masu cijelog obroka u gramima (total_weight_g, zbroj svih sastojaka) — stvarno se provjerava u kodu, ne izmišljaj vrijednost da "izgleda dobro", procijeni realno. Dane kada korisnik nema vremena za kuhanje planiraj s jednostavnim/brzim obrocima ili ostacima od dana kad je kuhao (meal-prep). Za svaki sastojak navedi količinu i odjel dućana (voce_povrce, mesnica_riba, mljecni_jaja, pekara, suha_roba, smrznuto, ostalo). Za svaki obrok napiši i recipe — kratke, jasne upute za pripremu korak po korak na hrvatskom (nekoliko rečenica/koraka, ne roman), prilagođene opremi za kuhanje navedenoj ispod. Na kraju napravi zbirnu listu za kupovinu (shopping_list) grupiranu po odjelu, sa spojenim količinama istih sastojaka kroz cijeli tjedan — za svaku stavku navedi name (naziv sastojka), qty (ukupna spojena količina za cijeli tjedan, npr. "1.5 kg") i estimated_price_eur (procijenjena cijena ZA TU UKUPNU KOLIČINU, hrvatske cijene, Konzum/Lidl/Kaufland/Spar), jedanput po sastojku, ne po obroku. Sve nazive obroka i sastojaka piši na hrvatskom. Nikad ne koristi namirnice navedene kao alergije (0 tolerancije) niti one koje korisnik ne voli.
${buildProfileContext(profile, dislikes, prepDaysPerWeek, kitchenEquipment, effectiveCalorieTarget, isDietBreakWeek, trainingContextLine, foodVolume, selectedAllergenIds, weeklyBudgetEur, budgetOverageNote, pantryItems, mealPrepDays, recentMealNames)}
Odgovori isključivo JSON objektom prema shemi.`;

  const data = (await callGemini(apiKey, prompt, planSchema)) as MealPlanData;

  const retries: Promise<void>[] = [];
  for (const day of data.days) {
    const isTrainingDay = trainingDayOffsets.includes(day.day_offset);
    day.meals.forEach((meal, i) => {
      const issue = complianceIssue(meal, foodVolume, selectedAllergenIds);
      if (!issue) return;
      retries.push(
        retryMealForCompliance(
          db,
          profile,
          dislikes,
          kitchenEquipment,
          effectiveCalorieTarget,
          isDietBreakWeek,
          isTrainingDay,
          foodVolume,
          selectedAllergenIds,
          weeklyBudgetEur,
          pantryItems,
          meal,
          issue,
          recentMealNames
        ).then((replacement) => {
          day.meals[i] = replacement;
        })
      );
    });
  }
  await Promise.all(retries);

  return data;
}

/** Jedan automatski pokušaj ponovnog generiranja ako obrok ne zadovoljava traženi volumen hrane
 * ili sadrži zabranjeni alergen (vidi complianceIssue) — kodna provjera, ne samo oslanjanje na AI
 * da dobro protumači uputu u promptu. Ako ni ponovni pokušaj ne uspije (npr. mrežna greška),
 * zadržava izvorni obrok umjesto da sruši cijelo generiranje plana. */
async function retryMealForCompliance(
  db: SQLiteDatabase,
  profile: Profile,
  dislikes: string,
  kitchenEquipment: string[],
  effectiveCalorieTarget: number,
  isDietBreakWeek: boolean,
  isTrainingDay: boolean,
  foodVolume: FoodVolumeLevel,
  selectedAllergenIds: string[],
  weeklyBudgetEur: number | null,
  pantryItems: Pick<PantryItem, 'name' | 'qty'>[],
  meal: PlannedMeal,
  reason: string,
  recentMealNames: string[] = []
): Promise<PlannedMeal> {
  try {
    return await regenerateMeal(
      db,
      profile,
      dislikes,
      meal.type,
      reason,
      kitchenEquipment,
      effectiveCalorieTarget,
      isDietBreakWeek,
      isTrainingDay,
      foodVolume,
      selectedAllergenIds,
      weeklyBudgetEur,
      pantryItems,
      recentMealNames
    );
  } catch {
    return meal;
  }
}

export async function regenerateMeal(
  db: SQLiteDatabase,
  profile: Profile,
  dislikes: string,
  mealType: MealType,
  reason: string,
  kitchenEquipment: string[],
  effectiveCalorieTarget: number = profile.calorie_target,
  isDietBreakWeek = false,
  isTrainingDay = false,
  foodVolume: FoodVolumeLevel = 'srednje',
  selectedAllergenIds: string[] = [],
  weeklyBudgetEur: number | null = null,
  pantryItems: Pick<PantryItem, 'name' | 'qty'>[] = [],
  recentMealNames: string[] = []
): Promise<PlannedMeal> {
  const apiKey = await getSetting(db, 'gemini_api_key');
  if (!apiKey) throw new MissingApiKeyError();

  const trainingContextLine = isTrainingDay
    ? '- ovo je dan treninga — slobodno stavi nešto veći udio ugljikohidrata u ovaj obrok radi energije/oporavka'
    : '- ovo je dan odmora bez treninga';

  const prompt = `Ti si osobni nutricionist. Predloži JEDAN zamjenski obrok tipa "${mealType}" za korisnika u nastavku. Razlog zamjene: ${reason || 'korisnik želi drugu opciju'}. Obrok treba imati otprilike ${Math.round(effectiveCalorieTarget / 4)} kcal i ${Math.round(profile.protein_target_g / 4)} g proteina (po jednom obroku, podnošljivo odstupanje ±20%). Procijeni i ukupnu masu obroka u gramima (total_weight_g, zbroj svih sastojaka) — stvarno se provjerava u kodu. Navedi sastojke s količinama i odjelom dućana, i recipe — kratke upute za pripremu korak po korak. Naziv, sastojci i recept na hrvatskom. Nikad ne koristi namirnice navedene kao alergije (0 tolerancije) niti one koje korisnik ne voli.
${buildProfileContext(profile, dislikes, 7, kitchenEquipment, effectiveCalorieTarget, isDietBreakWeek, trainingContextLine, foodVolume, selectedAllergenIds, weeklyBudgetEur, '', pantryItems, 0, recentMealNames)}
Odgovori isključivo JSON objektom prema shemi.`;

  const mealSchema = dayPlanSchema.properties.meals.items;
  return (await callGemini(apiKey, prompt, mealSchema)) as PlannedMeal;
}

/** Kao regenerateMeal, ali nakon odgovora provjerava energetsku gustoću i po potrebi napravi
 * JOŠ JEDAN automatski pokušaj ako obrok ne zadovoljava traženi volumen hrane (vidi
 * retryMealForVolume) — koristi ga korisnički "Zamijeni" gumb, da ista provjera vrijedi i tu,
 * ne samo kod generiranja cijelog tjednog plana. */
export async function regenerateMealChecked(
  db: SQLiteDatabase,
  profile: Profile,
  dislikes: string,
  mealType: MealType,
  reason: string,
  kitchenEquipment: string[],
  effectiveCalorieTarget: number = profile.calorie_target,
  isDietBreakWeek = false,
  isTrainingDay = false,
  foodVolume: FoodVolumeLevel = 'srednje',
  selectedAllergenIds: string[] = [],
  weeklyBudgetEur: number | null = null,
  pantryItems: Pick<PantryItem, 'name' | 'qty'>[] = [],
  recentMealNames: string[] = []
): Promise<PlannedMeal> {
  const meal = await regenerateMeal(
    db,
    profile,
    dislikes,
    mealType,
    reason,
    kitchenEquipment,
    effectiveCalorieTarget,
    isDietBreakWeek,
    isTrainingDay,
    foodVolume,
    selectedAllergenIds,
    weeklyBudgetEur,
    pantryItems,
    recentMealNames
  );
  const issue = complianceIssue(meal, foodVolume, selectedAllergenIds);
  if (!issue) return meal;
  return retryMealForCompliance(
    db,
    profile,
    dislikes,
    kitchenEquipment,
    effectiveCalorieTarget,
    isDietBreakWeek,
    isTrainingDay,
    foodVolume,
    selectedAllergenIds,
    weeklyBudgetEur,
    pantryItems,
    meal,
    issue,
    recentMealNames
  );
}
