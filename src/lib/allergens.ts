import { ALLERGENS, type Allergen, type PlannedMeal } from '@/lib/types';

/** Normalizira hrvatski tekst (mala slova, bez dijakritika) radi usporedbe stringova neovisno o
 * tome je li AI napisao "piletina s mliječnim umakom" ili "mlijecni" bez kvačica. */
export function normalizeHr(s: string): string {
  return s
    .toLowerCase()
    .replace(/đ/g, 'd')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

/** Alergeni iz odabranih ID-ova čiji sinonim/izvedenica se pojavljuje u nazivu sastojka. */
export function findMatchedAllergens(ingredientName: string, selectedIds: string[]): Allergen[] {
  if (selectedIds.length === 0) return [];
  const normalizedName = normalizeHr(ingredientName);
  return ALLERGENS.filter(
    (a) =>
      selectedIds.includes(a.id) && a.keywords.some((k) => normalizedName.includes(normalizeHr(k)))
  );
}

/** Nazivi (labele) svih alergena pogođenih bilo kojim sastojkom obroka, bez duplikata. */
export function mealAllergenViolations(
  meal: Pick<PlannedMeal, 'ingredients'>,
  selectedIds: string[]
): string[] {
  if (selectedIds.length === 0) return [];
  const found = new Set<string>();
  for (const ing of meal.ingredients) {
    for (const a of findMatchedAllergens(ing.name, selectedIds)) found.add(a.label);
  }
  return [...found];
}
