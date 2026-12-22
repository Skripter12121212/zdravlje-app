export interface CoreCircuitExercise {
  name: string;
  workSeconds: number;
}

export interface CoreCircuitTier {
  tier: number;
  exercises: CoreCircuitExercise[];
  restSeconds: number;
  rounds: number;
}

/**
 * Progresija trbušnog kruga od početničke do napredne razine (praktičarski konsenzus — McGill
 * Big 3, ACE core progression: izometrička kontrola prije dinamičkih/opterećenih pokreta).
 * Krug se radi na kraju treninga (dani s nogama/cijelim tijelom), nakon glavnih vježbi — core
 * prije velikih dizanja (čučanj, mrtvo dizanje) smanjuje sposobnost stabilizacije kralježnice.
 */
export const CORE_CIRCUIT_TIERS: CoreCircuitTier[] = [
  {
    tier: 1,
    exercises: [
      { name: 'Mrtvi kukac', workSeconds: 18 },
      { name: 'Bočna daska', workSeconds: 18 },
      { name: 'Plank', workSeconds: 18 },
    ],
    restSeconds: 20,
    rounds: 2,
  },
  {
    tier: 2,
    exercises: [
      { name: 'Plank', workSeconds: 30 },
      { name: 'Bočna daska', workSeconds: 30 },
      { name: 'Mrtvi kukac', workSeconds: 25 },
    ],
    restSeconds: 20,
    rounds: 3,
  },
  {
    tier: 3,
    exercises: [
      { name: 'Trbušnjaci', workSeconds: 35 },
      { name: 'Bočna daska', workSeconds: 35 },
      { name: 'Biciklistički trbušnjaci', workSeconds: 35 },
      { name: 'Obrnuti trbušnjak', workSeconds: 30 },
    ],
    restSeconds: 18,
    rounds: 3,
  },
  {
    tier: 4,
    exercises: [
      { name: 'Podizanje nogu u visu', workSeconds: 35 },
      { name: 'Penjač (mountain climbers)', workSeconds: 40 },
      { name: 'Ruski twist', workSeconds: 35 },
      { name: 'Obrnuti trbušnjak', workSeconds: 35 },
    ],
    restSeconds: 15,
    rounds: 3,
  },
];

export const CORE_CIRCUIT_MIN_TIER = 1;
export const CORE_CIRCUIT_MAX_TIER = CORE_CIRCUIT_TIERS.length;

export function getCoreCircuitTier(tier: number): CoreCircuitTier {
  const clamped = Math.min(CORE_CIRCUIT_MAX_TIER, Math.max(CORE_CIRCUIT_MIN_TIER, tier));
  return CORE_CIRCUIT_TIERS[clamped - 1];
}

export interface CoreCircuitLogEntry {
  date: string;
  tier: number;
  rating: number;
}

/**
 * Razina za sljedeći krug: treba 2 UZASTOPNE ocjene u istom smjeru (1-2 = lagano, 4-5 = teško) da
 * se razina pomakne — jedan loš/dobar dan ne mijenja ništa, isti princip kao kalibracija
 * metabolizma (calc.ts) kako bi izbjegli nagle skokove zbog jednog šumovitog podatka.
 */
export function nextCoreCircuitTier(recentLogs: CoreCircuitLogEntry[]): number {
  const currentTier = recentLogs[0]?.tier ?? CORE_CIRCUIT_MIN_TIER;
  if (recentLogs.length < 2) return currentTier;

  const [a, b] = recentLogs;
  const isEasy = (r: number) => r <= 2;
  const isHard = (r: number) => r >= 4;

  if (isEasy(a.rating) && isEasy(b.rating)) return Math.min(CORE_CIRCUIT_MAX_TIER, currentTier + 1);
  if (isHard(a.rating) && isHard(b.rating)) return Math.max(CORE_CIRCUIT_MIN_TIER, currentTier - 1);
  return currentTier;
}

export interface CoreCircuitStep {
  exerciseIndex: number;
  round: number;
  exercise: CoreCircuitExercise;
}

/** Plosnata sekvenca: cijeli popis vježbi se ponovi `rounds` puta. */
export function buildCoreCircuitSequence(tierDef: CoreCircuitTier): CoreCircuitStep[] {
  const steps: CoreCircuitStep[] = [];
  for (let round = 1; round <= tierDef.rounds; round++) {
    tierDef.exercises.forEach((exercise, exerciseIndex) => {
      steps.push({ exerciseIndex, round, exercise });
    });
  }
  return steps;
}
