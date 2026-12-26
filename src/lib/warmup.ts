/**
 * Zagrijavajuće serije prije prve radne serije — dokaz za sprječavanje ozljeda je slab, ali za
 * performanse na prvoj radnoj seriji je solidan (postupno povećanje opterećenja do radne težine).
 * Namjerno kratko: 2 serije, ne 4-5 — ne trošimo nepotrebno energiju/vrijeme za nešto gdje dokaz
 * nije presudan.
 */
export interface WarmupSet {
  weight_kg: number;
  reps: number;
}

function roundToIncrement(weight: number, incrementKg: number): number {
  const step = incrementKg > 0 ? incrementKg : 1;
  return Math.round(weight / step) * step;
}

export function getWarmupSets(targetWeightKg: number, incrementKg: number): WarmupSet[] {
  if (targetWeightKg <= 0) return [];
  return [
    { weight_kg: roundToIncrement(targetWeightKg * 0.5, incrementKg), reps: 10 },
    { weight_kg: roundToIncrement(targetWeightKg * 0.75, incrementKg), reps: 5 },
  ];
}
