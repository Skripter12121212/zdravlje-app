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
  noge: ['Noge', 'Guzica', 'Trbuh', 'Listovi'],
  cijelo_tijelo: ['Prsa', 'Noge', 'Leđa', 'Ramena', 'Trbuh'],
};

/** Mišićne skupine koje korisnik može odabrati kao dodatni fokus treninga (može više odjednom). */
export const FOCUS_GROUPS = [
  'Guzica',
  'Biceps',
  'Triceps',
  'Ramena',
  'Leđa',
  'Noge',
  'Prsa',
  'Trbuh',
  'Listovi',
];

export const FOCUS_GROUP_LABEL: Record<string, string> = {
  Guzica: 'Guzica',
  Biceps: 'Bicepsi',
  Triceps: 'Tricepsi',
  Ramena: 'Ramena',
  Leđa: 'Leđa',
  Noge: 'Noge',
  Prsa: 'Prsa',
  Trbuh: 'Trbuh i struk (uklj. "ljubavne jastučiće")',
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

/** ISO broj tjedna u godini — koristi se kao "sjeme" za rotaciju vježbi kroz tjedne. */
function isoWeekNumber(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  const dayNum = (date.getUTCDay() + 6) % 7;
  date.setUTCDate(date.getUTCDate() - dayNum + 3);
  const firstThursday = new Date(Date.UTC(date.getUTCFullYear(), 0, 4));
  const firstThursdayDayNum = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstThursdayDayNum + 3);
  const diff = date.getTime() - firstThursday.getTime();
  return 1 + Math.round(diff / (7 * 24 * 3600 * 1000));
}

/** Zarotira popis tako da se svaki tjedan krene od druge vježbe — bez toga bi se uvijek koristile samo prve N po redu, a ostale varijante u bazi nikad ne bi došle na red. */
function rotate<T>(items: T[], offset: number): T[] {
  if (items.length <= 1) return items;
  const i = offset % items.length;
  return [...items.slice(i), ...items.slice(0, i)];
}

export function getExercisesForDayType(
  dayType: DayType,
  exercises: Exercise[],
  options?: {
    focusGroups?: string[] | null;
    minutesAvailable?: number | null;
    equipment?: string[] | null;
    date?: string;
  }
): Exercise[] {
  if (dayType === 'odmor') return [];
  if (options?.minutesAvailable === 0) return [];
  const groups = MUSCLE_GROUPS_BY_TYPE[dayType];
  const available = filterByEquipment(exercises, options?.equipment);
  const week = options?.date ? isoWeekNumber(options.date) : 0;

  let perGroupLimit = dayType === 'cijelo_tijelo' ? 1 : 2;
  if (options?.minutesAvailable != null) {
    const minutesPerExercise = 12;
    const totalSlots = Math.max(groups.length, Math.round(options.minutesAvailable / minutesPerExercise));
    perGroupLimit = Math.max(1, Math.round(totalSlots / groups.length));
  }

  const result: Exercise[] = [];
  for (const group of groups) {
    const matches = rotate(
      available.filter((e) => e.muscle_group === group),
      week
    );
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
