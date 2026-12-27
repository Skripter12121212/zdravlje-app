import {
  calculateBmr,
  calculateBodyFatPercent,
  calculateTargets,
  calibrateMetabolism,
  cardioGoalMinutes,
  waterGoalMl,
  type CalorieInput,
} from '@/lib/calc';

const baseInput: CalorieInput = {
  age: 30,
  height_cm: 180,
  weight_kg: 80,
  sex: 'muski',
  goal: 'mrsavljenje',
  days_per_week: 4,
};

describe('calculateBmr', () => {
  it('dodaje +5 za muškarca (Mifflin-St Jeor)', () => {
    const bmr = calculateBmr(baseInput);
    expect(bmr).toBeCloseTo(10 * 80 + 6.25 * 180 - 5 * 30 + 5, 5);
  });

  it('oduzima 161 za ženu (Mifflin-St Jeor)', () => {
    const bmr = calculateBmr({ ...baseInput, sex: 'zenski' });
    expect(bmr).toBeCloseTo(10 * 80 + 6.25 * 180 - 5 * 30 - 161, 5);
  });
});

describe('calculateTargets', () => {
  it('mršavljenje bez roka daje deficit (calorie_target < tdee)', () => {
    const result = calculateTargets(baseInput);
    expect(result.calorie_target).toBeLessThan(result.tdee);
    expect(result.weekly_rate_kg).toBeLessThan(0);
    expect(result.unsafe_deadline).toBe(false);
    expect(result.realistic_date).toBeNull();
  });

  it('mišićna masa bez roka daje suficit (calorie_target > tdee)', () => {
    const result = calculateTargets({ ...baseInput, goal: 'misicna_masa' });
    expect(result.calorie_target).toBeGreaterThan(result.tdee);
    expect(result.weekly_rate_kg).toBeGreaterThan(0);
  });

  it('nikad ne ide ispod sigurnosnog minimuma (1.1 x BMR) kod ekstremno kratkog roka', () => {
    const today = new Date();
    const in2Weeks = new Date(today.getTime() + 14 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const result = calculateTargets({
      ...baseInput,
      target_weight_kg: baseInput.weight_kg - 15, // nerealno brz gubitak za 2 tjedna
      target_date: in2Weeks,
    });
    expect(result.calorie_target).toBeGreaterThanOrEqual(Math.round(result.bmr * 1.1));
    expect(result.unsafe_deadline).toBe(true);
    expect(result.realistic_date).not.toBeNull();
  });

  it('kad je ciljna kilaža već dosegnuta, cilj postaje održavanje (TDEE)', () => {
    const today = new Date();
    const future = new Date(today.getTime() + 60 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const result = calculateTargets({
      ...baseInput,
      target_weight_kg: baseInput.weight_kg, // već na cilju
      target_date: future,
    });
    expect(result.calorie_target).toBe(result.tdee);
    expect(result.weekly_rate_kg).toBe(0);
    expect(result.unsafe_deadline).toBe(false);
  });

  it('proteini po nemasnoj masi kad je % masti poznat (mršavljenje), niži nego po ukupnoj kilaži', () => {
    const withoutBf = calculateTargets(baseInput);
    const withBf = calculateTargets({ ...baseInput, body_fat_percent: 20 });
    expect(withBf.protein_target_g).not.toBe(withoutBf.protein_target_g);
    // nemasna masa (80 * 0.8 = 64kg) * 2.7 g/kg = 172.8 -> 173
    expect(withBf.protein_target_g).toBe(Math.round(80 * 0.8 * 2.7));
  });

  it('% masti se ignorira za misicna_masa (uvijek po ukupnoj kilaži)', () => {
    const withoutBf = calculateTargets({ ...baseInput, goal: 'misicna_masa' });
    const withBf = calculateTargets({ ...baseInput, goal: 'misicna_masa', body_fat_percent: 20 });
    expect(withBf.protein_target_g).toBe(withoutBf.protein_target_g);
  });

  it('avg_daily_steps zamjenjuje daily_activity_level u TDEE-u (sjedeci vs. 10000 koraka)', () => {
    const noExercise = { ...baseInput, weekly_strength_minutes: 0 };
    const manual = calculateTargets({ ...noExercise, daily_activity_level: 'sjedeci' });
    const fromSteps = calculateTargets({ ...noExercise, daily_activity_level: 'aktivan', avg_daily_steps: 10000 });
    // avg_daily_steps nadjačava daily_activity_level bez obzira što je ovaj drugi postavljen na 'aktivan'.
    // bmr*1.1 + 10000*80*0.0005 (= 400) - provjeri točnu formulu, ne samo da je različito od ručnog.
    const bmr = calculateBmr(baseInput);
    expect(fromSteps.tdee).toBe(Math.round(bmr * 1.1 + 10000 * 80 * 0.0005));
    expect(fromSteps.tdee).not.toBe(manual.tdee);
  });

  it('avg_daily_steps null/undefined pada natrag na daily_activity_level (bez regresije)', () => {
    const withUndefined = calculateTargets({ ...baseInput, daily_activity_level: 'umjereno' });
    const withNull = calculateTargets({ ...baseInput, daily_activity_level: 'umjereno', avg_daily_steps: null });
    expect(withUndefined.tdee).toBe(withNull.tdee);
  });

  it('više koraka -> veći TDEE (monotono)', () => {
    const low = calculateTargets({ ...baseInput, avg_daily_steps: 2000 });
    const high = calculateTargets({ ...baseInput, avg_daily_steps: 15000 });
    expect(high.tdee).toBeGreaterThan(low.tdee);
  });
});

describe('calculateBodyFatPercent', () => {
  it('vraća razuman postotak za muškarca s normalnim mjerama', () => {
    const bf = calculateBodyFatPercent({
      sex: 'muski',
      height_cm: 180,
      neck_cm: 38,
      waist_cm: 85,
      hips_cm: null,
    });
    expect(bf).not.toBeNull();
    expect(bf as number).toBeGreaterThan(0);
    expect(bf as number).toBeLessThan(70);
  });

  it('vraća null kad struk nije veći od vrata (muškarac)', () => {
    const bf = calculateBodyFatPercent({
      sex: 'muski',
      height_cm: 180,
      neck_cm: 40,
      waist_cm: 38,
      hips_cm: null,
    });
    expect(bf).toBeNull();
  });

  it('vraća null kad nedostaju mjere', () => {
    const bf = calculateBodyFatPercent({
      sex: 'zenski',
      height_cm: 165,
      neck_cm: null,
      waist_cm: 70,
      hips_cm: 95,
    });
    expect(bf).toBeNull();
  });

  it('za ženu traži i bokove', () => {
    const bf = calculateBodyFatPercent({
      sex: 'zenski',
      height_cm: 165,
      neck_cm: 32,
      waist_cm: 70,
      hips_cm: null,
    });
    expect(bf).toBeNull();
  });
});

describe('calibrateMetabolism', () => {
  const baseCalib = {
    daysBetween: 14,
    loggedMealDays: 10,
    weightChangeKg: -0.5,
    avgDailyCalories: 2000,
    formulaTdee: 2200,
    previousAdjustmentKcal: 0,
  };

  it('vraća null kad je razdoblje kraće od 10 dana', () => {
    expect(calibrateMetabolism({ ...baseCalib, daysBetween: 5 })).toBeNull();
  });

  it('vraća null kad korisnik nije unosio dovoljno obroka (< 50% dana)', () => {
    expect(calibrateMetabolism({ ...baseCalib, loggedMealDays: 3 })).toBeNull();
  });

  it('vraća null kad su prosječne kalorije <= 0', () => {
    expect(calibrateMetabolism({ ...baseCalib, avgDailyCalories: 0 })).toBeNull();
  });

  it('stapa novu korekciju 50/50 sa starom', () => {
    const result = calibrateMetabolism(baseCalib);
    expect(result).not.toBeNull();
    // observedTdee = 2000 - (-0.5 * 7700 / 14) = 2000 + 275 = 2275
    // newAdjustment = 2275 - 2200 = 75; blended = 0 + (75 - 0) * 0.5 = 37.5 -> 38
    expect(result).toBe(38);
  });

  it('ograničava korekciju na +/-400 kcal', () => {
    const extreme = calibrateMetabolism({
      ...baseCalib,
      weightChangeKg: -10,
      previousAdjustmentKcal: 400,
    });
    expect(extreme).toBe(400);
  });
});

describe('cardioGoalMinutes', () => {
  it('vraća 200 min za mršavljenje', () => {
    expect(cardioGoalMinutes('mrsavljenje')).toBe(200);
  });
  it('vraća 90 min za mišićnu masu', () => {
    expect(cardioGoalMinutes('misicna_masa')).toBe(90);
  });
  it('vraća 150 min za oboje', () => {
    expect(cardioGoalMinutes('oboje')).toBe(150);
  });
});

describe('waterGoalMl', () => {
  it('računa osnovu po 35ml/kg, zaokruženo na 50ml', () => {
    expect(waterGoalMl(80)).toBe(Math.round((80 * 35) / 50) * 50);
  });

  it('dodaje 500ml za kreatin', () => {
    const withoutCreatine = waterGoalMl(80, false);
    const withCreatine = waterGoalMl(80, true);
    expect(withCreatine - withoutCreatine).toBe(500);
  });

  it('dodaje dodatnu količinu za minute treninga', () => {
    const noExercise = waterGoalMl(80, false, 0);
    const withExercise = waterGoalMl(80, false, 60);
    expect(withExercise).toBeGreaterThan(noExercise);
  });
});
