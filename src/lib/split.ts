import type { Exercise } from '@/lib/types';

export type DayType = 'guraj' | 'vuci' | 'noge' | 'cijelo_tijelo' | 'odmor';

export const DAY_TYPE_LABEL: Record<DayType, string> = {
  guraj: 'Guranje (prsa, ramena, triceps)',
  vuci: 'Povlačenje (leđa, biceps)',
  noge: 'Noge i trbuh',
  cijelo_tijelo: 'Cijelo tijelo',
  odmor: 'Dan odmora',
};

// Trbuh namjerno NIJE ovdje — otkad postoji "Trbušni krug" (vidi coreCircuit.ts), trbušne vježbe
// se rade kao zaseban blok na KRAJU treninga (nakon glavnih dizanja), ne miješaju se u redoviti
// raspored po mišićnim skupinama. Vidi trening.tsx za uvjet kada se krug prikazuje (dani s nogama
// ili cijelim tijelom).
const MUSCLE_GROUPS_BY_TYPE: Record<Exclude<DayType, 'odmor'>, string[]> = {
  guraj: ['Prsa', 'Ramena', 'Triceps'],
  vuci: ['Leđa', 'Biceps'],
  noge: ['Noge', 'Guzica', 'Listovi'],
  cijelo_tijelo: ['Prsa', 'Noge', 'Leđa', 'Ramena'],
};

/** Mišićne skupine koje korisnik može odabrati kao dodatni fokus treninga (može više odjednom). */
export const FOCUS_GROUPS = ['Guzica', 'Biceps', 'Triceps', 'Ramena', 'Leđa', 'Noge', 'Prsa', 'Listovi'];

export const FOCUS_GROUP_LABEL: Record<string, string> = {
  Guzica: 'Guzica',
  Biceps: 'Bicepsi',
  Triceps: 'Tricepsi',
  Ramena: 'Ramena',
  Leđa: 'Leđa',
  Noge: 'Noge',
  Prsa: 'Prsa',
  Listovi: 'Listovi (potkoljenice)',
};

/** Raspored po danima u tjednu (0 = ponedjeljak ... 6 = nedjelja), ovisno o broju treninga tjedno. */
const SPLIT_BY_DAYS: Record<number, DayType[]> = {
  1: ['cijelo_tijelo', 'odmor', 'odmor', 'odmor', 'odmor', 'odmor', 'odmor'],
  2: ['cijelo_tijelo', 'odmor', 'odmor', 'cijelo_tijelo', 'odmor', 'odmor', 'odmor'],
  3: ['guraj', 'odmor', 'vuci', 'odmor', 'noge', 'odmor', 'odmor'],
  4: ['guraj', 'vuci', 'odmor', 'noge', 'cijelo_tijelo', 'odmor', 'odmor'],
  5: ['guraj', 'vuci', 'noge', 'odmor', 'guraj', 'vuci', 'odmor'],
  6: ['guraj', 'vuci', 'noge', 'guraj', 'vuci', 'noge', 'odmor'],
  7: ['guraj', 'vuci', 'noge', 'guraj', 'vuci', 'noge', 'cijelo_tijelo'],
};

export function getDayType(daysPerWeek: number, dateStr: string): DayType {
  const clamped = Math.min(7, Math.max(1, daysPerWeek));
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const weekdayIndex = (date.getDay() + 6) % 7; // 0 = ponedjeljak
  return SPLIT_BY_DAYS[clamped][weekdayIndex];
}

function filterByEquipment(exercises: Exercise[], equipment?: string[] | null): Exercise[] {
  if (equipment == null) return exercises;
  return exercises.filter((e) => e.equipment === 'tjelesna_tezina' || equipment.includes(e.equipment));
}

export function getExercisesForDayType(
  dayType: DayType,
  exercises: Exercise[],
  options?: {
    focusGroups?: string[] | null;
    minutesAvailable?: number | null;
    equipment?: string[] | null;
  }
): Exercise[] {
  if (dayType === 'odmor') return [];
  if (options?.minutesAvailable === 0) return [];
  const groups = MUSCLE_GROUPS_BY_TYPE[dayType];
  const available = filterByEquipment(exercises, options?.equipment);

  let perGroupLimit = dayType === 'cijelo_tijelo' ? 1 : 2;
  if (options?.minutesAvailable != null) {
    const minutesPerExercise = 12;
    const totalSlots = Math.max(groups.length, Math.round(options.minutesAvailable / minutesPerExercise));
    perGroupLimit = Math.max(1, Math.round(totalSlots / groups.length));
  }

  const result: Exercise[] = [];
  for (const group of groups) {
    const matches = available.filter((e) => e.muscle_group === group);
    const limit = options?.focusGroups?.includes(group) ? perGroupLimit + 1 : perGroupLimit;
    result.push(...matches.slice(0, limit));
  }
  return result;
}

/**
 * Preporučen broj radnih serija po vježbi za maksimalan napredak (3-4 serije po vježbi je
 * znanstveno potkrijepljeni raspon za hipertrofiju/snagu); fokus skupine dobivaju jednu seriju više.
 */
export function getTargetSets(isFocus: boolean): number {
  return isFocus ? 4 : 3;
}

export function getSubstitutes(
  exercise: Exercise,
  exercises: Exercise[],
  equipment?: string[] | null
): Exercise[] {
  return filterByEquipment(exercises, equipment).filter(
    (e) => e.muscle_group === exercise.muscle_group && e.id !== exercise.id
  );
}

/**
 * Najbolja zamjenska vježba kod zastoja: ista mišićna skupina, isti način praćenja
 * (ponavljanja/vrijeme) da napredak ostane mjerljiv, a najviše se boduje ona koja se
 * najdulje nije radila (ili se nikad nije radila) — daje mišiću stvarno nov podražaj,
 * umjesto nasumičnog mijenjanja. Kod izjednačenja prednost ima drugačija vrsta opreme
 * (npr. šipka → bučice) jer mijenja zahtjev na stabilizaciju i tako lakše probija zastoj.
 */
export function rankSubstitutes(
  exercise: Exercise,
  exercises: Exercise[],
  equipment: string[] | null | undefined,
  lastUsedDates: Record<number, string>
): Exercise[] {
  const candidates = filterByEquipment(exercises, equipment).filter(
    (e) =>
      e.muscle_group === exercise.muscle_group &&
      e.id !== exercise.id &&
      e.tracking_type === exercise.tracking_type
  );
  return candidates.sort((a, b) => {
    const dateA = lastUsedDates[a.id] ?? '';
    const dateB = lastUsedDates[b.id] ?? '';
    if (dateA !== dateB) return dateA < dateB ? -1 : 1;
    const aSameEquip = a.equipment === exercise.equipment ? 1 : 0;
    const bSameEquip = b.equipment === exercise.equipment ? 1 : 0;
    return aSameEquip - bSameEquip;
  });
}
