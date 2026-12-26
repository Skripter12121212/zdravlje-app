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
}

export interface PlannedDay {
  day_offset: number; // 0 = ponedjeljak ... 6 = nedjelja
  meals: PlannedMeal[];
}

export interface ShoppingListGroup {
  department: StoreDepartment;
  items: string[];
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
