import { addDays, todayStr } from '@/lib/date';

export interface Streak {
  current: number;
  activeToday: boolean;
}

/** `activeDates` su datumi (bilo kojim redoslijedom) kad je korisnik nešto unio u aplikaciju. */
export function computeStreak(activeDates: string[]): Streak {
  const set = new Set(activeDates);
  const today = todayStr();
  const activeToday = set.has(today);
  let cursor = activeToday ? today : addDays(today, -1);
  let current = 0;
  while (set.has(cursor)) {
    current++;
    cursor = addDays(cursor, -1);
  }
  return { current, activeToday };
}

const MESSAGES_NO_STREAK = [
  'Svaki veliki napredak počinje jednim unosom. Kreni danas!',
  'Nema boljeg trenutka za početak novog niza nego baš danas.',
  'Mali korak danas, veliki rezultat za par mjeseci. Idemo!',
];

const MESSAGES_EARLY = [
  'Niz od {n} dana — tako se grade navike. Nastavi!',
  '{n} dana zaredom. Tijelo već osjeća razliku, samo nastavi.',
  'Odlično, {n} dana aktivnosti. Konzistentnost pobjeđuje motivaciju.',
];

const MESSAGES_STRONG = [
  'Nevjerojatno, {n} dana zaredom! Ovo više nije pokušaj, ovo je navika.',
  '{n} dana bez prekida — pravi profesionalac. Ne staj sad!',
  'Niz od {n} dana dokazuje da ovo radiš ozbiljno. Rezultati dolaze.',
];

const MESSAGES_ELITE = [
  'Legendarnih {n} dana zaredom! Malo tko izdrži ovoliko. Ponosan si na sebe — i trebao bi biti.',
  '{n} dana discipline. Ovo je razina na kojoj se rezultati više ne mogu sakriti.',
];

function pickFromPool(pool: string[], seed: number): string {
  return pool[seed % pool.length];
}

function dayOfYearSeed(): number {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const diff = now.getTime() - start.getTime();
  return Math.floor(diff / 86400000);
}

export function motivationalMessage(streak: Streak): string {
  const seed = dayOfYearSeed();
  const n = streak.current;

  if (n === 0) return pickFromPool(MESSAGES_NO_STREAK, seed);
  if (n < 3) return pickFromPool(MESSAGES_EARLY, seed).replace('{n}', String(n));
  if (n < 14) return pickFromPool(MESSAGES_STRONG, seed).replace('{n}', String(n));
  return pickFromPool(MESSAGES_ELITE, seed).replace('{n}', String(n));
}
