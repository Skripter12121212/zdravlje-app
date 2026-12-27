import type { CardioType, DailyActivityLevel, Goal, Location, Sex } from './types';

export interface CalorieInput {
  age: number;
  height_cm: number;
  weight_kg: number;
  sex: Sex;
  goal: Goal;
  days_per_week: number;
  target_weight_kg?: number | null;
  target_date?: string | null;
  /** Svakodnevna aktivnost NEZAVISNO od treninga (posao, kretanje tijekom dana) — koristi se SAMO ako avg_daily_steps nije poznat. */
  daily_activity_level?: DailyActivityLevel;
  /**
   * Prosječni stvarni dnevni koraci (Health Connect, zadnjih ~7 dana) — kad je poznat, zamjenjuje
   * daily_activity_level kao preciznija, individualna procjena NEAT-a umjesto gruba 3-stupanjska
   * procjena (vidi stepsKcalPerDay ispod).
   */
  avg_daily_steps?: number | null;
  /** Planirane minute treninga snage tjedno; ako nisu poznate, procjenjuje se iz days_per_week. */
  weekly_strength_minutes?: number;
  /** Odrađeni cardio unosi u promatranom razdoblju (za preciznu procjenu potrošnje po MET-u). */
  weekly_cardio_sessions?: { type: CardioType; duration_minutes: number }[];
  /**
   * Ručna korekcija TDEE-a (kcal/dan, +/-) iz stvarnog praćenja napretka (vidi calibrateMetabolism)
   * — ispravlja formulu prema stvarnom, individualnom metabolizmu kad se vidi da se ne poklapa.
   */
  metabolism_adjustment_kcal?: number;
  /**
   * Procijenjeni % tjelesne masti (vidi calculateBodyFatPercent) — kad je poznat, proteini se
   * računaju po nemasnoj masi (ISSN, preciznije) umjesto po ukupnoj kilaži.
   */
  body_fat_percent?: number | null;
}

export interface CalorieResult {
  bmr: number;
  tdee: number;
  calorie_target: number;
  protein_target_g: number;
  /** Minimalni dnevni cilj masti (g) — pod, ne strop (vidi FAT_TARGET_PER_KG). */
  fat_target_g: number;
  /** Tjedna stopa promjene kilaže potrebna za zadani rok (kg/tjedan), ako je rok zadan. */
  weekly_rate_kg: number | null;
  /** Je li traženi rok prebrz/nerealan prema sigurnosnim granicama. */
  unsafe_deadline: boolean;
  /** Najraniji realan datum uz sigurnu stopu, ako je zadani rok nerealan. */
  realistic_date: string | null;
}

/** Približna energetska gustoća promjene tjelesne mase. */
const KCAL_PER_KG = 7700;

/**
 * Tvrdi sigurnosni strop tjedne promjene kilaže, kao % trenutne tjelesne mase
 * (ACSM/zdravstvene smjernice) — primjenjuje se samo ako rok toliko zahtjeva, nikad kao zadani tempo.
 */
function maxSafeWeeklyPct(losing: boolean): number {
  return losing ? 1.0 : 0.5;
}

/**
 * Udobniji zadani tempo — i dalje odlučan napredak, ali ne na samoj sigurnosnoj granici, kako
 * deficit ne bi bio toliko strog da korisnik odustane od gladi. 0.7%/tjedan kod mršavljenja je
 * unutar raspona koji praktičari (npr. Helms/Aragon/Trexler pregledi) preporučaju kao održiv za
 * većinu ljudi uz očuvanje mišićne mase; 0.4% kod dobivanja mase ostaje blizu minimalnog
 * potrebnog viška kako bi se minimizirao nepotreban dobitak masti.
 */
function comfortableWeeklyPct(losing: boolean): number {
  return losing ? 0.7 : 0.4;
}

/**
 * Mifflin-St Jeor — najtočnija opće dostupna formula za BMR bez mjerenja tjelesnog sastava
 * (unutar 10% stvarne potrošnje kod ~82% ljudi prema validacijskim studijama).
 */
export function calculateBmr({ age, height_cm, weight_kg, sex }: CalorieInput): number {
  const base = 10 * weight_kg + 6.25 * height_cm - 5 * age;
  return sex === 'muski' ? base + 5 : base - 161;
}

/**
 * Multiplikator za SVAKODNEVNU aktivnost IZVAN treninga (NEAT — posao, kretanje, stajanje).
 * Namjerno je nizak (1.2-1.55) jer trening se računa posebno preko MET-a ispod — zbrajanje
 * punog "vrlo aktivnog" multiplikatora NA CIJELI BMR (stari pristup) duplo broji trening i
 * sustavno preuveličava potrošnju, pogotovo kod ljudi koji imaju sjedeći posao, a navečer
 * odrade sat-dva treninga.
 */
const NEAT_MULTIPLIER: Record<DailyActivityLevel, number> = {
  sjedeci: 1.2,
  umjereno: 1.35,
  aktivan: 1.55,
};

/**
 * Bazni množitelj kad se NEAT računa iz STVARNIH koraka (Health Connect, vidi avg_daily_steps)
 * umjesto ručne 3-stupanjske procjene iznad. Pokriva termički efekt hrane (TEF, ~10% unosa —
 * Westerterp 2004) i minimalnu aktivnost koju brojač koraka ne hvata (stajanje, fidgeting) — sâmo
 * hodanje se više ne procjenjuje grubo kroz ovaj množitelj, nego se računa odvojeno i precizno
 * ispod (stepsKcalPerDay) iz stvarnog broja koraka.
 */
const STEPS_BASE_MULTIPLIER = 1.1;

/**
 * kcal po koraku po kg tjelesne mase. Izvedeno istim MET pristupom kao CARDIO_MET iznad: normalno
 * hodanje ≈ 3.0 MET (Ainsworth i sur., Compendium of Physical Activities), uz referentnu kadencu
 * umjerenog hodanja ≈ 100 koraka/min (ACSM/CDC prag za "umjereni" intenzitet hoda) →
 * kcal/min = 3.0 * 3.5 * kg / 200, pa kcal/korak = (kcal/min) / 100 ≈ 0.000525 * kg.
 * Zaokruženo na 0.0005 kcal/kg po koraku — unutar raspona koji navodi i pedometrijska literatura
 * (Tudor-Locke & Bassett 2004: ~0.04-0.05 kcal/kg po 100 koraka).
 */
const STEP_KCAL_PER_KG = 0.0005;

/** Dodatna potrošnja (kcal/dan) od stvarno prohodanih koraka — vidi STEP_KCAL_PER_KG. */
function stepsKcalPerDay(avgDailySteps: number, weight_kg: number): number {
  return avgDailySteps * weight_kg * STEP_KCAL_PER_KG;
}

/**
 * MET (metabolički ekvivalent) vrijednosti iz Compendiuma tjelesnih aktivnosti (Ainsworth i sur.) —
 * 1 MET ≈ 1 kcal/kg/h. Trening snage uzima opću vrijednost za dizanje utega umjereno-visokog
 * intenziteta; cardio tipovi su razdvojeni jer MET varira dosta (hodanje vs trčanje).
 */
const STRENGTH_MET = 6.0;
const CARDIO_MET: Record<CardioType, number> = {
  hodanje: 3.5,
  trcanje: 8.0,
  bicikl: 7.0,
  veslanje: 7.0,
  intervalni: 8.5,
  ostalo: 6.0,
};

/** Dodatna potrošnja od vježbanja (kcal/dan), izračunata po MET-u iz stvarno planiranih/odrađenih minuta. */
function exerciseKcalPerDay(input: CalorieInput): number {
  const strengthMinutes = input.weekly_strength_minutes ?? input.days_per_week * 45;
  const strengthKcalWeek = STRENGTH_MET * input.weight_kg * (strengthMinutes / 60);

  const cardioKcalWeek = (input.weekly_cardio_sessions ?? []).reduce(
    (sum, s) => sum + CARDIO_MET[s.type] * input.weight_kg * (s.duration_minutes / 60),
    0
  );

  return (strengthKcalWeek + cardioKcalWeek) / 7;
}

/**
 * Proteini prema ISSN preporukama (Jäger i sur. 2017): 1.4-2.0 g/kg za izgradnju/održavanje
 * mišića, a 2.3-3.1 g/kg kod osoba koje treniraju snagu u kalorijskom deficitu (za očuvanje
 * mišićne mase). Vrijednosti ispod su postavljene unutar/blizu tog raspona bez oslanjanja na
 * % tjelesne masti koji aplikacija ne prikuplja.
 */
function proteinPerKg(goal: Goal): number {
  if (goal === 'mrsavljenje') return 2.2;
  if (goal === 'misicna_masa') return 1.8;
  return 2.0;
}

/**
 * Proteini po KG NEMASNE MASE (ne ukupne kilaže) — koristi se samo kad je poznat % tjelesne
 * masti. ISSN (Jäger i sur. 2017, pridruženi rad o dijetama) navodi 2.3-3.1 g/kg nemasne mase
 * dnevno za osobe koje treniraju snagu u kalorijskom deficitu, radi očuvanja mišićne mase —
 * ovdje se koristi sredina tog raspona. Za čistu izgradnju mase (surplus) taj specifični raspon
 * ne vrijedi (odnosi se na deficit), pa se za 'misicna_masa' zadržava postojeći izračun po
 * ukupnoj kilaži (proteinPerKg) bez obzira na % masti.
 */
function proteinPerKgLeanMass(goal: Goal): number {
  if (goal === 'mrsavljenje') return 2.7;
  return 2.4; // 'oboje' — rekompozicija je blaži deficit, malo niže od čistog mršavljenja
}

/**
 * Minimalni dnevni unos masti (g/kg tjelesne mase) — donja granica iz ISSN/kliničkih smjernica
 * (~0.5-1 g/kg, ovdje sredina raspona) radi hormonalnog zdravlja (testosteron, estrogen) i
 * apsorpcije vitamina topivih u mastima. Ovo je POD, ne cilj koji se strogo prati — ostatak
 * kalorija nakon proteina i ove minimalne masti ide slobodno u ugljikohidrate.
 */
const FAT_TARGET_PER_KG = 0.8;

/**
 * Procjena % tjelesne masti bez skupe opreme — US Navy metoda (Hodgdon & Beckett 1984), validirana
 * i u kliničkoj upotrebi. Muškarci: vrat + struk + visina. Žene trebaju i kukove. Mjere u cm.
 * Vraća null ako nedostaju potrebne mjere ili su fizički nemoguće (npr. struk <= vrat).
 */
export function calculateBodyFatPercent(input: {
  sex: Sex;
  height_cm: number;
  neck_cm: number | null | undefined;
  waist_cm: number | null | undefined;
  hips_cm: number | null | undefined;
}): number | null {
  const { sex, height_cm, neck_cm, waist_cm } = input;
  if (!neck_cm || !waist_cm || !height_cm) return null;

  if (sex === 'muski') {
    if (waist_cm <= neck_cm) return null;
    const bf =
      495 / (1.0324 - 0.19077 * Math.log10(waist_cm - neck_cm) + 0.15456 * Math.log10(height_cm)) - 450;
    return bf > 0 && bf < 70 ? Math.round(bf * 10) / 10 : null;
  }

  const hips_cm = input.hips_cm;
  if (!hips_cm || waist_cm + hips_cm <= neck_cm) return null;
  const bf =
    495 /
      (1.29579 - 0.35004 * Math.log10(waist_cm + hips_cm - neck_cm) + 0.221 * Math.log10(height_cm)) -
    450;
  return bf > 0 && bf < 70 ? Math.round(bf * 10) / 10 : null;
}

/**
 * Nikad ne ići ispod ove razine (kao % BMR-a) kod deficita — jedenje blizu ili ispod bazalne
 * potrošnje dulje vrijeme nosi rizik gubitka mišićne mase, usporavanja metabolizma i
 * nutritivnih manjkova. Sigurnosni minimum, neovisan o tome koliko je tjedna stopa "dopuštena".
 */
const MIN_CALORIE_MULTIPLIER_OF_BMR = 1.1;

export function calculateTargets(input: CalorieInput): CalorieResult {
  const bmr = calculateBmr(input);
  const tdee =
    input.avg_daily_steps != null
      ? bmr * STEPS_BASE_MULTIPLIER +
        stepsKcalPerDay(input.avg_daily_steps, input.weight_kg) +
        exerciseKcalPerDay(input) +
        (input.metabolism_adjustment_kcal ?? 0)
      : bmr * NEAT_MULTIPLIER[input.daily_activity_level ?? 'sjedeci'] +
        exerciseKcalPerDay(input) +
        (input.metabolism_adjustment_kcal ?? 0);

  // proteinPerKgLeanMass raspon (2.3-3.1 g/kg nemasne mase) vrijedi samo za deficit (vidi
  // dokumentaciju te funkcije) — kod 'misicna_masa' (surplus) uvijek se koristi proteinPerKg po
  // ukupnoj kilaži, bez obzira je li % masti poznat.
  const protein_target_g =
    input.goal !== 'misicna_masa' && input.body_fat_percent != null
      ? input.weight_kg * (1 - input.body_fat_percent / 100) * proteinPerKgLeanMass(input.goal)
      : input.weight_kg * proteinPerKg(input.goal);
  const minCalories = bmr * MIN_CALORIE_MULTIPLIER_OF_BMR;
  const fat_target_g = input.weight_kg * FAT_TARGET_PER_KG;

  if (input.target_weight_kg && input.target_date) {
    const deadline = calculateDeadlineCalories(input, tdee, minCalories);
    return {
      bmr: Math.round(bmr),
      tdee: Math.round(tdee),
      calorie_target: Math.round(deadline.calorie_target),
      protein_target_g: Math.round(protein_target_g),
      fat_target_g: Math.round(fat_target_g),
      weekly_rate_kg: deadline.weekly_rate_kg,
      unsafe_deadline: deadline.unsafe_deadline,
      realistic_date: deadline.realistic_date,
    };
  }

  // Tempo je % tjelesne mase (comfortableWeeklyPct), ne fiksan broj kcal — isti princip kao kod
  // zadanog roka ispod, inače bi lakšim osobama deficit bio prestrog, a težim preblag.
  // Rekompozicija ('oboje') cilja blaži deficit (pola uobičajenog tempa mršavljenja), jer je
  // svrha spor gubitak masti uz izgradnju/očuvanje mišića, ne maksimalna brzina mršavljenja.
  const losing = input.goal === 'mrsavljenje' || input.goal === 'oboje';
  const defaultPct = input.goal === 'misicna_masa' ? comfortableWeeklyPct(false) : comfortableWeeklyPct(losing);
  const pct = input.goal === 'oboje' ? defaultPct / 2 : defaultPct;

  let weeklyRateKg = (losing ? -1 : 1) * (pct / 100) * input.weight_kg;
  let calorie_target = tdee + (weeklyRateKg * KCAL_PER_KG) / 7;
  if (losing && calorie_target < minCalories) {
    calorie_target = minCalories;
    weeklyRateKg = ((calorie_target - tdee) * 7) / KCAL_PER_KG;
  }

  return {
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    calorie_target: Math.round(calorie_target),
    protein_target_g: Math.round(protein_target_g),
    fat_target_g: Math.round(fat_target_g),
    weekly_rate_kg: Math.round(weeklyRateKg * 100) / 100,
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

/** Ispod ove razlike (kg) smatramo da je ciljna kilaža dosegnuta. */
const WEIGHT_REACHED_THRESHOLD_KG = 0.2;

/**
 * Cilja na udobniji zadani tempo (comfortableWeeklyPct) — odlučan napredak, ali ne na samoj
 * sigurnosnoj granici, da deficit ne bude toliko strog da korisnik odustane od gladi. Ne usporava
 * kad je korisnik ispred rasporeda (nikad sporije od udobnog tempa), ali rok može ubrzati tempo
 * iznad udobnog, do tvrdog sigurnosnog stropa (maxSafeWeeklyPct), ako je to jedini način da se
 * stigne na vrijeme. Kad ni sigurnosni strop nije dovoljan, prijedlog je realniji, kasniji datum.
 * Kad je ciljna kilaža dosegnuta, cilj postaje održavanje (TDEE). Kalorije nikad ne padaju ispod
 * sigurnosnog minimuma (minCalories), čak ni uz "dopušteni" tempo — u tom slučaju se stvarna
 * primijenjena stopa (i realniji datum) preračunaju iz tog nižeg deficita.
 */
function calculateDeadlineCalories(input: CalorieInput, tdee: number, minCalories: number): DeadlineResult {
  const targetWeight = input.target_weight_kg!;
  const targetDate = new Date(`${input.target_date}T00:00:00`);
  const today = new Date();
  const msPerWeek = 7 * 24 * 60 * 60 * 1000;

  const weightDeltaKg = targetWeight - input.weight_kg;
  if (Math.abs(weightDeltaKg) <= WEIGHT_REACHED_THRESHOLD_KG) {
    return { calorie_target: tdee, weekly_rate_kg: 0, unsafe_deadline: false, realistic_date: null };
  }

  const losing = weightDeltaKg < 0;
  const maxPct = maxSafeWeeklyPct(losing);
  const comfortPct = comfortableWeeklyPct(losing);

  const weeksAvailable = (targetDate.getTime() - today.getTime()) / msPerWeek;
  const requiredPct =
    weeksAvailable > 0 ? (Math.abs(weightDeltaKg) / weeksAvailable / input.weight_kg) * 100 : maxPct;
  const appliedPct = Math.min(Math.max(requiredPct, comfortPct), maxPct);

  let appliedWeeklyKg = (losing ? -1 : 1) * (appliedPct / 100) * input.weight_kg;

  let dailyKcalDelta = (appliedWeeklyKg * KCAL_PER_KG) / 7;
  let calorie_target = tdee + dailyKcalDelta;

  if (losing && calorie_target < minCalories) {
    calorie_target = minCalories;
    dailyKcalDelta = calorie_target - tdee;
    appliedWeeklyKg = (dailyKcalDelta * 7) / KCAL_PER_KG;
  }

  const weeksNeeded = Math.abs(weightDeltaKg / appliedWeeklyKg);
  const projectedMs = today.getTime() + weeksNeeded * msPerWeek;
  const unsafe_deadline = projectedMs > targetDate.getTime();
  const realistic_date = unsafe_deadline ? new Date(projectedMs).toISOString().slice(0, 10) : null;

  return {
    calorie_target,
    weekly_rate_kg: Math.round(appliedWeeklyKg * 100) / 100,
    unsafe_deadline,
    realistic_date,
  };
}

/**
 * Uspoređuje stvarno praćen napredak (promjena kilaže između dva check-ina i prosjek unesenih
 * kalorija u tom razdoblju) s formulom procijenjenim TDEE-om, i vraća novu korekciju metabolizma
 * (kcal/dan) koja se dodaje u buduće izračune — tako cilj prati STVARNI, individualni metabolizam
 * korisnika, a ne samo opću formulu. Zahtijeva barem 10 dana između check-inova i unesene obroke
 * za barem polovicu tih dana (kraći/rjeđi podaci previše su šumoviti za pouzdan zaključak — isti
 * princip koriste i priznate adaptivne aplikacije poput MacroFactora). Nova se korekcija stapa
 * 50/50 sa starom (a ne potpuno zamjenjuje) i ograničava na +/-400 kcal, da pojedinačno loše
 * izmjeren tjedan ne izazove nagli, pretjeran skok cilja.
 */
export function calibrateMetabolism(input: {
  daysBetween: number;
  loggedMealDays: number;
  weightChangeKg: number;
  avgDailyCalories: number;
  formulaTdee: number;
  previousAdjustmentKcal: number;
}): number | null {
  const { daysBetween, loggedMealDays, weightChangeKg, avgDailyCalories, formulaTdee, previousAdjustmentKcal } = input;
  if (daysBetween < 10) return null;
  if (loggedMealDays < daysBetween * 0.5) return null;
  if (avgDailyCalories <= 0) return null;

  const observedTdee = avgDailyCalories - (weightChangeKg * KCAL_PER_KG) / daysBetween;
  const newAdjustment = observedTdee - formulaTdee;
  const blended = previousAdjustmentKcal + (newAdjustment - previousAdjustmentKcal) * 0.5;

  return Math.round(Math.max(-400, Math.min(400, blended)));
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

/**
 * ~35 ml/kg je uobičajena klinička smjernica za dnevni unos vode (unutar NASEM-ovog općeg
 * raspona). Dodatak za trening je konzervativna procjena gubitka znojenjem (prosječno oko
 * 500 ml/h umjerenog napora — donja granica uobičajeno citiranog raspona 0.5-2 L/h u sportskoj
 * literaturi, namjerno nisko jer varira puno po osobi/klimi).
 */
export function waterGoalMl(weight_kg: number, creatineEnabled = false, exerciseMinutesToday = 0): number {
  const base = Math.round((weight_kg * 35) / 50) * 50;
  const exerciseExtra = Math.round(((exerciseMinutesToday / 60) * 500) / 50) * 50;
  return base + exerciseExtra + (creatineEnabled ? 500 : 0);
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
