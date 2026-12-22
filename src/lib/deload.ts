/**
 * Ako je 3+ vježbi istovremeno u zastoju unutar istog tjedna, to je znak nakupljenog umora na
 * razini cijelog tijela, ne samo pojedinačne vježbe — predlaže se cijeli deload tjedan (pola
 * volumena, lakše opterećenje) umjesto zamjene svake vježbe pojedinačno. Broj uzastopnih
 * treninga bez napretka (3) koji definira "zastoj" dolazi iz postojeće detekcije u
 * progression.ts; prag broja vježbi (3) je praktični odabir, ne strogo dokazan broj.
 */
export const PLATEAU_COUNT_THRESHOLD = 3;

export function applyDeloadToSets(targetSets: number): number {
  return Math.max(1, Math.ceil(targetSets / 2));
}

export function applyDeloadToWeight(weightKg: number): number {
  return Math.round(weightKg * 0.9 * 10) / 10;
}
