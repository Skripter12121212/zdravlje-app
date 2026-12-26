import type { SQLiteDatabase } from 'expo-sqlite';
import { getSetting } from '@/db/queries';
import { MissingApiKeyError } from '@/lib/ai';
import type { MealPlanData, MealType, PlannedMeal, Profile } from '@/lib/types';

const MODEL = 'gemini-2.5-flash';
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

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
        },
        required: ['type', 'name', 'calories', 'protein_g', 'ingredients'],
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
          items: { type: 'ARRAY', items: { type: 'STRING' } },
        },
        required: ['department', 'items'],
      },
    },
  },
  required: ['days', 'shopping_list'],
};

async function callGemini(apiKey: string, prompt: string, schema: object): Promise<any> {
  const response = await fetch(`${API_URL}?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      contents: [{ parts: [{ text: prompt }] }],
      generationConfig: { responseMimeType: 'application/json', responseSchema: schema },
    }),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`AI zahtjev nije uspio (${response.status}): ${text.slice(0, 200)}`);
  }

  const json = await response.json();
  const text: string | undefined = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('AI odgovor je prazan.');
  return JSON.parse(text);
}

function buildProfileContext(
  profile: Profile,
  dislikes: string,
  prepDaysPerWeek: number,
  kitchenEquipment: string[],
  effectiveCalorieTarget: number,
  isDietBreakWeek: boolean
): string {
  const equipmentLine =
    kitchenEquipment.length > 0
      ? kitchenEquipment.join(', ')
      : 'nije navedeno, pretpostavi samo osnovni štednjak (bez pećnice, air fryera i sl.)';
  const dietBreakLine = isDietBreakWeek
    ? '\n- NAPOMENA: ovo je "diet break" tjedan — korisnik je privremeno na kalorijskom održavanju umjesto na deficitu, cilj kalorija ispod je taj (viši) broj, ne uobičajeni deficit'
    : '';
  return `
Profil korisnika:
- cilj: ${profile.goal === 'mrsavljenje' ? 'mršavljenje' : profile.goal === 'misicna_masa' ? 'rast mišićne mase' : 'rekompozicija (mršavljenje + mišići)'}
- dnevni cilj kalorija: ${effectiveCalorieTarget} kcal${dietBreakLine}
- dnevni cilj proteina: ${profile.protein_target_g} g
- alergije/namirnice koje ne jede: ${dislikes || 'nema navedenih'}
- koliko dana tjedno ima vremena za kuhanje/pripremu hrane: ${prepDaysPerWeek} od 7 (ostale dane će jesti pripremljene obroke iz meal-prepa ili vrlo brze obroke)
- oprema za kuhanje koju ima kod kuće: ${equipmentLine} — koristi ISKLJUČIVO recepte izvedive s tom opremom (npr. ako nema pećnicu, ne predlaži pečenje u pećnici; ako nema air fryer, ne predlaži air fryer recepte)
- mjerne jedinice: metrički sustav (g, ml, kom), dućani su hrvatski (Konzum, Lidl, Kaufland, Spar)
`;
}

export async function generateWeeklyMealPlan(
  db: SQLiteDatabase,
  profile: Profile,
  dislikes: string,
  prepDaysPerWeek: number,
  kitchenEquipment: string[],
  effectiveCalorieTarget: number = profile.calorie_target,
  isDietBreakWeek = false
): Promise<MealPlanData> {
  const apiKey = await getSetting(db, 'gemini_api_key');
  if (!apiKey) throw new MissingApiKeyError();

  const prompt = `Ti si osobni nutricionist. Napravi tjedni plan obroka (7 dana, day_offset 0=ponedjeljak do 6=nedjelja) za korisnika u nastavku. Svaki dan treba doručak, ručak, večeru i po želji jednu užinu, tako da dnevni zbroj kalorija i proteina bude blizu cilja (±5%). Dane kada korisnik nema vremena za kuhanje planiraj s jednostavnim/brzim obrocima ili ostacima od dana kad je kuhao (meal-prep). Za svaki sastojak navedi količinu i odjel dućana (voce_povrce, mesnica_riba, mljecni_jaja, pekara, suha_roba, smrznuto, ostalo). Na kraju napravi zbirnu listu za kupovinu (shopping_list) grupiranu po odjelu, sa spojenim količinama istih sastojaka kroz cijeli tjedan. Sve nazive obroka i sastojaka piši na hrvatskom. Nikad ne koristi namirnice iz popisa alergija/nesviđanja.
${buildProfileContext(profile, dislikes, prepDaysPerWeek, kitchenEquipment, effectiveCalorieTarget, isDietBreakWeek)}
Odgovori isključivo JSON objektom prema shemi.`;

  return (await callGemini(apiKey, prompt, planSchema)) as MealPlanData;
}

export async function regenerateMeal(
  db: SQLiteDatabase,
  profile: Profile,
  dislikes: string,
  mealType: MealType,
  reason: string,
  kitchenEquipment: string[],
  effectiveCalorieTarget: number = profile.calorie_target,
  isDietBreakWeek = false
): Promise<PlannedMeal> {
  const apiKey = await getSetting(db, 'gemini_api_key');
  if (!apiKey) throw new MissingApiKeyError();

  const prompt = `Ti si osobni nutricionist. Predloži JEDAN zamjenski obrok tipa "${mealType}" za korisnika u nastavku. Razlog zamjene: ${reason || 'korisnik želi drugu opciju'}. Obrok treba imati otprilike ${Math.round(effectiveCalorieTarget / 4)} kcal i ${Math.round(profile.protein_target_g / 4)} g proteina (po jednom obroku, podnošljivo odstupanje ±20%). Navedi sastojke s količinama i odjelom dućana. Naziv i sastojci na hrvatskom. Nikad ne koristi namirnice iz popisa alergija/nesviđanja.
${buildProfileContext(profile, dislikes, 7, kitchenEquipment, effectiveCalorieTarget, isDietBreakWeek)}
Odgovori isključivo JSON objektom prema shemi.`;

  const mealSchema = dayPlanSchema.properties.meals.items;
  return (await callGemini(apiKey, prompt, mealSchema)) as PlannedMeal;
}
