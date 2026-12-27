import type { SQLiteDatabase } from 'expo-sqlite';
import type { ExerciseEquipment, TrackingType } from '@/lib/types';

const SEED_EXERCISES: {
  name: string;
  muscle_group: string;
  min_reps: number;
  max_reps: number;
  increment_kg: number;
  equipment: ExerciseEquipment;
  tracking_type: TrackingType;
  /** Složena (višezglobna) vs izolacijska (jednozglobna) vježba — vidi rir.ts. */
  is_compound: 0 | 1;
}[] = [
  // --- Prsa ---
  { name: 'Potisak s klupe', muscle_group: 'Prsa', min_reps: 8, max_reps: 12, increment_kg: 2.5, equipment: 'klupa', tracking_type: 'reps', is_compound: 1 },
  { name: 'Kosi potisak s klupe', muscle_group: 'Prsa', min_reps: 8, max_reps: 12, increment_kg: 2.5, equipment: 'klupa', tracking_type: 'reps', is_compound: 1 },
  { name: 'Zaljubnice s bučicama', muscle_group: 'Prsa', min_reps: 10, max_reps: 15, increment_kg: 1, equipment: 'bucice', tracking_type: 'reps', is_compound: 0 },
  { name: 'Sklekovi', muscle_group: 'Prsa', min_reps: 8, max_reps: 20, increment_kg: 1, equipment: 'tjelesna_tezina', tracking_type: 'reps', is_compound: 1 },
  { name: 'Sklekovi širokim hvatom', muscle_group: 'Prsa', min_reps: 8, max_reps: 20, increment_kg: 1, equipment: 'tjelesna_tezina', tracking_type: 'reps', is_compound: 1 },
  { name: 'Sklekovi s podignutim nogama', muscle_group: 'Prsa', min_reps: 8, max_reps: 20, increment_kg: 1, equipment: 'tjelesna_tezina', tracking_type: 'reps', is_compound: 1 },
  // Lakša progresija za one koji ne mogu ni jedan standardni sklek — vidi split.ts MOVEMENT_PATTERN.
  { name: 'Sklekovi na koljenima', muscle_group: 'Prsa', min_reps: 10, max_reps: 20, increment_kg: 1, equipment: 'tjelesna_tezina', tracking_type: 'reps', is_compound: 1 },

  // --- Noge ---
  { name: 'Čučanj', muscle_group: 'Noge', min_reps: 6, max_reps: 10, increment_kg: 2.5, equipment: 'sipka', tracking_type: 'reps', is_compound: 1 },
  { name: 'Prednji čučanj', muscle_group: 'Noge', min_reps: 6, max_reps: 10, increment_kg: 2.5, equipment: 'sipka', tracking_type: 'reps', is_compound: 1 },
  { name: 'Čučanj s bučicom', muscle_group: 'Noge', min_reps: 8, max_reps: 15, increment_kg: 2.5, equipment: 'bucice', tracking_type: 'reps', is_compound: 1 },
  { name: 'Potisak nogama', muscle_group: 'Noge', min_reps: 10, max_reps: 15, increment_kg: 5, equipment: 'sprava', tracking_type: 'reps', is_compound: 1 },
  { name: 'Pregib nogu', muscle_group: 'Noge', min_reps: 10, max_reps: 15, increment_kg: 2.5, equipment: 'sprava', tracking_type: 'reps', is_compound: 0 },
  { name: 'Opružanje nogu na spravi', muscle_group: 'Noge', min_reps: 10, max_reps: 15, increment_kg: 2.5, equipment: 'sprava', tracking_type: 'reps', is_compound: 0 },
  { name: 'Rumunjsko mrtvo dizanje sa šipkom', muscle_group: 'Noge', min_reps: 8, max_reps: 12, increment_kg: 2.5, equipment: 'sipka', tracking_type: 'reps', is_compound: 1 },
  { name: 'Čučanj s tijelom', muscle_group: 'Noge', min_reps: 10, max_reps: 25, increment_kg: 1, equipment: 'tjelesna_tezina', tracking_type: 'reps', is_compound: 1 },
  { name: 'Preskakanje vijače', muscle_group: 'Noge', min_reps: 30, max_reps: 90, increment_kg: 0, equipment: 'vijaca', tracking_type: 'time', is_compound: 1 },

  // --- Leđa ---
  { name: 'Mrtvo dizanje', muscle_group: 'Leđa', min_reps: 5, max_reps: 8, increment_kg: 2.5, equipment: 'sipka', tracking_type: 'reps', is_compound: 1 },
  { name: 'Veslanje sa šipkom u pretklonu', muscle_group: 'Leđa', min_reps: 6, max_reps: 10, increment_kg: 2.5, equipment: 'sipka', tracking_type: 'reps', is_compound: 1 },
  { name: 'Veslanje s utegom', muscle_group: 'Leđa', min_reps: 8, max_reps: 12, increment_kg: 2.5, equipment: 'bucice', tracking_type: 'reps', is_compound: 1 },
  { name: 'Zgibovi', muscle_group: 'Leđa', min_reps: 5, max_reps: 10, increment_kg: 1, equipment: 'sipka_za_zgibove', tracking_type: 'reps', is_compound: 1 },
  // Progresije prema punom zgibu za one koji ga još ne mogu — vidi split.ts MOVEMENT_PATTERN.
  { name: 'Negativni zgibovi', muscle_group: 'Leđa', min_reps: 3, max_reps: 6, increment_kg: 0, equipment: 'sipka_za_zgibove', tracking_type: 'reps', is_compound: 1 },
  { name: 'Guma-asistirani zgibovi', muscle_group: 'Leđa', min_reps: 5, max_reps: 10, increment_kg: 0, equipment: 'sipka_za_zgibove', tracking_type: 'reps', is_compound: 1 },
  { name: 'Lat povlačenje na spravi', muscle_group: 'Leđa', min_reps: 8, max_reps: 12, increment_kg: 2.5, equipment: 'sprava', tracking_type: 'reps', is_compound: 1 },
  { name: 'Veslanje na spravi', muscle_group: 'Leđa', min_reps: 8, max_reps: 12, increment_kg: 2.5, equipment: 'sprava', tracking_type: 'reps', is_compound: 1 },
  { name: 'Guma veslanje', muscle_group: 'Leđa', min_reps: 12, max_reps: 20, increment_kg: 0, equipment: 'guma', tracking_type: 'reps', is_compound: 1 },
  // Bez opreme, grabi se nešto čvrsto u visini struka (stol, niska šipka) i tijelo vuče gore — isti
  // pokretni obrazac kao veslanje, odličan dodatni korak snage prema zgibu za potpune početnike.
  { name: 'Obrnuto veslanje', muscle_group: 'Leđa', min_reps: 8, max_reps: 15, increment_kg: 0, equipment: 'tjelesna_tezina', tracking_type: 'reps', is_compound: 1 },
  { name: 'Superman', muscle_group: 'Leđa', min_reps: 20, max_reps: 40, increment_kg: 0, equipment: 'tjelesna_tezina', tracking_type: 'time', is_compound: 0 },

  // --- Ramena ---
  { name: 'Potisak iznad glave', muscle_group: 'Ramena', min_reps: 6, max_reps: 10, increment_kg: 2, equipment: 'bucice', tracking_type: 'reps', is_compound: 1 },
  { name: 'Potisak sa šipkom iznad glave', muscle_group: 'Ramena', min_reps: 6, max_reps: 10, increment_kg: 2.5, equipment: 'sipka', tracking_type: 'reps', is_compound: 1 },
  { name: 'Arnoldov potisak', muscle_group: 'Ramena', min_reps: 8, max_reps: 12, increment_kg: 1, equipment: 'bucice', tracking_type: 'reps', is_compound: 1 },
  { name: 'Bočno podizanje bučica', muscle_group: 'Ramena', min_reps: 12, max_reps: 15, increment_kg: 1, equipment: 'bucice', tracking_type: 'reps', is_compound: 0 },
  { name: 'Zaklon pretklon bučicama', muscle_group: 'Ramena', min_reps: 12, max_reps: 15, increment_kg: 1, equipment: 'bucice', tracking_type: 'reps', is_compound: 0 },
  { name: 'Guma povlačenje za ramena', muscle_group: 'Ramena', min_reps: 12, max_reps: 20, increment_kg: 0, equipment: 'guma', tracking_type: 'reps', is_compound: 0 },

  // --- Biceps (dugla, kratka glava, brahialis) ---
  { name: 'Biceps pregib', muscle_group: 'Biceps', min_reps: 10, max_reps: 15, increment_kg: 1, equipment: 'bucice', tracking_type: 'reps', is_compound: 0 },
  { name: 'Pregib sa šipkom', muscle_group: 'Biceps', min_reps: 8, max_reps: 12, increment_kg: 2.5, equipment: 'sipka', tracking_type: 'reps', is_compound: 0 },
  { name: 'Hammer pregib', muscle_group: 'Biceps', min_reps: 10, max_reps: 15, increment_kg: 1, equipment: 'bucice', tracking_type: 'reps', is_compound: 0 },
  { name: 'Koncentracijski pregib', muscle_group: 'Biceps', min_reps: 10, max_reps: 15, increment_kg: 1, equipment: 'bucice', tracking_type: 'reps', is_compound: 0 },
  { name: 'Pregib na klupi uz nagib', muscle_group: 'Biceps', min_reps: 10, max_reps: 15, increment_kg: 1, equipment: 'klupa', tracking_type: 'reps', is_compound: 0 },
  { name: 'Guma biceps pregib', muscle_group: 'Biceps', min_reps: 12, max_reps: 20, increment_kg: 0, equipment: 'guma', tracking_type: 'reps', is_compound: 0 },

  // --- Triceps ---
  { name: 'Triceps ekstenzija', muscle_group: 'Triceps', min_reps: 10, max_reps: 15, increment_kg: 1, equipment: 'bucice', tracking_type: 'reps', is_compound: 0 },
  { name: 'Francuski potisak na klupi', muscle_group: 'Triceps', min_reps: 8, max_reps: 15, increment_kg: 1, equipment: 'klupa', tracking_type: 'reps', is_compound: 0 },
  { name: 'Uski potisak sa šipkom', muscle_group: 'Triceps', min_reps: 6, max_reps: 10, increment_kg: 2.5, equipment: 'sipka', tracking_type: 'reps', is_compound: 1 },
  { name: 'Zgibovi na klupi uskim hvatom', muscle_group: 'Triceps', min_reps: 8, max_reps: 15, increment_kg: 1, equipment: 'klupa', tracking_type: 'reps', is_compound: 1 },
  { name: 'Triceps ekstenzija s gumom', muscle_group: 'Triceps', min_reps: 12, max_reps: 20, increment_kg: 0, equipment: 'guma', tracking_type: 'reps', is_compound: 0 },

  // --- Guzica ---
  { name: 'Hip thrust', muscle_group: 'Guzica', min_reps: 8, max_reps: 15, increment_kg: 5, equipment: 'bucice', tracking_type: 'reps', is_compound: 0 },
  { name: 'Bugarski čučanj', muscle_group: 'Guzica', min_reps: 8, max_reps: 12, increment_kg: 2.5, equipment: 'bucice', tracking_type: 'reps', is_compound: 1 },
  { name: 'Zakoračaj s utegom', muscle_group: 'Guzica', min_reps: 10, max_reps: 15, increment_kg: 2.5, equipment: 'bucice', tracking_type: 'reps', is_compound: 1 },
  { name: 'Rumunjsko mrtvo dizanje s bučicama', muscle_group: 'Guzica', min_reps: 8, max_reps: 12, increment_kg: 2.5, equipment: 'bucice', tracking_type: 'reps', is_compound: 1 },
  { name: 'Guzični most', muscle_group: 'Guzica', min_reps: 12, max_reps: 20, increment_kg: 0, equipment: 'tjelesna_tezina', tracking_type: 'reps', is_compound: 0 },
  { name: 'Guma kick-back', muscle_group: 'Guzica', min_reps: 12, max_reps: 20, increment_kg: 0, equipment: 'guma', tracking_type: 'reps', is_compound: 0 },

  // --- Trbuh (dio na vrijeme; od sada samo kroz Trbušni krug, vidi coreCircuit.ts) ---
  { name: 'Trbušnjaci', muscle_group: 'Trbuh', min_reps: 15, max_reps: 25, increment_kg: 0, equipment: 'tjelesna_tezina', tracking_type: 'reps', is_compound: 0 },
  { name: 'Plank', muscle_group: 'Trbuh', min_reps: 30, max_reps: 90, increment_kg: 0, equipment: 'tjelesna_tezina', tracking_type: 'time', is_compound: 0 },
  { name: 'Ruski twist', muscle_group: 'Trbuh', min_reps: 15, max_reps: 25, increment_kg: 0, equipment: 'tjelesna_tezina', tracking_type: 'reps', is_compound: 0 },
  { name: 'Bočna daska', muscle_group: 'Trbuh', min_reps: 20, max_reps: 60, increment_kg: 0, equipment: 'tjelesna_tezina', tracking_type: 'time', is_compound: 0 },
  { name: 'Podizanje nogu u visu', muscle_group: 'Trbuh', min_reps: 8, max_reps: 15, increment_kg: 0, equipment: 'sipka_za_zgibove', tracking_type: 'reps', is_compound: 0 },
  { name: 'Biciklistički trbušnjaci', muscle_group: 'Trbuh', min_reps: 15, max_reps: 25, increment_kg: 0, equipment: 'tjelesna_tezina', tracking_type: 'reps', is_compound: 0 },
  { name: 'Penjač (mountain climbers)', muscle_group: 'Trbuh', min_reps: 30, max_reps: 60, increment_kg: 0, equipment: 'tjelesna_tezina', tracking_type: 'time', is_compound: 0 },

  // --- Listovi ---
  { name: 'Uspon na prste stojeći', muscle_group: 'Listovi', min_reps: 15, max_reps: 25, increment_kg: 0, equipment: 'tjelesna_tezina', tracking_type: 'reps', is_compound: 0 },
  { name: 'Uspon na prste s bučicama', muscle_group: 'Listovi', min_reps: 12, max_reps: 20, increment_kg: 1, equipment: 'bucice', tracking_type: 'reps', is_compound: 0 },
  { name: 'Uspon na prste na spravi', muscle_group: 'Listovi', min_reps: 12, max_reps: 20, increment_kg: 2.5, equipment: 'sprava', tracking_type: 'reps', is_compound: 0 },
  // Savijeno koljeno (za razliku od ostalih triju) favorizira soleus umjesto gastrocnemiusa — vidi split.ts MOVEMENT_PATTERN.
  { name: 'Sjedeći uspon na prste', muscle_group: 'Listovi', min_reps: 12, max_reps: 20, increment_kg: 2.5, equipment: 'sprava', tracking_type: 'reps', is_compound: 0 },
];

export async function initDb(db: SQLiteDatabase): Promise<void> {
  await db.execAsync(`
    PRAGMA journal_mode = WAL;

    CREATE TABLE IF NOT EXISTS profile (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      age INTEGER NOT NULL,
      height_cm REAL NOT NULL,
      weight_kg REAL NOT NULL,
      sex TEXT NOT NULL,
      goal TEXT NOT NULL,
      location TEXT NOT NULL,
      days_per_week INTEGER NOT NULL,
      daily_activity_level TEXT NOT NULL DEFAULT 'sjedeci',
      calorie_target INTEGER NOT NULL,
      protein_target_g INTEGER NOT NULL,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS water_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      amount_ml INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_water_logs_date ON water_logs(date);

    CREATE TABLE IF NOT EXISTS meals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      time TEXT NOT NULL,
      name TEXT NOT NULL,
      calories INTEGER NOT NULL,
      protein_g REAL NOT NULL,
      type TEXT NOT NULL DEFAULT 'uzina',
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_meals_date ON meals(date);

    CREATE TABLE IF NOT EXISTS exercises (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      muscle_group TEXT NOT NULL,
      min_reps INTEGER NOT NULL,
      max_reps INTEGER NOT NULL,
      increment_kg REAL NOT NULL,
      is_custom INTEGER NOT NULL DEFAULT 0,
      equipment TEXT NOT NULL DEFAULT 'tjelesna_tezina',
      tracking_type TEXT NOT NULL DEFAULT 'reps',
      is_compound INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS workout_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_date ON workout_sessions(date);

    CREATE TABLE IF NOT EXISTS workout_sets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL REFERENCES workout_sessions(id),
      exercise_id INTEGER NOT NULL REFERENCES exercises(id),
      set_number INTEGER NOT NULL,
      reps INTEGER NOT NULL,
      weight_kg REAL NOT NULL,
      rir INTEGER,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_sets_session ON workout_sets(session_id);
    CREATE INDEX IF NOT EXISTS idx_sets_exercise ON workout_sets(exercise_id);

    CREATE TABLE IF NOT EXISTS checkins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      weight_kg REAL NOT NULL,
      waist_cm REAL,
      neck_cm REAL,
      chest_cm REAL,
      hips_cm REAL,
      biceps_cm REAL,
      thigh_cm REAL,
      photo_front TEXT,
      photo_side TEXT,
      photo_back TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_checkins_date ON checkins(date);

    CREATE TABLE IF NOT EXISTS app_settings (
      key TEXT PRIMARY KEY,
      value TEXT
    );

    CREATE TABLE IF NOT EXISTS meal_plans (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      week_start TEXT NOT NULL UNIQUE,
      data TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS creatine_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL UNIQUE,
      time TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS cardio_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      type TEXT NOT NULL,
      duration_minutes INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_cardio_logs_date ON cardio_logs(date);

    CREATE TABLE IF NOT EXISTS sleep_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL UNIQUE,
      hours REAL NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_sleep_logs_date ON sleep_logs(date);

    CREATE TABLE IF NOT EXISTS core_circuit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      tier INTEGER NOT NULL,
      rating INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_core_circuit_logs_date ON core_circuit_logs(date);

    CREATE TABLE IF NOT EXISTS pantry_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      qty TEXT NOT NULL,
      price_eur REAL NOT NULL,
      purchased_date TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_pantry_items_purchased_date ON pantry_items(purchased_date);

    CREATE TABLE IF NOT EXISTS category_photos (
      category_id TEXT PRIMARY KEY NOT NULL,
      file_uri TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
  `);

  await migrateExercisesTable(db);

  const existingNames = await db.getAllAsync<{ name: string }>('SELECT name FROM exercises');
  const existingNameSet = new Set(existingNames.map((e) => e.name));
  const missing = SEED_EXERCISES.filter((ex) => !existingNameSet.has(ex.name));
  if (missing.length > 0) {
    await db.withTransactionAsync(async () => {
      for (const ex of missing) {
        await db.runAsync(
          'INSERT INTO exercises (name, muscle_group, min_reps, max_reps, increment_kg, is_custom, equipment, tracking_type, is_compound) VALUES (?, ?, ?, ?, ?, 0, ?, ?, ?)',
          [ex.name, ex.muscle_group, ex.min_reps, ex.max_reps, ex.increment_kg, ex.equipment, ex.tracking_type, ex.is_compound]
        );
      }
    });
  }

  // Popravi equipment/tracking_type/is_compound za vježbe koje su seedane prije dodavanja ovih
  // stupaca (sve bi inače ostale na defaultu).
  await db.withTransactionAsync(async () => {
    for (const ex of SEED_EXERCISES) {
      await db.runAsync(
        'UPDATE exercises SET equipment = ?, tracking_type = ?, min_reps = ?, max_reps = ?, is_compound = ? WHERE name = ? AND is_custom = 0',
        [ex.equipment, ex.tracking_type, ex.min_reps, ex.max_reps, ex.is_compound, ex.name]
      );
    }
  });

  await migrateProfileTable(db);
  await migrateMealsTable(db);
  await migrateCheckinsTable(db);
}

/** Dodaje stupce koji ne postoje u starijim instalacijama (sigurno ponovno pokretanje). */
async function migrateExercisesTable(db: SQLiteDatabase): Promise<void> {
  const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(exercises)');
  const names = new Set(columns.map((c) => c.name));

  if (!names.has('equipment')) {
    await db.execAsync("ALTER TABLE exercises ADD COLUMN equipment TEXT NOT NULL DEFAULT 'tjelesna_tezina'");
  }
  if (!names.has('tracking_type')) {
    await db.execAsync("ALTER TABLE exercises ADD COLUMN tracking_type TEXT NOT NULL DEFAULT 'reps'");
  }
  if (!names.has('is_compound')) {
    await db.execAsync('ALTER TABLE exercises ADD COLUMN is_compound INTEGER NOT NULL DEFAULT 1');
  }
}

/** Dodaje stupce koji ne postoje u starijim instalacijama (sigurno ponovno pokretanje). */
async function migrateProfileTable(db: SQLiteDatabase): Promise<void> {
  const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(profile)');
  const names = new Set(columns.map((c) => c.name));

  if (!names.has('target_weight_kg')) {
    await db.execAsync('ALTER TABLE profile ADD COLUMN target_weight_kg REAL');
  }
  if (!names.has('target_date')) {
    await db.execAsync('ALTER TABLE profile ADD COLUMN target_date TEXT');
  }
  if (!names.has('daily_activity_level')) {
    await db.execAsync("ALTER TABLE profile ADD COLUMN daily_activity_level TEXT NOT NULL DEFAULT 'sjedeci'");
  }
  if (!names.has('if_then_plan')) {
    await db.execAsync('ALTER TABLE profile ADD COLUMN if_then_plan TEXT');
  }
  if (!names.has('fat_target_g')) {
    await db.execAsync('ALTER TABLE profile ADD COLUMN fat_target_g INTEGER');
  }
}

/** Dodaje stupce koji ne postoje u starijim instalacijama (sigurno ponovno pokretanje). */
async function migrateMealsTable(db: SQLiteDatabase): Promise<void> {
  const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(meals)');
  const names = new Set(columns.map((c) => c.name));

  if (!names.has('type')) {
    await db.execAsync("ALTER TABLE meals ADD COLUMN type TEXT NOT NULL DEFAULT 'uzina'");
  }
  if (!names.has('fat_g')) {
    await db.execAsync('ALTER TABLE meals ADD COLUMN fat_g REAL');
  }
}

/** Dodaje stupce koji ne postoje u starijim instalacijama (sigurno ponovno pokretanje). */
async function migrateCheckinsTable(db: SQLiteDatabase): Promise<void> {
  const columns = await db.getAllAsync<{ name: string }>('PRAGMA table_info(checkins)');
  const names = new Set(columns.map((c) => c.name));

  for (const col of ['neck_cm', 'chest_cm', 'hips_cm', 'biceps_cm', 'thigh_cm']) {
    if (!names.has(col)) {
      await db.execAsync(`ALTER TABLE checkins ADD COLUMN ${col} REAL`);
    }
  }
}
