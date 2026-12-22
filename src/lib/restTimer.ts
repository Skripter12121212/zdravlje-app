import type { Exercise } from '@/lib/types';

/**
 * Preporučeno vrijeme odmora između serija (2024 Bayesian meta-analiza, Schoenfeld i sur. —
 * mali ali realan hipertrofijski benefit >60s odmora; NSCA preporuka 30-90s hipertrofija,
 * 2-3min snaga/složene vježbe): složene vježbe idu prema gornjoj granici (teži teret, više
 * umora po seriji), izolacijske prema donjoj.
 */
export function recommendedRestSeconds(exercise: Exercise): number {
  return exercise.is_compound === 1 ? 150 : 90;
}

export function formatRestTime(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}
