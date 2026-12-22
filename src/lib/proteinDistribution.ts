/**
 * Ravnomjerna raspodjela proteina kroz dan ima malu ali stvarnu podršku za veću dnevnu sintezu
 * mišićnih proteina u odnosu na neravnomjeran unos (mala studija, n=8), iako je dokaz ograničen.
 * "Anabolički prozor" nakon treninga NIJE dobro podržan kao strog koncept (Schoenfeld 2016
 * meta-analiza — malen efekt) — ukupni dnevni protein je glavni faktor, raspodjela je sekundarna.
 */
export function proteinTargetPerMeal(dailyProteinTargetG: number, numMeals: number): number {
  return Math.round(dailyProteinTargetG / numMeals);
}
