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
  // Sve skupine (ne samo 4 "glavne") — cijelo_tijelo se koristi i za nadopunu frekvencije kod
  // 3-7 treninga tjedno (vidi SPLIT_BY_DAYS), pa mora pokriti i triceps/biceps/guzicu/listove,
  // inače bi te skupine ostale na 1x tjedno dok ostale dobiju 2x+.
  cijelo_tijelo: ['Prsa', 'Leđa', 'Noge', 'Ramena', 'Guzica', 'Biceps', 'Triceps', 'Listovi'],
};

/**
 * Mišićne skupine koje korisnik može odabrati kao dodatni fokus treninga (može više odjednom).
 * "Trbuh" nema svoj dan u MUSCLE_GROUPS_BY_TYPE (standardni trbušni rad ide kroz "Trbušni krug" na
 * kraju treninga nogu/cijelog tijela — vidi coreCircuit.ts), zato ima posebno rukovanje u
 * getExercisesForDayType niže: kad je u fokusu, dodaje izravne trbušne vježbe u normalan popis,
 * NEOVISNO o krugu (krug ostaje isti, ovo je dodatni rad preko njega).
 */
export const FOCUS_GROUPS = ['Guzica', 'Biceps', 'Triceps', 'Ramena', 'Leđa', 'Noge', 'Prsa', 'Listovi', 'Trbuh'];

export const FOCUS_GROUP_LABEL: Record<string, string> = {
  Guzica: 'Guzica',
  Biceps: 'Bicepsi',
  Triceps: 'Tricepsi',
  Ramena: 'Ramena',
  Leđa: 'Leđa',
  Noge: 'Noge',
  Prsa: 'Prsa',
  Listovi: 'Listovi (potkoljenice)',
  Trbuh: 'Trbuh (dodatno, uz trbušni krug)',
};

/**
 * Raspored po danima u tjednu (0 = ponedjeljak ... 6 = nedjelja), ovisno o broju treninga tjedno.
 *
 * Dizajnirano tako da SVAKA mišićna skupina dođe na red barem 2x tjedno (ne samo 1x kao kod
 * klasičnog guraj/vuci/noge rasporeda) — meta-analize (Schoenfeld i sur. 2016) pokazuju da je
 * frekvencija 2x tjedno pouzdano bolja za rast mišića od 1x tjedno kod izjednačenog volumena.
 * "cijelo_tijelo" (pokriva SVE skupine, vidi MUSCLE_GROUPS_BY_TYPE) se koristi kao nadopuna
 * frekvencije kad dani ne dijele se čisto na dvostruki guraj/vuci/noge (što traži 6 dana):
 *   3 dana → 3x cijelo_tijelo, svaka sesija rotira PODSKUP od 8 skupina (vidi
 *     CIJELO_TIJELO_VARIANTS) tako da svaka skupina ipak dođe na red 2x tjedno, a da svaka
 *     pojedinačna sesija ostane kraća (ne mora svaki put raditi svih 8 skupina odjednom).
 *   4 dana → guraj+vuci+noge+cijelo_tijelo = svaka skupina točno 2x tjedno.
 *   5 dana → guraj+vuci+noge+2x cijelo_tijelo, gdje te 2 sesije dijele 8 skupina na pola
 *     (vidi CIJELO_TIJELO_VARIANTS) — svaka skupina točno 2x tjedno (dedicirani dan + 1 polovica).
 *   6-7 dana → dvostruki guraj/vuci/noge (+cijelo_tijelo kod 7) već je ravnomjerno 2x/3x tjedno.
 */
const SPLIT_BY_DAYS: Record<number, DayType[]> = {
  1: ['cijelo_tijelo', 'odmor', 'odmor', 'odmor', 'odmor', 'odmor', 'odmor'],
  2: ['cijelo_tijelo', 'odmor', 'odmor', 'cijelo_tijelo', 'odmor', 'odmor', 'odmor'],
  3: ['cijelo_tijelo', 'odmor', 'cijelo_tijelo', 'odmor', 'cijelo_tijelo', 'odmor', 'odmor'],
  4: ['guraj', 'vuci', 'odmor', 'noge', 'cijelo_tijelo', 'odmor', 'odmor'],
  5: ['guraj', 'vuci', 'odmor', 'noge', 'cijelo_tijelo', 'odmor', 'cijelo_tijelo'],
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

/**
 * Podskupovi 8 skupina za rotaciju cijelo_tijelo sesija — svaka skupina preskočena NAJVIŠE
 * jednom unutar tjednog niza varijanti, pa svaka i dalje dođe na red barem 2x tjedno (vidi
 * SPLIT_BY_DAYS dokumentaciju). Postoji samo za broj dana gdje se cijelo_tijelo ponavlja 2+ puta
 * BEZ dediciranog dana po skupini (3 dana) ili gdje postoji dedicirani dan pa treba samo
 * nadopuniti ostatak (5 dana) — kod 1/2/4/6/7 dana se koristi puna lista svih 8 skupina.
 */
const CIJELO_TIJELO_VARIANTS: Record<number, string[][]> = {
  3: [
    ['Noge', 'Ramena', 'Guzica', 'Biceps', 'Triceps', 'Listovi'],
    ['Prsa', 'Leđa', 'Biceps', 'Triceps', 'Listovi'],
    ['Prsa', 'Leđa', 'Noge', 'Ramena', 'Guzica'],
  ],
  5: [
    ['Prsa', 'Leđa', 'Noge', 'Ramena'],
    ['Guzica', 'Biceps', 'Triceps', 'Listovi'],
  ],
};

/** Koja je po redu (0-indeksirano) cijelo_tijelo sesija ovaj tjedan, za dani broj dana/tjedan. */
function getCijeloTijeloOccurrenceIndex(daysPerWeek: number, dateStr: string): number {
  const clamped = Math.min(7, Math.max(1, daysPerWeek));
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const weekdayIndex = (date.getDay() + 6) % 7;
  const template = SPLIT_BY_DAYS[clamped];
  let occurrence = -1;
  for (let i = 0; i <= weekdayIndex; i++) {
    if (template[i] === 'cijelo_tijelo') occurrence++;
  }
  return Math.max(0, occurrence);
}

function filterByEquipment(exercises: Exercise[], equipment?: string[] | null): Exercise[] {
  if (equipment == null) return exercises;
  return exercises.filter((e) => e.equipment === 'tjelesna_tezina' || equipment.includes(e.equipment));
}

/**
 * Pokretni obrazac/kut po vježbi — tamo gdje je dokazano da izbor vježbe stvarno pomiče GDJE
 * unutar mišića raste (npr. ravna vs kosa klupa za prsa, overhead vs pushdown za triceps,
 * koljensko vs kučno-dominantan pokret za noge, savijeno koljeno za soleus kod listova). Vježbe
 * koje nisu ovdje dobivaju vlastito ime kao "obrazac" (tretiraju se kao jedinstvene) — nema
 * dovoljno dokaza da je neka vježba unutar istog obrasca stvarno bolja od druge (npr. čučanj vs
 * sprava za nogu, slobodni utezi vs sprave: meta-analize ne nalaze razliku u rastu kad su serije/
 * trud izjednačeni), pa redoslijed unutar obrasca ne utječe na odabir.
 */
const MOVEMENT_PATTERN: Record<string, string> = {
  // Prsa — ravna klupa jače aktivira donji/srednji dio, kosa klupa gornji dio (EMG studije).
  'Potisak s klupe': 'horizontalni_potisak',
  Sklekovi: 'horizontalni_potisak',
  'Sklekovi širokim hvatom': 'horizontalni_potisak',
  'Sklekovi s podignutim nogama': 'horizontalni_potisak',
  'Sklekovi na koljenima': 'horizontalni_potisak',
  'Kosi potisak s klupe': 'kosi_potisak',

  // Ramena — potisak pretežno prednji/bočni delt, bočno podizanje izolira bočni, zaklon/guma stražnji.
  'Potisak iznad glave': 'potisak_ramena',
  'Potisak sa šipkom iznad glave': 'potisak_ramena',
  'Arnoldov potisak': 'potisak_ramena',
  'Bočno podizanje bučica': 'bocni_delt',
  'Zaklon pretklon bučicama': 'straznji_delt',
  'Guma povlačenje za ramena': 'straznji_delt',

  // Leđa — vertikalno povlačenje (širina/lat) vs horizontalno (debljina/rombi), mrtvo dizanje poseban zgib kuka.
  Zgibovi: 'vertikalno_povlacenje',
  'Negativni zgibovi': 'vertikalno_povlacenje',
  'Guma-asistirani zgibovi': 'vertikalno_povlacenje',
  'Lat povlačenje na spravi': 'vertikalno_povlacenje',
  'Veslanje sa šipkom u pretklonu': 'horizontalno_povlacenje',
  'Veslanje s utegom': 'horizontalno_povlacenje',
  'Veslanje na spravi': 'horizontalno_povlacenje',
  'Guma veslanje': 'horizontalno_povlacenje',
  'Obrnuto veslanje': 'horizontalno_povlacenje',

  // Triceps — overhead/rastegnuta pozicija dokazano jače raste dugu glavu od pushdown/neutralne pozicije.
  'Triceps ekstenzija': 'triceps_rastegnuto',
  'Francuski potisak na klupi': 'triceps_rastegnuto',
  'Triceps ekstenzija s gumom': 'triceps_rastegnuto',
  'Uski potisak sa šipkom': 'triceps_kompaktno',
  'Zgibovi na klupi uskim hvatom': 'triceps_kompaktno',

  // Noge — koljensko-dominantno (čučanj-tip) vs kučno-dominantno (zgib kuka) vs izolacija.
  Čučanj: 'koljensko_dominantno',
  'Prednji čučanj': 'koljensko_dominantno',
  'Čučanj s bučicom': 'koljensko_dominantno',
  'Potisak nogama': 'koljensko_dominantno',
  'Čučanj s tijelom': 'koljensko_dominantno',
  'Rumunjsko mrtvo dizanje sa šipkom': 'kucno_dominantno',
  'Pregib nogu': 'hamstring_izolacija',
  'Opružanje nogu na spravi': 'kvadriceps_izolacija',

  // Guzica — izolacija zgloba kuka vs unilateralni/kučno-dominantan compound pokret.
  'Hip thrust': 'zgib_kuka_izolacija',
  'Guzični most': 'zgib_kuka_izolacija',
  'Guma kick-back': 'zgib_kuka_izolacija',
  'Bugarski čučanj': 'unilateralno',
  'Zakoračaj s utegom': 'unilateralno',
  'Rumunjsko mrtvo dizanje s bučicama': 'kucno_dominantno',

  // Listovi — ravno koljeno (gastrocnemius) vs savijeno koljeno (soleus).
  'Uspon na prste stojeći': 'gastrocnemius',
  'Uspon na prste s bučicama': 'gastrocnemius',
  'Uspon na prste na spravi': 'gastrocnemius',
  'Sjedeći uspon na prste': 'soleus',
};

/**
 * Bira `limit` vježbi iz `matches` tako da prvo pokrije sve različite pokretne obrasce prisutne
 * (vidi MOVEMENT_PATTERN) prije nego uzme drugu vježbu iz istog obrasca — umjesto da jednostavno
 * uzme prvih N po redoslijedu u bazi, što je dosad moglo dati npr. dva vrlo slična čučnja umjesto
 * čučnja i mrtvog dizanja.
 */
function pickDiverse(matches: Exercise[], limit: number): Exercise[] {
  const byPattern = new Map<string, Exercise[]>();
  for (const ex of matches) {
    const pattern = MOVEMENT_PATTERN[ex.name] ?? ex.name;
    const bucket = byPattern.get(pattern);
    if (bucket) bucket.push(ex);
    else byPattern.set(pattern, [ex]);
  }
  const buckets = Array.from(byPattern.values());

  const result: Exercise[] = [];
  for (let round = 0; result.length < limit; round++) {
    const before = result.length;
    for (const bucket of buckets) {
      if (result.length >= limit) break;
      if (bucket[round]) result.push(bucket[round]);
    }
    if (result.length === before) break;
  }
  return result;
}

export function getExercisesForDayType(
  dayType: DayType,
  exercises: Exercise[],
  options?: {
    focusGroups?: string[] | null;
    minutesAvailable?: number | null;
    equipment?: string[] | null;
    /** Potrebno samo za rotaciju cijelo_tijelo podskupova (vidi CIJELO_TIJELO_VARIANTS). */
    daysPerWeek?: number | null;
    date?: string | null;
  }
): Exercise[] {
  if (dayType === 'odmor') return [];
  if (options?.minutesAvailable === 0) return [];

  let groups = MUSCLE_GROUPS_BY_TYPE[dayType];
  if (dayType === 'cijelo_tijelo' && options?.daysPerWeek != null && options?.date != null) {
    const variants = CIJELO_TIJELO_VARIANTS[options.daysPerWeek];
    if (variants) {
      const occurrence = getCijeloTijeloOccurrenceIndex(options.daysPerWeek, options.date);
      groups = variants[occurrence % variants.length];
    }
  }

  const available = filterByEquipment(exercises, options?.equipment);

  let perGroupLimit = dayType === 'cijelo_tijelo' ? 1 : 2;
  if (options?.minutesAvailable != null) {
    const minutesPerExercise = 12;
    const totalSlots = Math.max(groups.length, Math.round(options.minutesAvailable / minutesPerExercise));
    perGroupLimit = Math.max(1, Math.round(totalSlots / groups.length));
  }

  // Fokusirane skupine idu PRVE u nizu — istraživanje reda vježbi (vidi getExercisesForDayType
  // dokumentaciju iznad poziva) pokazuje da vježba na početku treninga dobiva znatno više
  // ponavljanja/opterećenja prije nego umor padne, bez obzira je li mišić velik ili mali. Dodatna
  // SERIJA (getTargetSets isFocus) ostaje jedini volumen-boost za fokus — namjerno BEZ dodatne
  // vježbe po pojavljivanju, jer bi se to množilo s frekvencijom (sad 2-3x tjedno za sve skupine)
  // i gurnulo fokusiranu skupinu daleko iznad optimalne zone (volume.ts, 10-16 serija/tjedno).
  const orderedGroups = [...groups].sort((a, b) => {
    const aFocus = options?.focusGroups?.includes(a) ? 1 : 0;
    const bFocus = options?.focusGroups?.includes(b) ? 1 : 0;
    return bFocus - aFocus;
  });

  const result: Exercise[] = [];
  for (const group of orderedGroups) {
    const matches = available.filter((e) => e.muscle_group === group);
    result.push(...pickDiverse(matches, perGroupLimit));
  }

  // Trbuh nema vlastiti dan (standardno ide kroz Trbušni krug na KRAJU treninga), pa ako je
  // izabran kao fokus, dodaje se samo 1 izravna trbušna vježba ovdje — namjerno manje od drugih
  // skupina, jer je ovo dodatno UZ krug (koji nije dio set-brojanog volumena), ne zamjena za njega.
  if (options?.focusGroups?.includes('Trbuh')) {
    const trbuhMatches = available.filter((e) => e.muscle_group === 'Trbuh');
    result.push(...pickDiverse(trbuhMatches, 1));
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
