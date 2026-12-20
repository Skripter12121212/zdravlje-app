import { getSetting } from '@/db/queries';
import type { SQLiteDatabase } from 'expo-sqlite';

const MODEL = 'gemini-2.5-flash';
const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

export class MissingApiKeyError extends Error {
  constructor() {
    super('Nema spremljenog AI API ključa. Dodaj ga u Profil → AI postavke.');
  }
}

export interface MealEstimate {
  name: string;
  calories: number;
  protein_g: number;
}

/** Baza64 kodirana JPEG slika (bez "data:image/jpeg;base64," prefiksa). */
export async function estimateMealFromPhoto(
  db: SQLiteDatabase,
  base64Image: string
): Promise<MealEstimate> {
  const apiKey = await getSetting(db, 'gemini_api_key');
  if (!apiKey) throw new MissingApiKeyError();

  const prompt =
    'Ovo je fotografija obroka. Procijeni ukupne kalorije (kcal) i proteine (grami) za ' +
    'cijeli obrok na slici te kratak naziv obroka na hrvatskom. Budi realan procjenitelj ' +
    'porcije koju vidiš, ne precjenjuj ni podcjenjuj. Odgovori isključivo JSON objektom.';

  const body = {
    contents: [
      {
        parts: [
          { text: prompt },
          { inline_data: { mime_type: 'image/jpeg', data: base64Image } },
        ],
      },
    ],
    generationConfig: {
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'OBJECT',
        properties: {
          name: { type: 'STRING' },
          calories: { type: 'INTEGER' },
          protein_g: { type: 'NUMBER' },
        },
        required: ['name', 'calories', 'protein_g'],
      },
    },
  };

  const response = await fetch(`${API_URL}?key=${encodeURIComponent(apiKey)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const text = await response.text().catch(() => '');
    throw new Error(`AI zahtjev nije uspio (${response.status}): ${text.slice(0, 200)}`);
  }

  const json = await response.json();
  const text: string | undefined = json?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error('AI odgovor nije sadržavao procjenu.');

  const parsed = JSON.parse(text);
  const calories = Number(parsed.calories);
  const protein_g = Number(parsed.protein_g);
  if (!Number.isFinite(calories) || !Number.isFinite(protein_g)) {
    throw new Error('AI odgovor nije sadržavao valjane brojeve.');
  }

  return {
    name: String(parsed.name ?? 'Obrok sa slike'),
    calories: Math.round(calories),
    protein_g: Math.round(protein_g * 10) / 10,
  };
}
