/**
 * Doza kreatin monohidrata ovisi o tjelesnoj težini: ISSN (2017) preporučuje
 * 3-5 g/dan za održavanje zasićenosti mišića kod prosječne osobe (~70 kg), dok
 * veće i intenzivnije trenirane osobe mogu trebati i 5-10 g/dan. Koristimo 70 kg
 * kao referentnu točku od 5 g i skaliramo linearno, uz granice 3-10 g/dan.
 */
export function recommendedCreatineDoseG(weightKg: number): number {
  const raw = (weightKg / 70) * 5;
  const clamped = Math.min(10, Math.max(3, raw));
  return Math.round(clamped * 2) / 2;
}
