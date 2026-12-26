import type { Exercise } from '@/lib/types';

/**
 * Preporučeni RIR (ponavljanja u rezervi) cilj za sljedeću seriju:
 * - Složene (višezglobne) vježbe: RIR 2-3 na svim serijama — kod otkaza tehnika prva popušta,
 *   a to je kod čučnja/mrtvog dizanja/potiska najveći rizik ozljede.
 * - Izolacijske (jednozglobne) vježbe: RIR 2-3, osim na ZADNJOJ planiranoj seriji gdje je
 *   sigurno ići bliže otkazu (RIR 0-1) jer je rizik ozljede puno manji.
 * Vraća `null` za vježbe koje se prate na vrijeme (plank, sprintevi i sl.) — RIR koncept tu
 * nije smislen na isti način.
 *
 * `lowSleepLastNight` (vidi sleep.ts) pomiče cilj za +1 RIR (dalje od otkaza) — jedna loša noć
 * mjerljivo smanjuje sintezu mišićnih proteina i oporavak, pa guranje do otkaza taj dan nosi
 * veći rizik bez dokazane dodatne koristi.
 */
export function recommendedRirTarget(
  exercise: Exercise,
  nextSetNumber: number,
  targetSets: number,
  lowSleepLastNight = false
): string | null {
  if (exercise.tracking_type === 'time') return null;

  if (exercise.is_compound === 1) return lowSleepLastNight ? '3-4' : '2-3';

  const isLastSet = nextSetNumber >= targetSets;
  if (isLastSet) return lowSleepLastNight ? '2-3' : '0-1 (do otkaza)';
  return lowSleepLastNight ? '3-4' : '2-3';
}
