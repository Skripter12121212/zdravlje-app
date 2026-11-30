import type { Exercise, WorkoutSet } from './types';

export interface SessionSets {
  date: string;
  sets: WorkoutSet[];
}

export interface Suggestion {
  weight_kg: number;
  reps_target: string;
  note: string;
  plateau: boolean;
}

/**
 * Dvostruka progresija: kad sve serije dođu do gornje granice raspona ponavljanja,
 * sljedeći trening ide +increment_kg i vraća se na donju granicu.
 * Ako serije padaju ispod donje granice ili je RIR 0 (do otkaza), kilaža ostaje ista.
 */
export function suggestNextSession(exercise: Exercise, history: SessionSets[]): Suggestion {
  const last = history[0];

  if (!last || last.sets.length === 0) {
    return {
      weight_kg: 0,
      reps_target: `${exercise.min_reps}-${exercise.max_reps}`,
      note: 'Prvi put: odaberi kilažu s kojom sigurno možeš odraditi donji broj ponavljanja.',
      plateau: false,
    };
  }

  const lastWeight = last.sets[0].weight_kg;
  const allReachedTop = last.sets.every((s) => s.reps >= exercise.max_reps);
  const anyBelowMin = last.sets.some((s) => s.reps < exercise.min_reps);
  const anyAtFailure = last.sets.some((s) => s.rir === 0);
  const anyVeryEasy = last.sets.every((s) => s.rir !== null && s.rir >= 4);

  const plateau = detectPlateau(exercise, history);

  if (plateau) {
    return {
      weight_kg: lastWeight,
      reps_target: `${exercise.min_reps}-${exercise.max_reps}`,
      note: 'Zastoj: 2-3 treninga bez napretka. Razmisli o promjeni raspona ponavljanja ili zamjenskoj vježbi.',
      plateau: true,
    };
  }

  if (allReachedTop && !anyAtFailure) {
    const jump = anyVeryEasy ? exercise.increment_kg * 2 : exercise.increment_kg;
    return {
      weight_kg: round(lastWeight + jump),
      reps_target: `${exercise.min_reps}-${exercise.max_reps}`,
      note: `Svi su setovi dosegli ${exercise.max_reps} ponavljanja — dižemo kilažu.`,
      plateau: false,
    };
  }

  if (anyBelowMin || anyAtFailure) {
    return {
      weight_kg: lastWeight,
      reps_target: `${exercise.min_reps}-${exercise.max_reps}`,
      note: 'Ostani na istoj kilaži i pokušaj odraditi više ponavljanja po setu.',
      plateau: false,
    };
  }

  return {
    weight_kg: lastWeight,
    reps_target: `${exercise.min_reps}-${exercise.max_reps}`,
    note: 'Pokušaj dodati ponavljanje ili dva po setu prije sljedećeg povećanja kilaže.',
    plateau: false,
  };
}

function detectPlateau(exercise: Exercise, history: SessionSets[]): boolean {
  if (history.length < 3) return false;
  const recent = history.slice(0, 3);
  const topVolume = recent.map((h) => Math.max(...h.sets.map((s) => s.weight_kg * s.reps), 0));
  return topVolume[0] <= topVolume[1] && topVolume[1] <= topVolume[2];
}

function round(n: number): number {
  return Math.round(n * 10) / 10;
}
