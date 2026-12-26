import { daysBetween } from '@/lib/date';

/**
 * Diet break nakon dužeg deficita ima mješovitu/slabu evidenciju (neke meta-analize vide mali
 * benefit na metaboličku stopu, kontrolirane studije na treniranim osobama ne pokazuju jasnu
 * razliku u tjelesnom sastavu) — nije čvrsto dokazano da pomaže, ali barem ne šteti i daje
 * psihološki predah od dugog deficita. ~8-10 tjedana je razuman prag prije prijedloga.
 */
export const DEFICIT_WEEKS_BEFORE_BREAK = 9;
export const DIET_BREAK_WEEKS = 1;

export function weeksInDeficit(deficitStartDate: string | null, today: string): number {
  if (!deficitStartDate) return 0;
  return Math.floor(daysBetween(deficitStartDate, today) / 7);
}

export function isDietBreakWeek(dietBreakWeekStart: string | null, weekStart: string): boolean {
  return !!dietBreakWeekStart && dietBreakWeekStart === weekStart;
}
