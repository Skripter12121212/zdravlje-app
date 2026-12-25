import type { Exercise, WorkoutSet } from './types';

export interface SetSuggestion {
  weight_kg: number;
  reps_target: string;
  note: string;
}

function parseRirFloor(targetRir: string | null): number {
  if (!targetRir) return 2;
  const match = targetRir.match(/\d+/);
  return match ? parseInt(match[0], 10) : 2;
}

function round(n: number): number {
  return Math.round(n * 10) / 10;
}

/**
 * Autoregulacija UNUTAR treninga — prilagođava prijedlog za SLJEDEĆU seriju na temelju toga kako je
 * upravo prošla PRETHODNA (stvarni RIR nasuprot ciljanom), umjesto da se čeka sljedeći trening
 * (vidi lib/progression.ts za to, između treninga). Evidence-based princip (RIR-based
 * autoregulation, npr. Helms i sur.): ako je serija bila lakša od cilja, sljedeća ide teže; ako je
 * bila teža/bliže otkazu nego planirano, sljedeća ostaje ista, da se ne naruši ostatak treninga.
 */
export function nextSetSuggestion(
  exercise: Exercise,
  lastSet: WorkoutSet,
  targetRir: string | null
): SetSuggestion {
  const isTime = exercise.tracking_type === 'time';
  const baseRepsTarget = `${exercise.min_reps}-${exercise.max_reps}`;

  if (lastSet.rir === null) {
    return {
      weight_kg: lastSet.weight_kg,
      reps_target: baseRepsTarget,
      note: 'RIR nije unesen za prethodnu seriju — ostani na istom opterećenju i cilju.',
    };
  }

  const targetFloor = parseRirFloor(targetRir);

  if (lastSet.rir > targetFloor + 1) {
    const jump = exercise.increment_kg || 1;
    return {
      weight_kg: isTime ? lastSet.weight_kg : round(lastSet.weight_kg + jump),
      reps_target: baseRepsTarget,
      note: `Ta serija je bila lakša od cilja (RIR ${lastSet.rir}) — sljedeću probaj ${
        isTime ? 'izdržati duže' : 'uz nešto veće opterećenje'
      }.`,
    };
  }

  if (lastSet.rir < targetFloor) {
    return {
      weight_kg: lastSet.weight_kg,
      reps_target: baseRepsTarget,
      note: `Ta serija je bila teža od cilja (RIR ${lastSet.rir}) — ostani na istom opterećenju sljedeću seriju.`,
    };
  }

  return {
    weight_kg: lastSet.weight_kg,
    reps_target: baseRepsTarget,
    note: 'Dobro pogođeno — ponovi isto opterećenje i cilj za sljedeću seriju.',
  };
}
