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

export interface DayGoalStatus {
  date: string;
  hasMeals: boolean;
  /** |stvarno - cilj| / cilj za kalorije tog dana, ili null ako nema unosa. */
  caloriesOffPct: number | null;
  proteinOffPct: number | null;
}

const OFF_TARGET_THRESHOLD = 0.15;
const SLIP_STREAK_DAYS = 3;

/**
 * Prepoznaje "popuštanje": 3+ uzastopna dana bez ikakvog unesenog obroka, ILI 3+ uzastopna dana
 * gdje je unos uveden ali je >15% izvan cilja (kalorije ili proteini). `days` mora biti
 * kronološki poredan (najstariji prvi), bez praznina, do uključivo danas.
 */
export function isSlipping(days: DayGoalStatus[]): boolean {
  let noMealsStreak = 0;
  let offTargetStreak = 0;

  for (let i = days.length - 1; i >= 0; i--) {
    const d = days[i];
    if (!d.hasMeals) {
      noMealsStreak++;
      offTargetStreak = 0;
      continue;
    }
    const off =
      (d.caloriesOffPct !== null && d.caloriesOffPct > OFF_TARGET_THRESHOLD) ||
      (d.proteinOffPct !== null && d.proteinOffPct > OFF_TARGET_THRESHOLD);
    if (off) {
      offTargetStreak++;
      noMealsStreak = 0;
    } else {
      break;
    }
  }

  return noMealsStreak >= SLIP_STREAK_DAYS || offTargetStreak >= SLIP_STREAK_DAYS;
}

/** Fiksne motivacijske poruke na hrvatskom — bez AI poziva, radi odmah i offline. */
const PROGRESS_QUOTES = [
  'Napredak nije linearan. Ono što broji je da se vratiš, ne da nikad ne posrneš.',
  'Svaki dan koji upišeš je dan koji ti radi u korist, koliko god malen bio.',
  'Pogledaj koliko si već prešao/la. Isti taj trud, nastavljen, dovodi te do cilja.',
  'Nije kasno da se vratiš na kolosijek — tijelo pamti svaki trening i obrok koji si uložio/la.',
  'Disciplina je sjetiti se razloga zašto si počeo/la, baš u danima kad ti se ne da.',
  'Mala, dosljedna odluka danas vrijedi više od savršenog tjedna koji se nikad ne dogodi.',
  'Nisi krenuo/la ispočetka — samo si zastao/la. Nastavi odatle gdje jesi.',
  'Rezultati na slici su dokaz da sustav radi. Treba mu samo da mu se vratiš.',
];

export function pickProgressQuote(): string {
  return pickFromPool(PROGRESS_QUOTES, dayOfYearSeed());
}
