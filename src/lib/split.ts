import type { Exercise } from '@/lib/types';

export type DayType = 'guraj' | 'vuci' | 'noge' | 'cijelo_tijelo' | 'odmor';

export const DAY_TYPE_LABEL: Record<DayType, string> = {
  guraj: 'Guranje (prsa, ramena, triceps)',
  vuci: 'Povlačenje (leđa, biceps)',
  noge: 'Noge i trbuh',
  cijelo_tijelo: 'Cijelo tijelo',
  odmor: 'Dan odmora',
};

const MUSCLE_GROUPS_BY_TYPE: Record<Exclude<DayType, 'odmor'>, string[]> = {
  guraj: ['Prsa', 'Ramena', 'Triceps'],
  vuci: ['Leđa', 'Biceps'],
  noge: ['Noge', 'Guzica', 'Trbuh'],
  cijelo_tijelo: ['Prsa', 'Noge', 'Leđa', 'Ramena', 'Trbuh'],
};

/** Mišićne skupine koje korisnik može odabrati kao dodatni fokus treninga. '' = bez posebnog fokusa. */
export const FOCUS_GROUPS = ['', 'Guzica', 'Biceps', 'Triceps', 'Ramena', 'Leđa', 'Noge', 'Prsa', 'Trbuh'];

export const FOCUS_GROUP_LABEL: Record<string, string> = {
  '': 'Bez posebnog fokusa',
  Guzica: 'Guzica',
  Biceps: 'Bicepsi',
  Triceps: 'Tricepsi',
  Ramena: 'Ramena',
  Leđa: 'Leđa',
  Noge: 'Noge',
  Prsa: 'Prsa',
  Trbuh: 'Trbuh',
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

export function getExercisesForDayType(
  dayType: DayType,
  exercises: Exercise[],
  options?: { focusGroup?: string | null; minutesAvailable?: number | null }
): Exercise[] {
  if (dayType === 'odmor') return [];
  if (options?.minutesAvailable === 0) return [];
  const groups = MUSCLE_GROUPS_BY_TYPE[dayType];

  let perGroupLimit = dayType === 'cijelo_tijelo' ? 1 : 2;
  if (options?.minutesAvailable != null) {
    const minutesPerExercise = 12;
    const totalSlots = Math.max(groups.length, Math.round(options.minutesAvailable / minutesPerExercise));
    perGroupLimit = Math.max(1, Math.round(totalSlots / groups.length));
  }

  const result: Exercise[] = [];
  for (const group of groups) {
    const matches = exercises.filter((e) => e.muscle_group === group);
    const limit = options?.focusGroup && options.focusGroup === group ? perGroupLimit + 1 : perGroupLimit;
    result.push(...matches.slice(0, limit));
  }
  return result;
}

export function getSubstitutes(exercise: Exercise, exercises: Exercise[]): Exercise[] {
  return exercises.filter((e) => e.muscle_group === exercise.muscle_group && e.id !== exercise.id);
}
