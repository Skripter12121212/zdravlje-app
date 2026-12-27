import type { ImageSourcePropType } from 'react-native';
import { MEAL_PHOTOS } from '@/assets/mealPhotos';
import { EXERCISE_PHOTOS } from '@/assets/exercisePhotos';

/**
 * Korisnikova fotografija (uri) uvijek ima prednost; inače ugrađena fotografija za tu kategoriju
 * obroka/vježbe, ako postoji; inače undefined (poziva se gradijent+ikona kao fallback).
 */
export function resolveCategoryPhotoSource({
  uri,
  categoryId,
  kind,
}: {
  uri?: string;
  categoryId?: string;
  kind?: 'obrok' | 'vjezba';
}): ImageSourcePropType | undefined {
  if (uri) return { uri };
  if (categoryId && kind === 'obrok') return MEAL_PHOTOS[categoryId];
  if (categoryId && kind === 'vjezba') return EXERCISE_PHOTOS[categoryId];
  return undefined;
}
