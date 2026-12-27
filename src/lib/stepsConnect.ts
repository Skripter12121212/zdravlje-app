import type { SQLiteDatabase } from 'expo-sqlite';
import { aggregateRecord, getSdkStatus, initialize, requestPermission, SdkAvailabilityStatus } from 'react-native-health-connect';
import { getSetting } from '@/db/queries';

/** Je li Health Connect (Android framework ili Play Store aplikacija) dostupan na ovom uređaju. */
export async function isHealthConnectAvailable(): Promise<boolean> {
  try {
    const status = await getSdkStatus();
    return status === SdkAvailabilityStatus.SDK_AVAILABLE;
  } catch {
    return false;
  }
}

/**
 * Traži dozvolu za čitanje koraka (npr. iz Samsung Health preko Health Connecta). Uz 'Steps' traži
 * i 'ReadHealthDataHistory' - bez nje Health Connect vraća samo podatke zabilježene NAKON ovog
 * trenutka, ne i povijesne (npr. korake od jutros prije spajanja).
 */
export async function connectHealthConnectSteps(): Promise<boolean> {
  try {
    const initialized = await initialize();
    if (!initialized) return false;
    const granted = await requestPermission([
      { accessType: 'read', recordType: 'Steps' },
      { accessType: 'read', recordType: 'ReadHealthDataHistory' },
    ]);
    return granted.some((p) => p.recordType === 'Steps');
  } catch {
    return false;
  }
}

/** Broj koraka od ponoći (lokalno) do sad. `null` znači da čitanje nije uspjelo (nema dozvole, greška...). */
export async function getTodaySteps(): Promise<number | null> {
  try {
    await initialize();
    const now = new Date();
    const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const result = await aggregateRecord({
      recordType: 'Steps',
      timeRangeFilter: {
        operator: 'between',
        startTime: midnight.toISOString(),
        endTime: now.toISOString(),
      },
    });
    return result.COUNT_TOTAL ?? 0;
  } catch {
    return null;
  }
}

/**
 * Prosječan dnevni broj koraka u zadnjih `days` PUNIH dana (bez današnjeg, nepotpunog dana —
 * inače bi prosjek bio umjetno nizak dok dan još traje). Vraća null ako čitanje ne uspije ili
 * nema nikakvih podataka (npr. Health Connect tek povezan, još ništa nije sinkronizirano) — u tom
 * slučaju izračun kalorija treba pasti natrag na ručnu razinu aktivnosti, ne na "0 koraka".
 */
export async function getAverageDailySteps(days = 7): Promise<number | null> {
  try {
    await initialize();
    const now = new Date();
    const todayMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startMidnight = new Date(todayMidnight);
    startMidnight.setDate(startMidnight.getDate() - days);
    const result = await aggregateRecord({
      recordType: 'Steps',
      timeRangeFilter: {
        operator: 'between',
        startTime: startMidnight.toISOString(),
        endTime: todayMidnight.toISOString(),
      },
    });
    const total = result.COUNT_TOTAL ?? 0;
    return total > 0 ? Math.round(total / days) : null;
  } catch {
    return null;
  }
}

/**
 * Prosječni dnevni koraci za izračun kalorija (calc.ts), samo ako je korisnik povezao Health
 * Connect u Profil > Trening — inače null, pa calculateTargets koristi ručnu razinu aktivnosti.
 */
export async function getAvgDailyStepsForCalc(db: SQLiteDatabase): Promise<number | null> {
  const enabled = await getSetting(db, 'health_connect_enabled');
  if (enabled !== '1') return null;
  return getAverageDailySteps();
}
