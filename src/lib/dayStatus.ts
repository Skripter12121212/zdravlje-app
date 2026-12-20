import type { DaySummary } from '@/db/queries';
import { waterGoalMl } from '@/lib/calc';
import { todayStr } from '@/lib/date';
import { getDayType } from '@/lib/split';
import type { Profile } from '@/lib/types';

export type DayStatus = 'none' | 'empty' | 'partial' | 'full';

/** Boja dana u kalendaru: 'none' za danas/buduće dane (ne boji se), inače prema ispunjenosti ciljeva. */
export function getDayStatus(
  dateStr: string,
  profile: Profile,
  summary: DaySummary | undefined
): DayStatus {
  if (dateStr >= todayStr()) return 'none';
  if (!summary) return 'empty';

  const hasAnyActivity = summary.calories > 0 || summary.protein_g > 0 || summary.water_ml > 0 || summary.workout;
  if (!hasAnyActivity) return 'empty';

  const waterGoal = waterGoalMl(profile.weight_kg);
  const calOk = summary.calories >= profile.calorie_target * 0.85 && summary.calories <= profile.calorie_target * 1.15;
  const proteinOk = summary.protein_g >= profile.protein_target_g * 0.9;
  const waterOk = summary.water_ml >= waterGoal;
  const dayType = getDayType(profile.days_per_week, dateStr);
  const workoutOk = dayType === 'odmor' || summary.workout;

  return calOk && proteinOk && waterOk && workoutOk ? 'full' : 'partial';
}
