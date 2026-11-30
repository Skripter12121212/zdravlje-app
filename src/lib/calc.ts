import type { Goal, Location, Sex } from './types';

export interface CalorieInput {
  age: number;
  height_cm: number;
  weight_kg: number;
  sex: Sex;
  goal: Goal;
  days_per_week: number;
}

export interface CalorieResult {
  bmr: number;
  tdee: number;
  calorie_target: number;
  protein_target_g: number;
}

/** Mifflin-St Jeor */
export function calculateBmr({ age, height_cm, weight_kg, sex }: CalorieInput): number {
  const base = 10 * weight_kg + 6.25 * height_cm - 5 * age;
  return sex === 'muski' ? base + 5 : base - 161;
}

function activityFactor(daysPerWeek: number): number {
  if (daysPerWeek <= 1) return 1.2;
  if (daysPerWeek <= 3) return 1.375;
  if (daysPerWeek <= 5) return 1.55;
  return 1.725;
}

function proteinPerKg(goal: Goal): number {
  if (goal === 'mrsavljenje') return 2.2;
  if (goal === 'misicna_masa') return 1.8;
  return 2.0;
}

export function calculateTargets(input: CalorieInput): CalorieResult {
  const bmr = calculateBmr(input);
  const tdee = bmr * activityFactor(input.days_per_week);

  let calorie_target = tdee;
  if (input.goal === 'mrsavljenje') calorie_target = tdee - 450;
  else if (input.goal === 'misicna_masa') calorie_target = tdee + 250;
  else calorie_target = tdee - 100;

  const protein_target_g = input.weight_kg * proteinPerKg(input.goal);

  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    calorie_target: Math.round(calorie_target),
    protein_target_g: Math.round(protein_target_g),
  };
}

export function waterGoalMl(weight_kg: number): number {
  return Math.round((weight_kg * 35) / 50) * 50;
}

export const LOCATION_LABEL: Record<Location, string> = {
  teretana: 'Teretana',
  kuca: 'Kod kuće',
};

export const GOAL_LABEL: Record<Goal, string> = {
  mrsavljenje: 'Mršavljenje',
  misicna_masa: 'Mišićna masa',
  oboje: 'Oboje (rekompozicija)',
};

export const SEX_LABEL: Record<Sex, string> = {
  muski: 'Muško',
  zenski: 'Žensko',
};
