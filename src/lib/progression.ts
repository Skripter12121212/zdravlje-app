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
  const isTime = exercise.tracking_type === 'time';
  const unit = isTime ? 'sekundi' : 'ponavljanja';

  if (!last || last.sets.length === 0) {
    return {
      weight_kg: 0,
      reps_target: `${exercise.min_reps}-${exercise.max_reps}`,
      note: isTime
        ? 'Prvi put: pokušaj izdržati barem donju granicu vremena uz dobru tehniku.'
        : 'Prvi put: odaberi kilažu s kojom sigurno možeš odraditi donji broj ponavljanja.',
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
      note: isTime
        ? `Zastoj: 2-3 treninga bez napretka u trajanju. Razmisli o promjeni raspona ${unit} ili zamjenskoj vježbi.`
        : 'Zastoj: 2-3 treninga bez napretka. Razmisli o promjeni raspona ponavljanja ili zamjenskoj vježbi.',
      plateau: true,
    };
  }

  if (allReachedTop && !anyAtFailure) {
    const jump = anyVeryEasy ? exercise.increment_kg * 2 : exercise.increment_kg;
    const note =
      isTime && exercise.increment_kg === 0
        ? `Svi su setovi dosegli ${exercise.max_reps} ${unit} — probaj povećati raspon vremena ili dodati otpor.`
        : `Svi su setovi dosegli ${exercise.max_reps} ${unit} — dižemo kilažu.`;
    return {
      weight_kg: round(lastWeight + jump),
      reps_target: `${exercise.min_reps}-${exercise.max_reps}`,
      note,
      plateau: false,
    };
  }

  if (anyBelowMin || anyAtFailure) {
    return {
      weight_kg: lastWeight,
      reps_target: `${exercise.min_reps}-${exercise.max_reps}`,
      note: isTime
        ? 'Ostani na istom opterećenju i pokušaj izdržati nešto duže po setu.'
        : 'Ostani na istoj kilaži i pokušaj odraditi više ponavljanja po setu.',
      plateau: false,
    };
  }

  return {
    weight_kg: lastWeight,
    reps_target: `${exercise.min_reps}-${exercise.max_reps}`,
    note: isTime
      ? 'Pokušaj izdržati 5-10 sekundi duže po setu prije sljedećeg povećanja opterećenja.'
      : 'Pokušaj dodati ponavljanje ili dva po setu prije sljedećeg povećanja kilaže.',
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
