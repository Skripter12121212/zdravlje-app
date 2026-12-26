export type Sex = 'muski' | 'zenski';
export type Goal = 'mrsavljenje' | 'misicna_masa' | 'oboje';
export type Location = 'teretana' | 'kuca';

/**
 * Svakodnevna aktivnost NEZAVISNO od treninga (posao, kretanje tijekom dana) — koristi se za
 * procjenu potrošnje izvan vježbanja, koje se računa posebno (vidi lib/calc.ts).
 */
export const DAILY_ACTIVITY_LEVELS = ['sjedeci', 'umjereno', 'aktivan'] as const;
export type DailyActivityLevel = (typeof DAILY_ACTIVITY_LEVELS)[number];

export const DAILY_ACTIVITY_LABEL: Record<DailyActivityLevel, string> = {
  sjedeci: 'Sjedeći posao',
  umjereno: 'Umjereno aktivan',
  aktivan: 'Fizički aktivan',
};

export interface Profile {
  id: 1;
  age: number;
  height_cm: number;
  weight_kg: number;
  sex: Sex;
  goal: Goal;
  location: Location;
  days_per_week: number;
  daily_activity_level: DailyActivityLevel;
  target_weight_kg: number | null;
  target_date: string | null;
  /**
   * "Ako-onda" plan za prepreke (implementation intentions) — npr. "Ako nemam vremena, radim
   * 15-min verziju treninga". Dokazano umjereno-velik efekt na dugoročno održavanje navike
   * (jači od čistih motivacijskih poruka); prikazuje se korisniku kad sustav detektira
   * popuštanje (vidi isSlipping u motivation.ts).
   */
  if_then_plan: string | null;
  calorie_target: number;
  protein_target_g: number;
  /**
   * Minimalni dnevni cilj masti (g) — ISSN/hormonski minimum (~0.8 g/kg), ne strop. Ostatak
   * kalorija nakon proteina i masti ide u ugljikohidrate, bez zasebnog cilja (nema dobre
   * evidencije da je bitan konkretan omjer uz zadovoljen protein i masni minimum).
   */
  fat_target_g: number;
  created_at: string;
  updated_at: string;
}

export interface WaterLog {
  id: number;
  date: string;
  amount_ml: number;
  created_at: string;
}

export interface Meal {
  id: number;
  date: string;
  time: string;
  name: string;
  calories: number;
  protein_g: number;
  fat_g: number | null;
  type: MealType;
  created_at: string;
}

export const EXERCISE_EQUIPMENT = [
  'tjelesna_tezina',
  'bucice',
  'sipka',
  'sipka_za_zgibove',
  'klupa',
  'vijaca',
  'guma',
  'sprava',
] as const;
export type ExerciseEquipment = (typeof EXERCISE_EQUIPMENT)[number];

/**
 * Oprema koju korisnik bira da ima kod kuće (tjelesna težina je uvijek dostupna, pa nije ponuđena
 * za odabir; sprave su strojevi iz teretane pa nema smisla da ih itko ima kod kuće).
 */
export const HOME_EQUIPMENT = EXERCISE_EQUIPMENT.filter((e) => e !== 'tjelesna_tezina' && e !== 'sprava');

export const EXERCISE_EQUIPMENT_LABEL: Record<ExerciseEquipment, string> = {
  tjelesna_tezina: 'Tjelesna težina',
  bucice: 'Podesive bučice',
  sipka: 'Šipka s utezima',
  sipka_za_zgibove: 'Šipka/prečka za zgibove',
  klupa: 'Klupa za vježbanje (bench)',
  vijaca: 'Vijača za preskakanje',
  guma: 'Guma za vježbanje (elastika)',
  sprava: 'Sprave u teretani (npr. leg press, pregib nogu)',
};

/**
 * 'reps' = standardne vježbe na ponavljanja. 'time' = vježbe na vrijeme (plank, cardio) —
 * min_reps/max_reps se tad tumače kao raspon sekundi, a ne broj ponavljanja.
 */
export type TrackingType = 'reps' | 'time';

export interface Exercise {
  id: number;
  name: string;
  muscle_group: string;
  min_reps: number;
  max_reps: number;
  increment_kg: number;
  is_custom: 0 | 1;
  equipment: ExerciseEquipment;
  tracking_type: TrackingType;
  /**
   * Složena (višezglobna, npr. čučanj, potisak) vs izolacijska (jednozglobna, npr. bicepsni
   * pregib) vježba — koristi se za preporuku RIR cilja (vidi rir.ts): na složenim vježbama se
   * zbog tehnike/rizika ozljede ne ide do otkaza, dok se na izolacijskim zadnja serija može
   * sigurno dovesti bliže otkazu.
   */
  is_compound: 0 | 1;
}

export interface WorkoutSession {
  id: number;
  date: string;
  created_at: string;
}

export interface WorkoutSet {
  id: number;
  session_id: number;
  exercise_id: number;
  set_number: number;
  reps: number;
  weight_kg: number;
  rir: number | null;
  created_at: string;
}

export const CARDIO_TYPES = ['hodanje', 'trcanje', 'bicikl', 'veslanje', 'intervalni', 'ostalo'] as const;
export type CardioType = (typeof CARDIO_TYPES)[number];

export const CARDIO_TYPE_LABEL: Record<CardioType, string> = {
  hodanje: 'Hodanje',
  trcanje: 'Trčanje',
  bicikl: 'Bicikl',
  veslanje: 'Veslački trenažer',
  intervalni: 'Intervalni (HIIT)',
  ostalo: 'Ostalo',
};

export interface CardioLog {
  id: number;
  date: string;
  type: CardioType;
  duration_minutes: number;
  created_at: string;
}

export interface CheckIn {
  id: number;
  date: string;
  weight_kg: number;
  waist_cm: number | null;
  /** Vrat — uz struk i kukove koristi se za procjenu % tjelesne masti (US Navy metoda). */
  neck_cm: number | null;
  chest_cm: number | null;
  /** Kukovi — kod žena potrebni (uz vrat i struk) za procjenu % tjelesne masti. */
  hips_cm: number | null;
  biceps_cm: number | null;
  thigh_cm: number | null;
  photo_front: string | null;
  photo_side: string | null;
  photo_back: string | null;
  created_at: string;
}

export const MEASUREMENT_FIELDS = ['waist_cm', 'chest_cm', 'hips_cm', 'biceps_cm', 'thigh_cm', 'neck_cm'] as const;
export type MeasurementField = (typeof MEASUREMENT_FIELDS)[number];

export const MEASUREMENT_LABEL: Record<MeasurementField, string> = {
  waist_cm: 'Struk',
  chest_cm: 'Grudi',
  hips_cm: 'Kukovi',
  biceps_cm: 'Bicepsi',
  thigh_cm: 'Bedra',
  neck_cm: 'Vrat',
};

/**
 * Preferirana količina/volumen hrane kod istog kalorijskog i proteinskog cilja — ne mijenja
 * brojke, samo bira namirnice manje/veće energetske gustoće (i više/manje vlakana) tako da
 * obrok djeluje manje ili više zasitno po istom broju kalorija (vidi "volumetrics" pristup,
 * Rolls i sur. — sitost ovisi puno o volumenu/vlaknima/vodi u hrani, ne samo o kalorijama).
 */
export const FOOD_VOLUME_LEVELS = ['malo', 'srednje', 'puno'] as const;
export type FoodVolumeLevel = (typeof FOOD_VOLUME_LEVELS)[number];

export const FOOD_VOLUME_LABEL: Record<FoodVolumeLevel, string> = {
  malo: 'Malo (gušći, kompaktniji obroci)',
  srednje: 'Srednje (uobičajeno)',
  puno: 'Puno (veliki, zasitni obroci)',
};

/**
 * 14 EU-standardiziranih alergena (Uredba 1169/2011) — jedine stavke koje imaju smisla kao TVRDA,
 * bezuvjetna zabrana (0 tolerancije), za razliku od običnog "ne volim" koje ide kroz slobodan
 * tekst. "keywords" su sinonimi/izvedenice po kojima se sastojak iz AI plana prepoznaje kao taj
 * alergen (npr. "mliječni proizvodi" mora uhvatiti i "sir"/"jogurt"/"vrhnje", ne samo "mlijeko") —
 * vidi findMatchedAllergens u lib/allergens.ts, koja uspoređuje normalizirano (bez dijakritika).
 */
export interface Allergen {
  id: string;
  label: string;
  keywords: string[];
}

export const ALLERGENS: Allergen[] = [
  {
    id: 'gluten',
    label: 'Gluten (pšenica, raž, ječam, zob)',
    keywords: [
      'gluten', 'psenica', 'pšenica', 'raz', 'raž', 'jecam', 'ječam', 'zob', 'zobene', 'brasno',
      'brašno', 'kruh', 'pecivo', 'peciva', 'tjestenina', 'tjestenine', 'griz', 'kuskus', 'bulgur',
      'panko', 'pivo', 'slad', 'kifl', 'tortilj', 'palacink', 'tijesto',
    ],
  },
  {
    id: 'rakovi',
    label: 'Rakovi (škampi, jastog, rakovice)',
    keywords: ['skamp', 'škamp', 'jastog', 'rakovic', 'rakov', 'kozic'],
  },
  {
    id: 'jaja',
    label: 'Jaja',
    keywords: ['jaje', 'jaja', 'jajet', 'zumanjak', 'žumanjak', 'bjelanjak', 'majonez', 'kajgana', 'omlet'],
  },
  {
    id: 'riba',
    label: 'Riba',
    keywords: [
      'riba', 'ribe', 'ribl', 'losos', 'tuna', 'oslic', 'oslić', 'bakalar', 'srdel', 'incun',
      'inćun', 'skusa', 'skuša', 'pastrv', 'brancin', 'orada', 'sardin',
    ],
  },
  {
    id: 'kikiriki',
    label: 'Kikiriki',
    keywords: ['kikiriki', 'arasid', 'arašid', 'kikirikij'],
  },
  {
    id: 'soja',
    label: 'Soja',
    keywords: ['soja', 'sojin', 'sojino', 'tofu', 'edamame', 'miso', 'tempeh'],
  },
  {
    id: 'mlijecni',
    label: 'Mliječni proizvodi (laktoza)',
    keywords: [
      'mlijek', 'mlijecn', 'mliječn', 'sir', 'sirom', 'jogurt', 'vrhnj', 'maslac', 'skut', 'kajmak',
      'pavlak', 'kefir', 'surutk', 'kazein', 'mlacenic', 'mlaćenic', 'mascarpone', 'mozzarella',
      'parmezan', 'ricotta',
    ],
  },
  {
    id: 'orasasti',
    label: 'Orašasti plodovi (bademi, lješnjaci, orasi...)',
    keywords: [
      'orasast', 'orašast', 'badem', 'ljesnjak', 'lješnjak', 'oras', 'oraš', 'indijski oras',
      'pekan', 'brazilski oras', 'pistacij', 'makadamij',
    ],
  },
  {
    id: 'celer',
    label: 'Celer',
    keywords: ['celer'],
  },
  {
    id: 'gorusica',
    label: 'Gorušica (senf)',
    keywords: ['gorusic', 'gorušic', 'senf', 'slacic', 'slačic'],
  },
  {
    id: 'sezam',
    label: 'Sezam',
    keywords: ['sezam', 'sesam', 'tahini'],
  },
  {
    id: 'sulfiti',
    label: 'Sulfiti (sumporni dioksid)',
    keywords: ['sulfit', 'sumporni dioksid', 'suho voce', 'suho voće'],
  },
  {
    id: 'lupina',
    label: 'Lupina',
    keywords: ['lupin'],
  },
  {
    id: 'mekusci',
    label: 'Mekušci (dagnje, kamenice, lignje, hobotnica...)',
    keywords: ['mekusc', 'mekušc', 'dagnj', 'kamenic', 'lignj', 'hobotnic', 'sipa', 'sipe', 'puz', 'puž'],
  },
  {
    id: 'rajcica',
    label: 'Rajčica',
    keywords: ['rajcic', 'paradajz', 'pelat', 'pasat', 'kecap', 'ketchup'],
  },
];

/**
 * Tjedni budžet za namirnice — korisnik unosi tjedno ili mjesečno, interno se uvijek svodi na
 * tjedno (WEEKS_PER_MONTH = prosječan broj tjedana u mjesecu) jer se plan obroka generira po
 * tjednu (vidi weeklyPlanCost u mealPlanAi.ts).
 */
export const BUDGET_PERIODS = ['tjedno', 'mjesecno'] as const;
export type BudgetPeriod = (typeof BUDGET_PERIODS)[number];

export const BUDGET_PERIOD_LABEL: Record<BudgetPeriod, string> = {
  tjedno: 'Tjedno',
  mjesecno: 'Mjesečno',
};

export const WEEKS_PER_MONTH = 4.345;

export function toWeeklyBudgetEur(period: BudgetPeriod, amount: number): number {
  return period === 'mjesecno' ? amount / WEEKS_PER_MONTH : amount;
}

/**
 * Odjeli čije namirnice uglavnom imaju dug rok trajanja ili se dobro zamrzavaju (meso/riba,
 * smrznuto, suha roba/konzerve) — za te odjele ima smisla kupiti odjednom zalihu za cijeli
 * mjesec (jeftinije na veliko) umjesto svaki tjedan. Ostali odjeli (voće/povrće, mliječno/jaja,
 * pekara) su kvarljivi i kupuju se tjedno po tekućem planu.
 */
export const FREEZABLE_DEPARTMENTS: StoreDepartment[] = ['mesnica_riba', 'smrznuto', 'suha_roba'];

export function isFreezableDepartment(department: StoreDepartment): boolean {
  return FREEZABLE_DEPARTMENTS.includes(department);
}

/**
 * Pokuša iz tjedne količine (npr. "1.5 kg", "6 kom") izvesti okvirnu mjesečnu količinu
 * (pomnoženu s WEEKS_PER_MONTH), zadržavajući jedinicu. Ako format nije prepoznat (nema brojke
 * na početku), vraća izvornu količinu s napomenom o množitelju — ne izmišlja broj.
 */
export function scaleQtyToMonthly(weeklyQty: string): string {
  const match = weeklyQty.match(/^(\d+(?:[.,]\d+)?)\s*(.*)$/);
  if (!match) return `${weeklyQty} (× ~${WEEKS_PER_MONTH.toFixed(1)} za mjesec)`;
  const amount = parseFloat(match[1].replace(',', '.'));
  const unit = match[2];
  const monthly = amount * WEEKS_PER_MONTH;
  const formatted = monthly >= 10 ? monthly.toFixed(0) : monthly.toFixed(1);
  return `${formatted}${unit ? ` ${unit}` : ''}`;
}

export type MealType = 'dorucak' | 'rucak' | 'vecera' | 'uzina';
export type StoreDepartment =
  | 'voce_povrce'
  | 'mesnica_riba'
  | 'mljecni_jaja'
  | 'pekara'
  | 'suha_roba'
  | 'smrznuto'
  | 'ostalo';

export interface PlannedIngredient {
  name: string;
  qty: string;
  department: StoreDepartment;
}

export interface PlannedMeal {
  type: MealType;
  name: string;
  calories: number;
  protein_g: number;
  fat_g: number;
  /** Procijenjena ukupna masa cijelog obroka u gramima (zbroj svih sastojaka) — koristi se za
   * provjeru energetske gustoće (vidi FOOD_VOLUME_MAX_DENSITY u mealPlanAi.ts), ne samo brojke. */
  total_weight_g: number;
  ingredients: PlannedIngredient[];
  /** Kratke upute za pripremu korak po korak (hrvatski) — prikazuje se korisniku uz sastojke. */
  recipe: string;
}

export interface PlannedDay {
  day_offset: number; // 0 = ponedjeljak ... 6 = nedjelja
  meals: PlannedMeal[];
}

export interface ShoppingListItem {
  name: string;
  /**
   * Procijenjena cijena ZA UKUPNU KOLIČINU ovog sastojka za cijeli tjedan (hrvatske cijene,
   * Konzum/Lidl/Kaufland/Spar) — AI-ova procjena, ne stvarna cijena. Namjerno je cijena vezana
   * uz zbirnu listu za kupovinu, a ne uz svaki obrok posebno: isti sastojak (npr. riža, ulje,
   * začini) se inače koristi u više obroka kroz tjedan, pa bi procjena po obroku brojila istu
   * kupljenu namirnicu više puta i sustavno napuhala tjedni trošak (vidi weeklyPlanCost).
   */
  estimated_price_eur: number;
  /** Ukupna količina ovog sastojka za cijeli tjedan (npr. "1.5 kg", "6 kom"), spojena iz svih
   * obroka u kojima se koristi. */
  qty: string;
}

export interface ShoppingListGroup {
  department: StoreDepartment;
  items: ShoppingListItem[];
}

export interface MealPlanData {
  days: PlannedDay[];
  shopping_list: ShoppingListGroup[];
}

export interface MealPlan {
  id: number;
  week_start: string;
  data: MealPlanData;
  created_at: string;
}

/**
 * Stvarna namirnica koju je korisnik kupio (npr. na veliko u Metrou/Staniću) i ručno upisao —
 * količina i cijena su stvarne, ne AI procjena. Koristi se dvojako: (1) AI pri generiranju plana
 * dobije uvid što je već na zalihi pa to prioritetno koristi umjesto da predlaže novu kupovinu
 * istog (vidi pantryContext u mealPlanAi.ts), (2) zbroj cijena ovog mjeseca se oduzima od
 * mjesečnog budžeta za namirnice da korisnik vidi koliko mu je još ostalo. Namjerno NEMA
 * automatskog oduzimanja količine kad se obrok "pojede" — slobodan tekst AI-generiranih naziva
 * sastojaka (različit iz tjedna u tjedan) se ne može pouzdano uparivati, pa bi automatsko
 * smanjivanje količine često bilo pogrešno; korisnik ručno upravlja zalihom.
 */
export interface PantryItem {
  id: number;
  name: string;
  qty: string;
  price_eur: number;
  purchased_date: string;
  created_at: string;
}

export const MEAL_TYPE_LABEL: Record<MealType, string> = {
  dorucak: 'Doručak',
  rucak: 'Ručak',
  vecera: 'Večera',
  uzina: 'Užina',
};

export const DEPARTMENT_LABEL: Record<StoreDepartment, string> = {
  voce_povrce: 'Voće i povrće',
  mesnica_riba: 'Mesnica i riba',
  mljecni_jaja: 'Mliječni proizvodi i jaja',
  pekara: 'Pekara',
  suha_roba: 'Suha roba i konzerve',
  smrznuto: 'Smrznuto',
  ostalo: 'Ostalo',
};

export const DAY_LABEL_HR = ['Ponedjeljak', 'Utorak', 'Srijeda', 'Četvrtak', 'Petak', 'Subota', 'Nedjelja'];

export const KITCHEN_EQUIPMENT = [
  'stednjak',
  'pecnica',
  'air_fryer',
  'mikrovalna',
  'rostilj',
  'blender',
] as const;
export type KitchenEquipment = (typeof KITCHEN_EQUIPMENT)[number];

export const KITCHEN_EQUIPMENT_LABEL: Record<KitchenEquipment, string> = {
  stednjak: 'Štednjak',
  pecnica: 'Pećnica',
  air_fryer: 'Air fryer',
  mikrovalna: 'Mikrovalna',
  rostilj: 'Roštilj',
  blender: 'Blender',
};
