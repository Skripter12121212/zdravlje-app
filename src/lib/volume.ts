/**
 * Preporučeni tjedni raspon radnih serija po mišićnoj skupini za optimalan napredak
 * (Schoenfeld 2017 meta-analiza — ≥9 serija/tjedno dalo više rasta; praktičarski konsenzus o
 * padajućim prinosima iznad ~16-20 serija/tjedno kod rekreativaca). Nije striktno dokazano RCT-om
 * na ovim točnim brojevima, ali je razumna i sigurna zona.
 */
export const WEEKLY_VOLUME_MIN = 10;
export const WEEKLY_VOLUME_MAX = 16;

export type VolumeStatus = 'ispod' | 'optimalno' | 'iznad';

export function volumeStatus(sets: number): VolumeStatus {
  if (sets < WEEKLY_VOLUME_MIN) return 'ispod';
  if (sets > WEEKLY_VOLUME_MAX) return 'iznad';
  return 'optimalno';
}

export const VOLUME_STATUS_LABEL: Record<VolumeStatus, string> = {
  ispod: 'ispod optimalne zone — dodaj još serija',
  optimalno: 'optimalna zona ✓',
  iznad: 'iznad optimalne zone (dovoljno, pazi na oporavak)',
};
