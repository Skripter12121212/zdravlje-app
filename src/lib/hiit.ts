/**
 * Norveška 4x4 metoda (Hoff/Helgerud i sur.) — 4 intervala visokog intenziteta (~85-95% max
 * pulsa) od 4 min, s 3 min aktivnog odmora između — dosljedno pokazana kao učinkovitija za
 * VO2max od kraćih Tabata-stil intervala. HIIT NE daje brži gubitak masti od kontinuiranog
 * kardija pri izjednačenom utrošku energije (meta-analize) — prednost je kondicija i ušteda
 * vremena, ne brže mršavljenje.
 */
export const HIIT_ROUNDS = 4;
export const HIIT_WORK_SECONDS = 240;
export const HIIT_REST_SECONDS = 180;

export function hiitTotalMinutes(): number {
  return Math.round((HIIT_ROUNDS * HIIT_WORK_SECONDS + (HIIT_ROUNDS - 1) * HIIT_REST_SECONDS) / 60);
}
