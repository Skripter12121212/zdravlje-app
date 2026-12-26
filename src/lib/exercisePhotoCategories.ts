import { normalizeHr } from '@/lib/allergens';

/**
 * Za razliku od obroka, vježbe dolaze iz fiksne biblioteke (Exercise.name), pa svaka vježba može
 * imati svoju točnu fotografiju — nema potrebe za keyword-matchingom kao kod AI-generiranih
 * obroka, samo slugificirani naziv kao identifikator kategorije.
 */
export function exercisePhotoCategoryId(exerciseName: string): string {
  return (
    normalizeHr(exerciseName)
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '') || 'vjezba_generic'
  );
}
