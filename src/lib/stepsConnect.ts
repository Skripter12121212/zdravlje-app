import { aggregateRecord, getSdkStatus, initialize, requestPermission, SdkAvailabilityStatus } from 'react-native-health-connect';

/** Je li Health Connect (Android framework ili Play Store aplikacija) dostupan na ovom uređaju. */
export async function isHealthConnectAvailable(): Promise<boolean> {
  try {
    const status = await getSdkStatus();
    return status === SdkAvailabilityStatus.SDK_AVAILABLE;
  } catch {
    return false;
  }
}

/** Traži dozvolu za čitanje koraka (npr. iz Samsung Health preko Health Connecta). */
export async function connectHealthConnectSteps(): Promise<boolean> {
  try {
    const initialized = await initialize();
    if (!initialized) return false;
    const granted = await requestPermission([{ accessType: 'read', recordType: 'Steps' }]);
    return granted.some((p) => p.recordType === 'Steps');
  } catch {
    return false;
  }
}

/** Broj koraka od ponoći (lokalno) do sad. `null` znači da čitanje nije uspjelo (nema dozvole, greška...). */
export async function getTodaySteps(): Promise<number | null> {
  try {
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
