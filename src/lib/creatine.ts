/**
 * Opća preporuka doze kreatin monohidrata: ~0,03 g po kg tjelesne težine dnevno,
 * što za većinu odraslih iznosi 3-5 g/dan (standardna doza za održavanje, bez
 * potrebe za fazom punjenja).
 */
export function recommendedCreatineDoseG(weightKg: number): number {
  const raw = weightKg * 0.03;
  const clamped = Math.min(5, Math.max(3, raw));
  return Math.round(clamped * 2) / 2;
}
