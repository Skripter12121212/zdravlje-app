import type { Exercise } from '@/lib/types';

/**
 * Preporučeni RIR (ponavljanja u rezervi) cilj za sljedeću seriju:
 * - Složene (višezglobne) vježbe: RIR 2-3 na svim serijama — kod otkaza tehnika prva popušta,
 *   a to je kod čučnja/mrtvog dizanja/potiska najveći rizik ozljede.
 * - Izolacijske (jednozglobne) vježbe: RIR 2-3, osim na ZADNJOJ planiranoj seriji gdje je
 *   sigurno ići bliže otkazu (RIR 0-1) jer je rizik ozljede puno manji.
 * Vraća `null` za vježbe koje se prate na vrijeme (plank, sprintevi i sl.) — RIR koncept tu
 * nije smislen na isti način.
 */
export function recommendedRirTarget(
  exercise: Exercise,
  nextSetNumber: number,
  targetSets: number
): string | null {
  if (exercise.tracking_type === 'time') return null;

  if (exercise.is_compound === 1) return '2-3';

  const isLastSet = nextSetNumber >= targetSets;
  return isLastSet ? '0-1 (do otkaza)' : '2-3';
}
