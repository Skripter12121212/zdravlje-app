export type Sex = 'muski' | 'zenski';
export type Goal = 'mrsavljenje' | 'misicna_masa' | 'oboje';
export type Location = 'teretana' | 'kuca';

export interface Profile {
  id: 1;
  age: number;
  height_cm: number;
  weight_kg: number;
  sex: Sex;
  goal: Goal;
  location: Location;
  days_per_week: number;
  target_weight_kg: number | null;
  target_date: string | null;
  calorie_target: number;
  protein_target_g: number;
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
  type: MealType;
  created_at: string;
}

export interface Exercise {
  id: number;
  name: string;
  muscle_group: string;
  min_reps: number;
  max_reps: number;
  increment_kg: number;
  is_custom: 0 | 1;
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

export interface CheckIn {
  id: number;
  date: string;
  weight_kg: number;
  waist_cm: number | null;
  photo_front: string | null;
  photo_side: string | null;
  photo_back: string | null;
  created_at: string;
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
