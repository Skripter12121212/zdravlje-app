import { aggregateRecord, initialize, requestPermission } from 'react-native-health-connect';

/**
 * Traži dozvolu za čitanje spavanja (npr. iz Samsung Health preko Health Connecta). Uz
 * 'SleepSession' traži i 'ReadHealthDataHistory' - bez nje Health Connect vraća samo podatke
 * zabilježene NAKON ovog trenutka, ne i povijesne (npr. sinoćnje spavanje prije spajanja).
 */
export async function connectHealthConnectSleep(): Promise<boolean> {
  try {
    const initialized = await initialize();
    if (!initialized) return false;
    const granted = await requestPermission([
      { accessType: 'read', recordType: 'SleepSession' },
      { accessType: 'read', recordType: 'ReadHealthDataHistory' },
    ]);
    return granted.some((p) => p.recordType === 'SleepSession');
  } catch {
    return false;
  }
}

/**
 * Trajanje zadnjeg sna u minutama. Prozor je zadnja 24h do podneva (ili do sad, ako je još
 * prijepodne) - dovoljno širok da obuhvati cijelu noć (uključujući kasnije odlaske na spavanje),
 * ali ne i prethodnu noć. `null` znači da čitanje nije uspjelo ili nema podataka za taj prozor.
 */
export async function getLastNightSleepMinutes(): Promise<number | null> {
  try {
    await initialize();
    const now = new Date();
    const todayNoon = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0, 0);
    const windowEnd = now < todayNoon ? now : todayNoon;
    const windowStart = new Date(windowEnd);
    windowStart.setDate(windowStart.getDate() - 1);
    const result = await aggregateRecord({
      recordType: 'SleepSession',
      timeRangeFilter: {
        operator: 'between',
        startTime: windowStart.toISOString(),
        endTime: windowEnd.toISOString(),
      },
    });
    const totalSeconds = result.SLEEP_DURATION_TOTAL ?? 0;
    return totalSeconds > 0 ? Math.round(totalSeconds / 60) : null;
  } catch {
    return null;
  }
}
