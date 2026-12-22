/**
 * Jedna noć potpune deprivacije sna mjerljivo smanjuje sintezu mišićnih proteina (~18%) i
 * testosteron (~24%), uz porast kortizola (~21%) — kontrolirane studije na ljudima. Kronična
 * restrikcija sna u kalorijskom deficitu povezana je s većim gubitkom nemasne mase (vojni
 * podaci, confounded). 7-9h je opća preporuka za odrasle; upozorenje se javlja samo kad je
 * korisnik STVARNO u deficitu i STVARNO ispod praga kroz zadnjih 7 dana — ne generički tekst.
 */
export const SLEEP_WARNING_THRESHOLD_HOURS = 6;

export function shouldWarnAboutSleep(avgHoursLast7Days: number | null, isInDeficit: boolean): boolean {
  return isInDeficit && avgHoursLast7Days !== null && avgHoursLast7Days < SLEEP_WARNING_THRESHOLD_HOURS;
}
