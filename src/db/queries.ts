import type { SQLiteDatabase } from 'expo-sqlite';
import { nowIso } from '@/lib/date';
import type {
  CardioLog,
  CardioType,
  CheckIn,
  Exercise,
  Meal,
  MealPlan,
  MealPlanData,
  MealType,
  PantryItem,
  Profile,
  WorkoutSet,
} from '@/lib/types';

// ---- Profil ----

export async function getProfile(db: SQLiteDatabase): Promise<Profile | null> {
  return db.getFirstAsync<Profile>('SELECT * FROM profile WHERE id = 1');
}

export async function saveProfile(
  db: SQLiteDatabase,
  data: Omit<Profile, 'id' | 'created_at' | 'updated_at'>
): Promise<void> {
  const now = nowIso();
  const existing = await getProfile(db);
  if (existing) {
    await db.runAsync(
      `UPDATE profile SET age=?, height_cm=?, weight_kg=?, sex=?, goal=?, location=?, days_per_week=?, daily_activity_level=?, target_weight_kg=?, target_date=?, if_then_plan=?, calorie_target=?, protein_target_g=?, fat_target_g=?, updated_at=? WHERE id=1`,
      [
        data.age,
        data.height_cm,
        data.weight_kg,
        data.sex,
        data.goal,
        data.location,
        data.days_per_week,
        data.daily_activity_level,
        data.target_weight_kg,
        data.target_date,
        data.if_then_plan,
        data.calorie_target,
        data.protein_target_g,
        data.fat_target_g,
        now,
      ]
    );
  } else {
    await db.runAsync(
      `INSERT INTO profile (id, age, height_cm, weight_kg, sex, goal, location, days_per_week, daily_activity_level, target_weight_kg, target_date, if_then_plan, calorie_target, protein_target_g, fat_target_g, created_at, updated_at)
       VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.age,
        data.height_cm,
        data.weight_kg,
        data.sex,
        data.goal,
        data.location,
        data.days_per_week,
        data.daily_activity_level,
        data.target_weight_kg,
        data.target_date,
        data.if_then_plan,
        data.calorie_target,
        data.protein_target_g,
        data.fat_target_g,
        now,
        now,
      ]
    );
  }
}

// ---- Voda ----

export async function getWaterForDate(db: SQLiteDatabase, date: string): Promise<number> {
  const row = await db.getFirstAsync<{ total: number | null }>(
    'SELECT SUM(amount_ml) as total FROM water_logs WHERE date = ?',
    [date]
  );
  return row?.total ?? 0;
}

export async function addWater(db: SQLiteDatabase, date: string, amountMl: number): Promise<void> {
  await db.runAsync('INSERT INTO water_logs (date, amount_ml, created_at) VALUES (?, ?, ?)', [
    date,
    amountMl,
    nowIso(),
  ]);
}

// ---- Obroci ----

export async function getMealsForDate(db: SQLiteDatabase, date: string): Promise<Meal[]> {
  return db.getAllAsync<Meal>('SELECT * FROM meals WHERE date = ? ORDER BY time ASC', [date]);
}

export async function addMeal(
  db: SQLiteDatabase,
  meal: {
    date: string;
    time: string;
    name: string;
    calories: number;
    protein_g: number;
    fat_g: number | null;
    type: MealType;
  }
): Promise<void> {
  await db.runAsync(
    'INSERT INTO meals (date, time, name, calories, protein_g, fat_g, type, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
    [meal.date, meal.time, meal.name, meal.calories, meal.protein_g, meal.fat_g, meal.type, nowIso()]
  );
}

export async function deleteMeal(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM meals WHERE id = ?', [id]);
}

export async function getDailyTotals(
  db: SQLiteDatabase,
  date: string
): Promise<{ calories: number; protein_g: number; fat_g: number }> {
  const row = await db.getFirstAsync<{ calories: number | null; protein_g: number | null; fat_g: number | null }>(
    'SELECT SUM(calories) as calories, SUM(protein_g) as protein_g, SUM(fat_g) as fat_g FROM meals WHERE date = ?',
    [date]
  );
  return { calories: row?.calories ?? 0, protein_g: row?.protein_g ?? 0, fat_g: row?.fat_g ?? 0 };
}

/**
 * Prosječne dnevne kalorije (preko dana s unesenim obrocima) i broj takvih dana u rasponu —
 * koristi se za kalibraciju metabolizma prema stvarnom unosu, ne samo formuli.
 */
export async function getMealStatsForRange(
  db: SQLiteDatabase,
  fromDate: string,
  toDate: string
): Promise<{ avgCalories: number; loggedDays: number }> {
  const row = await db.getFirstAsync<{ avgCal: number | null; days: number }>(
    `SELECT AVG(cal) as avgCal, COUNT(*) as days FROM (
       SELECT date, SUM(calories) as cal FROM meals WHERE date BETWEEN ? AND ? GROUP BY date
     )`,
    [fromDate, toDate]
  );
  return { avgCalories: row?.avgCal ?? 0, loggedDays: row?.days ?? 0 };
}

// ---- Vježbe ----

export async function getExercises(db: SQLiteDatabase): Promise<Exercise[]> {
  return db.getAllAsync<Exercise>('SELECT * FROM exercises ORDER BY muscle_group, name');
}

export async function addCustomExercise(
  db: SQLiteDatabase,
  data: { name: string; muscle_group: string; min_reps: number; max_reps: number; increment_kg: number }
): Promise<number> {
  const result = await db.runAsync(
    'INSERT INTO exercises (name, muscle_group, min_reps, max_reps, increment_kg, is_custom) VALUES (?, ?, ?, ?, ?, 1)',
    [data.name, data.muscle_group, data.min_reps, data.max_reps, data.increment_kg]
  );
  return result.lastInsertRowId;
}

// ---- Treninzi ----

export async function getOrCreateSessionForDate(db: SQLiteDatabase, date: string): Promise<number> {
  const existing = await db.getFirstAsync<{ id: number }>(
    'SELECT id FROM workout_sessions WHERE date = ? ORDER BY id DESC LIMIT 1',
    [date]
  );
  if (existing) return existing.id;

  const result = await db.runAsync(
    'INSERT INTO workout_sessions (date, created_at) VALUES (?, ?)',
    [date, nowIso()]
  );
  return result.lastInsertRowId;
}

export async function addSet(
  db: SQLiteDatabase,
  set: { session_id: number; exercise_id: number; set_number: number; reps: number; weight_kg: number; rir: number | null }
): Promise<void> {
  await db.runAsync(
    'INSERT INTO workout_sets (session_id, exercise_id, set_number, reps, weight_kg, rir, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [set.session_id, set.exercise_id, set.set_number, set.reps, set.weight_kg, set.rir, nowIso()]
  );
}

export async function getSetsForSession(db: SQLiteDatabase, sessionId: number): Promise<WorkoutSet[]> {
  return db.getAllAsync<WorkoutSet>(
    'SELECT * FROM workout_sets WHERE session_id = ? ORDER BY exercise_id, set_number',
    [sessionId]
  );
}

/** Serije za dan, bez stvaranja nove sesije (za pregled, npr. na Početnoj). */
export async function getSetsForDate(db: SQLiteDatabase, date: string): Promise<WorkoutSet[]> {
  const session = await db.getFirstAsync<{ id: number }>(
    'SELECT id FROM workout_sessions WHERE date = ? ORDER BY id DESC LIMIT 1',
    [date]
  );
  if (!session) return [];
  return getSetsForSession(db, session.id);
}

/** Zadnjih N treninga za vježbu, grupirano po sesiji (najnoviji prvi). */
export async function getExerciseHistory(
  db: SQLiteDatabase,
  exerciseId: number,
  limit = 5
): Promise<{ date: string; sets: WorkoutSet[] }[]> {
  const sessions = await db.getAllAsync<{ session_id: number; date: string }>(
    `SELECT DISTINCT ws.session_id as session_id, s.date as date
     FROM workout_sets ws
     JOIN workout_sessions s ON s.id = ws.session_id
     WHERE ws.exercise_id = ?
     ORDER BY s.date DESC, s.id DESC
     LIMIT ?`,
    [exerciseId, limit]
  );
  const result: { date: string; sets: WorkoutSet[] }[] = [];
  for (const session of sessions) {
    const sets = await db.getAllAsync<WorkoutSet>(
      'SELECT * FROM workout_sets WHERE session_id = ? AND exercise_id = ? ORDER BY set_number',
      [session.session_id, exerciseId]
    );
    result.push({ date: session.date, sets });
  }
  return result;
}

/** Zadnji datum kad je svaka od navedenih vježbi odrađena (ako nikad, nema unosa za taj id). */
export async function getLastUsedDates(
  db: SQLiteDatabase,
  exerciseIds: number[]
): Promise<Record<number, string>> {
  if (exerciseIds.length === 0) return {};
  const placeholders = exerciseIds.map(() => '?').join(',');
  const rows = await db.getAllAsync<{ exercise_id: number; date: string }>(
    `SELECT ws.exercise_id as exercise_id, MAX(s.date) as date
     FROM workout_sets ws
     JOIN workout_sessions s ON s.id = ws.session_id
     WHERE ws.exercise_id IN (${placeholders})
     GROUP BY ws.exercise_id`,
    exerciseIds
  );
  const result: Record<number, string> = {};
  for (const row of rows) result[row.exercise_id] = row.date;
  return result;
}

// ---- Cardio ----

export async function addCardioLog(
  db: SQLiteDatabase,
  log: { date: string; type: CardioType; duration_minutes: number }
): Promise<void> {
  await db.runAsync(
    'INSERT INTO cardio_logs (date, type, duration_minutes, created_at) VALUES (?, ?, ?, ?)',
    [log.date, log.type, log.duration_minutes, nowIso()]
  );
}

export async function getCardioForDate(db: SQLiteDatabase, date: string): Promise<CardioLog[]> {
  return db.getAllAsync<CardioLog>('SELECT * FROM cardio_logs WHERE date = ? ORDER BY id', [date]);
}

/** Odrađeni cardio unosi u rasponu datuma, pojedinačno (za precizan MET izračun po tipu). */
export async function getCardioLogsForRange(
  db: SQLiteDatabase,
  fromDate: string,
  toDate: string
): Promise<CardioLog[]> {
  return db.getAllAsync<CardioLog>('SELECT * FROM cardio_logs WHERE date BETWEEN ? AND ? ORDER BY date', [
    fromDate,
    toDate,
  ]);
}

export async function deleteCardioLog(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM cardio_logs WHERE id = ?', [id]);
}

/** Zbroj odrađenih minuta cardia u rasponu datuma — koristi se za tjedni cilj i za izračun kalorija. */
export async function getCardioMinutesForRange(
  db: SQLiteDatabase,
  fromDate: string,
  toDate: string
): Promise<number> {
  const row = await db.getFirstAsync<{ total: number | null }>(
    'SELECT SUM(duration_minutes) as total FROM cardio_logs WHERE date BETWEEN ? AND ?',
    [fromDate, toDate]
  );
  return row?.total ?? 0;
}

// ---- Tjedni check-in ----

export async function addCheckIn(
  db: SQLiteDatabase,
  checkIn: Omit<CheckIn, 'id' | 'created_at'>
): Promise<void> {
  await db.runAsync(
    `INSERT INTO checkins (date, weight_kg, waist_cm, neck_cm, chest_cm, hips_cm, biceps_cm, thigh_cm, photo_front, photo_side, photo_back, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      checkIn.date,
      checkIn.weight_kg,
      checkIn.waist_cm,
      checkIn.neck_cm,
      checkIn.chest_cm,
      checkIn.hips_cm,
      checkIn.biceps_cm,
      checkIn.thigh_cm,
      checkIn.photo_front,
      checkIn.photo_side,
      checkIn.photo_back,
      nowIso(),
    ]
  );
}

export async function getCheckIns(db: SQLiteDatabase): Promise<CheckIn[]> {
  return db.getAllAsync<CheckIn>('SELECT * FROM checkins ORDER BY date ASC');
}

export async function getLatestCheckIn(db: SQLiteDatabase): Promise<CheckIn | null> {
  return db.getFirstAsync<CheckIn>('SELECT * FROM checkins ORDER BY date DESC LIMIT 1');
}

// ---- Postavke (AI ključ, alergije/nesviđanja...) ----

export async function getSetting(db: SQLiteDatabase, key: string): Promise<string | null> {
  const row = await db.getFirstAsync<{ value: string | null }>(
    'SELECT value FROM app_settings WHERE key = ?',
    [key]
  );
  return row?.value ?? null;
}

export async function setSetting(db: SQLiteDatabase, key: string, value: string): Promise<void> {
  await db.runAsync(
    'INSERT INTO app_settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value',
    [key, value]
  );
}

// ---- Tjedni plan obroka ----

export async function getMealPlan(db: SQLiteDatabase, weekStart: string): Promise<MealPlan | null> {
  const row = await db.getFirstAsync<{ id: number; week_start: string; data: string; created_at: string }>(
    'SELECT * FROM meal_plans WHERE week_start = ?',
    [weekStart]
  );
  if (!row) return null;
  return { ...row, data: JSON.parse(row.data) as MealPlanData };
}

export async function saveMealPlan(
  db: SQLiteDatabase,
  weekStart: string,
  data: MealPlanData
): Promise<void> {
  await db.runAsync(
    `INSERT INTO meal_plans (week_start, data, created_at) VALUES (?, ?, ?)
     ON CONFLICT(week_start) DO UPDATE SET data = excluded.data`,
    [weekStart, JSON.stringify(data), nowIso()]
  );
}

/** Nazivi obroka iz zadnjih nekoliko spremljenih tjednih planova PRIJE `beforeWeekStart` — daje se
 * AI-u pri generiranju novog plana da ne bi tjednima zaredom predlagao iste obroke bez ikakvog
 * "pamćenja" prošlosti (svaki tjedan bi inače bio generiran potpuno neovisno o prethodnima). */
export async function getRecentMealNames(
  db: SQLiteDatabase,
  beforeWeekStart: string,
  weeksBack: number = 3
): Promise<string[]> {
  const rows = await db.getAllAsync<{ data: string }>(
    'SELECT data FROM meal_plans WHERE week_start < ? ORDER BY week_start DESC LIMIT ?',
    [beforeWeekStart, weeksBack]
  );
  const names = new Set<string>();
  for (const row of rows) {
    const data = JSON.parse(row.data) as MealPlanData;
    for (const day of data.days) {
      for (const meal of day.meals) names.add(meal.name);
    }
  }
  return [...names];
}

// ---- Kreatin ----

export async function getCreatineLogForDate(
  db: SQLiteDatabase,
  date: string
): Promise<{ time: string } | null> {
  return db.getFirstAsync<{ time: string }>(
    'SELECT time FROM creatine_logs WHERE date = ?',
    [date]
  );
}

export async function logCreatineTaken(db: SQLiteDatabase, date: string, time: string): Promise<void> {
  await db.runAsync(
    `INSERT INTO creatine_logs (date, time, created_at) VALUES (?, ?, ?)
     ON CONFLICT(date) DO UPDATE SET time = excluded.time`,
    [date, time, nowIso()]
  );
}

export async function unlogCreatine(db: SQLiteDatabase, date: string): Promise<void> {
  await db.runAsync('DELETE FROM creatine_logs WHERE date = ?', [date]);
}

/**
 * Kalorije/proteini po danu (samo dani gdje je unesen barem jedan obrok) — koristi se za
 * prepoznavanje popuštanja (odsustvo unosa ili uzastopno promašivanje cilja).
 */
export async function getMealTotalsByDate(
  db: SQLiteDatabase,
  fromDate: string,
  toDate: string
): Promise<Record<string, { calories: number; protein_g: number }>> {
  const rows = await db.getAllAsync<{ date: string; cal: number | null; prot: number | null }>(
    'SELECT date, SUM(calories) as cal, SUM(protein_g) as prot FROM meals WHERE date BETWEEN ? AND ? GROUP BY date',
    [fromDate, toDate]
  );
  const result: Record<string, { calories: number; protein_g: number }> = {};
  for (const r of rows) result[r.date] = { calories: r.cal ?? 0, protein_g: r.prot ?? 0 };
  return result;
}

// ---- San ----

export async function addSleepLog(db: SQLiteDatabase, date: string, hours: number): Promise<void> {
  await db.runAsync(
    'INSERT INTO sleep_logs (date, hours, created_at) VALUES (?, ?, ?) ON CONFLICT(date) DO UPDATE SET hours = excluded.hours',
    [date, hours, nowIso()]
  );
}

export async function getSleepForDate(db: SQLiteDatabase, date: string): Promise<number | null> {
  const row = await db.getFirstAsync<{ hours: number }>('SELECT hours FROM sleep_logs WHERE date = ?', [date]);
  return row?.hours ?? null;
}

export async function getSleepAverageForRange(
  db: SQLiteDatabase,
  fromDate: string,
  toDate: string
): Promise<number | null> {
  const row = await db.getFirstAsync<{ avg: number | null }>(
    'SELECT AVG(hours) as avg FROM sleep_logs WHERE date BETWEEN ? AND ?',
    [fromDate, toDate]
  );
  return row?.avg ?? null;
}

/** ID-evi vježbi koje su odrađivane (barem jedna serija) u zadanom rasponu datuma. */
export async function getExerciseIdsTrainedInRange(
  db: SQLiteDatabase,
  fromDate: string,
  toDate: string
): Promise<number[]> {
  const rows = await db.getAllAsync<{ exercise_id: number }>(
    `SELECT DISTINCT s.exercise_id as exercise_id
     FROM workout_sets s
     JOIN workout_sessions ws ON ws.id = s.session_id
     WHERE ws.date BETWEEN ? AND ?`,
    [fromDate, toDate]
  );
  return rows.map((r) => r.exercise_id);
}

/** Broj odrađenih serija po mišićnoj skupini u zadanom rasponu datuma (za tjedni volumen tracker). */
export async function getSetsByMuscleGroup(
  db: SQLiteDatabase,
  fromDate: string,
  toDate: string
): Promise<Record<string, number>> {
  const rows = await db.getAllAsync<{ muscle_group: string; count: number }>(
    `SELECT e.muscle_group as muscle_group, COUNT(*) as count
     FROM workout_sets s
     JOIN workout_sessions ws ON ws.id = s.session_id
     JOIN exercises e ON e.id = s.exercise_id
     WHERE ws.date BETWEEN ? AND ?
     GROUP BY e.muscle_group`,
    [fromDate, toDate]
  );
  const result: Record<string, number> = {};
  for (const r of rows) result[r.muscle_group] = r.count;
  return result;
}

// ---- Trbušni krug (core circuit) ----

export async function addCoreCircuitLog(
  db: SQLiteDatabase,
  log: { date: string; tier: number; rating: number }
): Promise<void> {
  await db.runAsync('INSERT INTO core_circuit_logs (date, tier, rating, created_at) VALUES (?, ?, ?, ?)', [
    log.date,
    log.tier,
    log.rating,
    nowIso(),
  ]);
}

/** Zadnje ocjene (najnovija prva) — koristi se za određivanje razine za sljedeći krug. */
export async function getRecentCoreCircuitLogs(
  db: SQLiteDatabase,
  limit = 2
): Promise<{ date: string; tier: number; rating: number }[]> {
  return db.getAllAsync<{ date: string; tier: number; rating: number }>(
    'SELECT date, tier, rating FROM core_circuit_logs ORDER BY date DESC, id DESC LIMIT ?',
    [limit]
  );
}

// ---- Zaliha namirnica ----

export async function addPantryItem(
  db: SQLiteDatabase,
  item: { name: string; qty: string; price_eur: number; purchased_date: string }
): Promise<void> {
  await db.runAsync(
    'INSERT INTO pantry_items (name, qty, price_eur, purchased_date, created_at) VALUES (?, ?, ?, ?, ?)',
    [item.name, item.qty, item.price_eur, item.purchased_date, nowIso()]
  );
}

export async function getPantryItems(db: SQLiteDatabase): Promise<PantryItem[]> {
  return db.getAllAsync<PantryItem>('SELECT * FROM pantry_items ORDER BY purchased_date DESC, id DESC');
}

export async function deletePantryItem(db: SQLiteDatabase, id: number): Promise<void> {
  await db.runAsync('DELETE FROM pantry_items WHERE id = ?', [id]);
}

/** Zbroj cijena namirnica kupljenih od monthStart nadalje — koristi se za "koliko mjesečnog
 * budžeta je već potrošeno na zalihu" (vidi profil/prehrana.tsx). */
export async function getPantrySpendSince(db: SQLiteDatabase, monthStart: string): Promise<number> {
  const row = await db.getFirstAsync<{ total: number | null }>(
    'SELECT SUM(price_eur) as total FROM pantry_items WHERE purchased_date >= ?',
    [monthStart]
  );
  return row?.total ?? 0;
}

// ---- Fotografije po kategoriji (jela/vježbe) ----

/** Korisnik ručno dodaje fotku za kategoriju jela (npr. "pilet_riza") ili točan naziv vježbe
 * (slugificiran) — ista fotka se onda automatski prikazuje gdje god se ta kategorija pojavi,
 * uključujući buduće AI-generirane obroke iste kategorije. */
export async function setCategoryPhoto(
  db: SQLiteDatabase,
  categoryId: string,
  fileUri: string
): Promise<void> {
  await db.runAsync(
    'INSERT OR REPLACE INTO category_photos (category_id, file_uri, created_at) VALUES (?, ?, ?)',
    [categoryId, fileUri, nowIso()]
  );
}

export async function getCategoryPhotos(db: SQLiteDatabase): Promise<Record<string, string>> {
  const rows = await db.getAllAsync<{ category_id: string; file_uri: string }>(
    'SELECT category_id, file_uri FROM category_photos'
  );
  const map: Record<string, string> = {};
  for (const row of rows) map[row.category_id] = row.file_uri;
  return map;
}

export async function removeCategoryPhoto(db: SQLiteDatabase, categoryId: string): Promise<void> {
  await db.runAsync('DELETE FROM category_photos WHERE category_id = ?', [categoryId]);
}

// ---- Aktivnost / motivacija ----

/** Datumi u zadnjih `days` dana kada je korisnik nešto unio (obrok, vodu, trening ili kreatin). */
export async function getActivityDates(db: SQLiteDatabase, days: number): Promise<string[]> {
  const rows = await db.getAllAsync<{ date: string }>(
    `SELECT date FROM (
       SELECT date FROM meals
       UNION SELECT date FROM water_logs
       UNION SELECT date FROM workout_sessions
       UNION SELECT date FROM creatine_logs
       UNION SELECT date FROM core_circuit_logs
     )
     ORDER BY date DESC
     LIMIT ?`,
    [days]
  );
  return rows.map((r) => r.date);
}

export interface WeeklyStats {
  avg_calories: number;
  avg_protein_g: number;
  meal_days: number;
  water_goal_days: number;
  workout_days: number;
  cardio_minutes: number;
}

export async function getWeeklyStats(
  db: SQLiteDatabase,
  fromDate: string,
  toDate: string,
  waterGoalMl: number
): Promise<WeeklyStats> {
  const [mealsAgg, waterDays, workoutDays, cardioMinutes] = await Promise.all([
    db.getFirstAsync<{ days: number; cal: number | null; prot: number | null }>(
      `SELECT COUNT(DISTINCT date) as days, AVG(cal) as cal, AVG(prot) as prot FROM (
         SELECT date, SUM(calories) as cal, SUM(protein_g) as prot FROM meals
         WHERE date BETWEEN ? AND ? GROUP BY date
       )`,
      [fromDate, toDate]
    ),
    db.getFirstAsync<{ days: number }>(
      `SELECT COUNT(*) as days FROM (
         SELECT date, SUM(amount_ml) as total FROM water_logs
         WHERE date BETWEEN ? AND ? GROUP BY date HAVING total >= ?
       )`,
      [fromDate, toDate, waterGoalMl]
    ),
    db.getFirstAsync<{ days: number }>(
      `SELECT COUNT(DISTINCT date) as days FROM (
         SELECT ws.date as date FROM workout_sessions ws
         JOIN workout_sets s ON s.session_id = ws.id
         WHERE ws.date BETWEEN ? AND ?
         UNION
         SELECT date FROM core_circuit_logs WHERE date BETWEEN ? AND ?
       )`,
      [fromDate, toDate, fromDate, toDate]
    ),
    getCardioMinutesForRange(db, fromDate, toDate),
  ]);

  return {
    avg_calories: mealsAgg?.cal ?? 0,
    avg_protein_g: mealsAgg?.prot ?? 0,
    meal_days: mealsAgg?.days ?? 0,
    water_goal_days: waterDays?.days ?? 0,
    workout_days: workoutDays?.days ?? 0,
    cardio_minutes: cardioMinutes,
  };
}

export interface DaySummary {
  calories: number;
  protein_g: number;
  water_ml: number;
  workout: boolean;
}

/** Zbrojeni dnevni podaci (obroci, voda, trening) za raspon datuma — za bojanje kalendara. */
export async function getDailySummaries(
  db: SQLiteDatabase,
  fromDate: string,
  toDate: string
): Promise<Record<string, DaySummary>> {
  const [meals, water, workouts] = await Promise.all([
    db.getAllAsync<{ date: string; cal: number | null; prot: number | null }>(
      'SELECT date, SUM(calories) as cal, SUM(protein_g) as prot FROM meals WHERE date BETWEEN ? AND ? GROUP BY date',
      [fromDate, toDate]
    ),
    db.getAllAsync<{ date: string; total: number | null }>(
      'SELECT date, SUM(amount_ml) as total FROM water_logs WHERE date BETWEEN ? AND ? GROUP BY date',
      [fromDate, toDate]
    ),
    db.getAllAsync<{ date: string }>(
      `SELECT ws.date as date FROM workout_sessions ws
       JOIN workout_sets s ON s.session_id = ws.id
       WHERE ws.date BETWEEN ? AND ?
       UNION
       SELECT date FROM core_circuit_logs WHERE date BETWEEN ? AND ?`,
      [fromDate, toDate, fromDate, toDate]
    ),
  ]);

  const result: Record<string, DaySummary> = {};
  const ensure = (date: string): DaySummary => {
    if (!result[date]) result[date] = { calories: 0, protein_g: 0, water_ml: 0, workout: false };
    return result[date];
  };

  for (const m of meals) {
    const entry = ensure(m.date);
    entry.calories = m.cal ?? 0;
    entry.protein_g = m.prot ?? 0;
  }
  for (const w of water) {
    ensure(w.date).water_ml = w.total ?? 0;
  }
  for (const w of workouts) {
    ensure(w.date).workout = true;
  }

  return result;
}
