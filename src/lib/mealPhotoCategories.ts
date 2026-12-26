import type { Ionicons } from '@expo/vector-icons';
import { normalizeHr } from '@/lib/allergens';

export interface MealPhotoCategory {
  id: string;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  /** Ključne riječi (hrvatski, bez dijakritika) — AND: sve moraju biti prisutne u tekstu obroka. */
  keywords: string[];
}

/**
 * Budući da AI svaki tjedan generira drugačije nazive obroka, ne postoji fiksna baza jela —
 * umjesto toga se svaki obrok prepoznaje po kategoriji (kombinaciji ključnih riječi u nazivu i
 * sastojcima). Jedna fotografija po kategoriji pokriva sve AI varijacije te kategorije. Redoslijed
 * je bitan: specifičnije kombinacije su prve, generični fallback po glavnoj namirnici zadnji.
 */
export const MEAL_PHOTO_CATEGORIES: MealPhotoCategory[] = [
  { id: 'pile_riza', label: 'Piletina s rižom', icon: 'restaurant', keywords: ['pilet', 'riz'] },
  { id: 'pile_tjestenina', label: 'Piletina s tjesteninom', icon: 'restaurant', keywords: ['pilet', 'tjestenin'] },
  { id: 'pile_povrce', label: 'Piletina s povrćem', icon: 'restaurant', keywords: ['pilet', 'povrc'] },
  { id: 'puretina_riza', label: 'Puretina s rižom', icon: 'restaurant', keywords: ['puretin', 'riz'] },
  { id: 'losos_povrce', label: 'Losos s povrćem', icon: 'fish', keywords: ['losos', 'povrc'] },
  { id: 'losos_riza', label: 'Losos s rižom', icon: 'fish', keywords: ['losos', 'riz'] },
  { id: 'tuna_salata', label: 'Tuna salata', icon: 'fish', keywords: ['tun', 'salat'] },
  { id: 'govedina_riza', label: 'Govedina s rižom', icon: 'restaurant', keywords: ['govedin', 'riz'] },
  { id: 'govedina_krumpir', label: 'Govedina s krumpirom', icon: 'restaurant', keywords: ['govedin', 'krumpir'] },
  { id: 'jaja_zob', label: 'Jaja i zobena kaša', icon: 'egg', keywords: ['jaj', 'zob'] },
  { id: 'zobena_kasa', label: 'Zobena kaša', icon: 'cafe', keywords: ['zob'] },
  { id: 'omlet', label: 'Omlet', icon: 'egg', keywords: ['omlet'] },
  { id: 'kajgana', label: 'Kajgana / jaja', icon: 'egg', keywords: ['jaj'] },
  { id: 'skuta_vocem', label: 'Skuta s voćem', icon: 'nutrition', keywords: ['skut', 'voc'] },
  { id: 'jogurt_granola', label: 'Jogurt s granolom', icon: 'nutrition', keywords: ['jogurt'] },
  { id: 'proteinski_shake', label: 'Proteinski shake', icon: 'water', keywords: ['shake'] },
  { id: 'proteinski_shake2', label: 'Proteinski shake', icon: 'water', keywords: ['protein', 'napitak'] },
  { id: 'rizoto', label: 'Rižoto', icon: 'restaurant', keywords: ['rizot'] },
  { id: 'tjestenina', label: 'Tjestenina', icon: 'restaurant', keywords: ['tjestenin'] },
  { id: 'salata', label: 'Salata', icon: 'leaf', keywords: ['salat'] },
  { id: 'juha', label: 'Juha / variva', icon: 'cafe', keywords: ['juh'] },
  { id: 'grah_leca', label: 'Grah / leća', icon: 'restaurant', keywords: ['grah'] },
  { id: 'grah_leca2', label: 'Grah / leća', icon: 'restaurant', keywords: ['lec'] },
  { id: 'sendvic', label: 'Sendvič / tost', icon: 'fast-food', keywords: ['sendvic'] },
  { id: 'sendvic2', label: 'Sendvič / tost', icon: 'fast-food', keywords: ['tost'] },
  { id: 'palacinke', label: 'Palačinke', icon: 'restaurant', keywords: ['palacink'] },
  { id: 'rizoto2', label: 'Riža s povrćem', icon: 'restaurant', keywords: ['riz'] },
  { id: 'pile_generic', label: 'Piletina', icon: 'restaurant', keywords: ['pilet'] },
  { id: 'puretina_generic', label: 'Puretina', icon: 'restaurant', keywords: ['puretin'] },
  { id: 'riba_generic', label: 'Riba', icon: 'fish', keywords: ['ribe'] },
  { id: 'govedina_generic', label: 'Govedina', icon: 'restaurant', keywords: ['govedin'] },
  { id: 'svinjetina_generic', label: 'Svinjetina', icon: 'restaurant', keywords: ['svinj'] },
  { id: 'orasasto_voce', label: 'Orašasti plodovi', icon: 'nutrition', keywords: ['orasi'] },
];

export const GENERIC_MEAL_PHOTO: MealPhotoCategory = {
  id: 'obrok_generic',
  label: 'Obrok',
  icon: 'restaurant',
  keywords: [],
};

/** Vraća ID kategorije fotografije na temelju naziva obroka (i opcionalno sastojaka) — prva
 * kategorija čiji su SVI ključni pojmovi prisutni u tekstu pobjeđuje; inače generički fallback. */
export function mealPhotoCategoryId(mealName: string, ingredientNames: string[] = []): string {
  const text = normalizeHr([mealName, ...ingredientNames].join(' '));
  for (const category of MEAL_PHOTO_CATEGORIES) {
    if (category.keywords.every((k) => text.includes(k))) return category.id;
  }
  return GENERIC_MEAL_PHOTO.id;
}

export function mealPhotoCategoryById(id: string): MealPhotoCategory {
  return MEAL_PHOTO_CATEGORIES.find((c) => c.id === id) ?? GENERIC_MEAL_PHOTO;
}
