import type { Goal, Location, Sex } from './types';

export interface CalorieInput {
  age: number;
  height_cm: number;
  weight_kg: number;
  sex: Sex;
  goal: Goal;
  days_per_week: number;
  target_weight_kg?: number | null;
  target_date?: string | null;
  /** Stvarna tjedna količina treninga u minutama (zbroj po danima); ako nije poznata, procjenjuje se iz days_per_week. */
  weekly_training_minutes?: number;
}

export interface CalorieResult {
  bmr: number;
  tdee: number;
  calorie_target: number;
  protein_target_g: number;
  /** Tjedna stopa promjene kilaže potrebna za zadani rok (kg/tjedan), ako je rok zadan. */
  weekly_rate_kg: number | null;
  /** Je li traženi rok prebrz/nerealan prema sigurnosnim granicama. */
  unsafe_deadline: boolean;
  /** Najraniji realan datum uz sigurnu stopu, ako je zadani rok nerealan. */
  realistic_date: string | null;
}

/** Približna energetska gustoća promjene tjelesne mase. */
const KCAL_PER_KG = 7700;

/** Sigurna gornja granica tjedne promjene kilaže, kao % trenutne tjelesne mase. */
function safeWeeklyPct(losing: boolean): number {
  return losing ? 1.0 : 0.5;
}

/** Mifflin-St Jeor */
export function calculateBmr({ age, height_cm, weight_kg, sex }: CalorieInput): number {
  const base = 10 * weight_kg + 6.25 * height_cm - 5 * age;
  return sex === 'muski' ? base + 5 : base - 161;
}

/**
 * Faktor aktivnosti prema stvarnoj tjednoj količini treninga (u minutama), a ne samo broju dana -
 * dulji i/ili učestaliji treninzi dižu potrošnju, pa i dozvoljeni unos kalorija.
 */
function activityFactor(weeklyTrainingMinutes: number): number {
  if (weeklyTrainingMinutes <= 60) return 1.2;
  if (weeklyTrainingMinutes <= 180) return 1.375;
  if (weeklyTrainingMinutes <= 270) return 1.55;
  if (weeklyTrainingMinutes <= 450) return 1.725;
  return 1.9;
}

function proteinPerKg(goal: Goal): number {
  if (goal === 'mrsavljenje') return 2.2;
  if (goal === 'misicna_masa') return 1.8;
  return 2.0;
}

export function calculateTargets(input: CalorieInput): CalorieResult {
  const bmr = calculateBmr(input);
  const weeklyTrainingMinutes = input.weekly_training_minutes ?? input.days_per_week * 45;
  const tdee = bmr * activityFactor(weeklyTrainingMinutes);

  const protein_target_g = input.weight_kg * proteinPerKg(input.goal);

  if (input.target_weight_kg && input.target_date) {
    const deadline = calculateDeadlineCalories(input, tdee);
    return {
      bmr: Math.round(bmr),
      tdee: Math.round(tdee),
      calorie_target: Math.round(deadline.calorie_target),
      protein_target_g: Math.round(protein_target_g),
      weekly_rate_kg: deadline.weekly_rate_kg,
      unsafe_deadline: deadline.unsafe_deadline,
      realistic_date: deadline.realistic_date,
    };
  }

  let calorie_target = tdee;
  if (input.goal === 'mrsavljenje') calorie_target = tdee - 450;
  else if (input.goal === 'misicna_masa') calorie_target = tdee + 250;
  else calorie_target = tdee - 100;

  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    calorie_target: Math.round(calorie_target),
    protein_target_g: Math.round(protein_target_g),
    weekly_rate_kg: null,
    unsafe_deadline: false,
    realistic_date: null,
  };
}

interface DeadlineResult {
  calorie_target: number;
  weekly_rate_kg: number;
  unsafe_deadline: boolean;
  realistic_date: string | null;
}

function calculateDeadlineCalories(input: CalorieInput, tdee: number): DeadlineResult {
  const targetWeight = input.target_weight_kg!;
  const targetDate = new Date(`${input.target_date}T00:00:00`);
  const today = new Date();
  const msPerWeek = 7 * 24 * 60 * 60 * 1000;
  const weeksAvailable = Math.max((targetDate.getTime() - today.getTime()) / msPerWeek, 0.1);

  const weightDeltaKg = targetWeight - input.weight_kg;
  const losing = weightDeltaKg < 0;
  const requestedWeeklyKg = weightDeltaKg / weeksAvailable;
  const requestedWeeklyPct = (Math.abs(requestedWeeklyKg) / input.weight_kg) * 100;

  const maxSafePct = safeWeeklyPct(losing);
  const unsafe_deadline = requestedWeeklyPct > maxSafePct;

  const appliedWeeklyKg = unsafe_deadline
    ? (losing ? -1 : 1) * (maxSafePct / 100) * input.weight_kg
    : requestedWeeklyKg;

  const dailyKcalDelta = (appliedWeeklyKg * KCAL_PER_KG) / 7;
  const calorie_target = tdee + dailyKcalDelta;

  let realistic_date: string | null = null;
  if (unsafe_deadline && appliedWeeklyKg !== 0) {
    const realisticWeeks = Math.abs(weightDeltaKg / appliedWeeklyKg);
    const realisticMs = today.getTime() + realisticWeeks * msPerWeek;
    realistic_date = new Date(realisticMs).toISOString().slice(0, 10);
  }

  return {
    calorie_target,
    weekly_rate_kg: Math.round(appliedWeeklyKg * 100) / 100,
    unsafe_deadline,
    realistic_date,
  };
}

/**
 * Preporučen tjedni cardio cilj u minutama prema cilju. Opće zdravstvene smjernice (WHO/ACSM)
 * traže barem 150 min umjerenog cardia tjedno; kod mršavljenja veća količina (oko 200 min) daje
 * bolje rezultate jer diže tjedni energetski deficit, dok kod čiste izgradnje mišićne mase
 * prevelik cardio smeta oporavku i napretku u snazi (interferencijski efekt), pa se drži na
 * minimumu dovoljnom za zdravlje srca.
 */
export function cardioGoalMinutes(goal: Goal): number {
  if (goal === 'mrsavljenje') return 200;
  if (goal === 'misicna_masa') return 90;
  return 150;
}

export function waterGoalMl(weight_kg: number, creatineEnabled = false): number {
  const base = Math.round((weight_kg * 35) / 50) * 50;
  return creatineEnabled ? base + 500 : base;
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
