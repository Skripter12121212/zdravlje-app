import { getSetting } from '@/db/queries';
import type { SQLiteDatabase } from 'expo-sqlite';
import { HOME_EQUIPMENT, type ExerciseEquipment } from '@/lib/types';
import { GEMINI_API_URL, GEMINI_TIMEOUT_MS } from '@/lib/aiConfig';

export class MissingApiKeyError extends Error {
  constructor() {
    super('Nema spremljenog AI API ključa. Dodaj ga u Profil → AI postavke.');
  }
}

export interface MealEstimate {
  name: string;
  calories: number;
  protein_g: number;
  fat_g: number;
}

export interface CreatineRecommendation {
  name: string;
  dose_g: number;
  timing_note: string;
}

async function callGemini(apiKey: string, parts: object[], schema: object): Promise<any> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GEMINI_TIMEOUT_MS);

  let response: Response;
  try {
    response = await fetch(`${GEMINI_API_URL}?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ parts }],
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

async function callGeminiVision(apiKey: string, prompt: string, base64Image: string, schema: object): Promise<any> {
  return callGemini(
    apiKey,
    [{ text: prompt }, { inline_data: { mime_type: 'image/jpeg', data: base64Image } }],
    schema
  );
}

/** Baza64 kodirana JPEG slika (bez "data:image/jpeg;base64," prefiksa). */
export async function estimateMealFromPhoto(
  db: SQLiteDatabase,
  base64Image: string
): Promise<MealEstimate> {
  const apiKey = await getSetting(db, 'gemini_api_key');
  if (!apiKey) throw new MissingApiKeyError();

  const prompt =
    'Ovo je fotografija obroka. Procijeni ukupne kalorije (kcal), proteine (grami) i masti ' +
    '(grami) za cijeli obrok na slici te kratak naziv obroka na hrvatskom. Budi realan ' +
    'procjenitelj porcije koju vidiš, ne precjenjuj ni podcjenjuj. Odgovori isključivo JSON objektom.';

  const parsed = await callGeminiVision(apiKey, prompt, base64Image, {
    type: 'OBJECT',
    properties: {
      name: { type: 'STRING' },
      calories: { type: 'INTEGER' },
      protein_g: { type: 'NUMBER' },
      fat_g: { type: 'NUMBER' },
    },
    required: ['name', 'calories', 'protein_g', 'fat_g'],
  });

  const calories = Number(parsed.calories);
  const protein_g = Number(parsed.protein_g);
  const fat_g = Number(parsed.fat_g);
  if (!Number.isFinite(calories) || !Number.isFinite(protein_g) || !Number.isFinite(fat_g)) {
    throw new Error('AI odgovor nije sadržavao valjane brojeve.');
  }

  return {
    name: String(parsed.name ?? 'Obrok sa slike'),
    calories: Math.round(calories),
    protein_g: Math.round(protein_g * 10) / 10,
    fat_g: Math.round(fat_g * 10) / 10,
  };
}

export interface MealIngredient {
  name: string;
  qty: string;
}

/** Procjena iz popisa sastojaka i količina (bez slike) — precizniji od procjene sa slike. */
export async function estimateMealFromIngredients(
  db: SQLiteDatabase,
  mealName: string,
  ingredients: MealIngredient[]
): Promise<MealEstimate> {
  const apiKey = await getSetting(db, 'gemini_api_key');
  if (!apiKey) throw new MissingApiKeyError();

  const ingredientsList = ingredients
    .filter((i) => i.name.trim())
    .map((i) => `- ${i.name.trim()}: ${i.qty.trim() || 'nepoznata količina'}`)
    .join('\n');

  const prompt =
    `Izračunaj ukupne kalorije (kcal), proteine (grami) i masti (grami) za obrok ` +
    `"${mealName || 'obrok'}" na temelju sljedećih sastojaka i njihovih količina (koristi ` +
    `standardne nutritivne vrijednosti po 100g za svaki sastojak):\n${ingredientsList}\n\n` +
    'Odgovori isključivo JSON objektom.';

  const parsed = await callGemini(apiKey, [{ text: prompt }], {
    type: 'OBJECT',
    properties: {
      name: { type: 'STRING' },
      calories: { type: 'INTEGER' },
      protein_g: { type: 'NUMBER' },
      fat_g: { type: 'NUMBER' },
    },
    required: ['name', 'calories', 'protein_g', 'fat_g'],
  });

  const calories = Number(parsed.calories);
  const protein_g = Number(parsed.protein_g);
  const fat_g = Number(parsed.fat_g);
  if (!Number.isFinite(calories) || !Number.isFinite(protein_g) || !Number.isFinite(fat_g)) {
    throw new Error('AI odgovor nije sadržavao valjane brojeve.');
  }

  return {
    name: String(parsed.name ?? mealName ?? 'Obrok'),
    calories: Math.round(calories),
    protein_g: Math.round(protein_g * 10) / 10,
    fat_g: Math.round(fat_g * 10) / 10,
  };
}

/** Baza64 kodirana JPEG slika etikete proizvoda s kreatinom. */
export async function analyzeCreatineProduct(
  db: SQLiteDatabase,
  base64Image: string
): Promise<CreatineRecommendation> {
  const apiKey = await getSetting(db, 'gemini_api_key');
  if (!apiKey) throw new MissingApiKeyError();

  const prompt =
    'Ovo je fotografija proizvoda s kreatinom (npr. kreatin monohidrat). Pročitaj naziv ' +
    'proizvoda s etikete i predloži optimalnu dnevnu dozu u gramima (standardno je 3-5g ' +
    'kreatin monohidrata dnevno, prilagodi ako etiketa preporučuje drugačije) te kratku ' +
    'preporuku kada ga uzeti (timing_note), na hrvatskom (npr. "Uzmi nakon treninga uz ' +
    'obrok s ugljikohidratima, svaki dan uključujući dane odmora"). Odgovori isključivo ' +
    'JSON objektom.';

  const parsed = await callGeminiVision(apiKey, prompt, base64Image, {
    type: 'OBJECT',
    properties: {
      name: { type: 'STRING' },
      dose_g: { type: 'NUMBER' },
      timing_note: { type: 'STRING' },
    },
    required: ['name', 'dose_g', 'timing_note'],
  });

  const dose_g = Number(parsed.dose_g);
  if (!Number.isFinite(dose_g)) {
    throw new Error('AI odgovor nije sadržavao valjanu dozu.');
  }

  return {
    name: String(parsed.name ?? 'Kreatin'),
    dose_g: Math.round(dose_g * 10) / 10,
    timing_note: String(parsed.timing_note ?? ''),
  };
}

/**
 * Uspoređuje dvije fotografije napretka (prva i zadnja) i opisno (BEZ brojki — fotografija nije
 * pouzdan izvor za % masti ili mjere, vidi calc.ts) komentira vidljivu promjenu. Čisto tekstualno,
 * da korisnik dobije dodatni, ljudski kontekst uz stvarno izmjerene podatke, ne umjesto njih.
 */
export async function describeProgressPhotos(
  db: SQLiteDatabase,
  base64Before: string,
  base64After: string
): Promise<string> {
  const apiKey = await getSetting(db, 'gemini_api_key');
  if (!apiKey) throw new MissingApiKeyError();

  const prompt =
    'Ovo su dvije fotografije iste osobe radi praćenja fitness napretka — prva je starija, druga ' +
    'novija. Napiši KRATAK (2-3 rečenice), iskren, opisni komentar na hrvatskom o vidljivoj razlici ' +
    '(npr. definicija, struk, držanje, mišićni tonus). NE IZMIŠLJAJ brojke, postotke tjelesne masti ' +
    'ni mjere u cm — to nije pouzdano procijeniti sa slike. Ako nema jasne vidljive razlike, iskreno ' +
    'to i reci (npr. "Teško je vidjeti jasnu razliku na slikama, ali to ne znači da napretka nema — ' +
    'drži se mjerenja i kilaže."), nemoj izmišljati napredak koji ne vidiš. Odgovori isključivo ' +
    'JSON stringom (samo tekst komentara, bez navodnika oko cijelog odgovora).';

  const parsed = await callGemini(
    apiKey,
    [
      { text: prompt },
      { inline_data: { mime_type: 'image/jpeg', data: base64Before } },
      { inline_data: { mime_type: 'image/jpeg', data: base64After } },
    ],
    { type: 'STRING' }
  );

  if (typeof parsed !== 'string' || !parsed.trim()) {
    throw new Error('AI odgovor nije sadržavao tekst.');
  }
  return parsed.trim();
}

/** Prepoznaje opremu za vježbanje iz slobodnog opisa (npr. "imam bučice do 20kg i traku za otpor"). */
export async function recognizeHomeEquipment(
  db: SQLiteDatabase,
  description: string
): Promise<ExerciseEquipment[]> {
  const apiKey = await getSetting(db, 'gemini_api_key');
  if (!apiKey) throw new MissingApiKeyError();

  const prompt =
    `Korisnik je svojim riječima opisao opremu za vježbanje koju ima kod kuće: "${description}". ` +
    `Od sljedećeg popisa kategorija opreme: ${HOME_EQUIPMENT.join(', ')} - vrati samo one koje ` +
    'jasno odgovaraju opisu (tjelesna težina nije u popisu jer je uvijek dostupna). Ne pogađaj ' +
    'ono što nije spomenuto ili na što opis jasno ne upućuje.';

  const parsed = await callGemini(apiKey, [{ text: prompt }], {
    type: 'ARRAY',
    items: { type: 'STRING', enum: [...HOME_EQUIPMENT] },
  });

  if (!Array.isArray(parsed)) throw new Error('AI odgovor nije bio lista.');
  const allowed: readonly string[] = HOME_EQUIPMENT;
  return parsed.filter((item): item is ExerciseEquipment => allowed.includes(item));
}
