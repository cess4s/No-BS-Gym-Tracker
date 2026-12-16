import * as SQLite from 'expo-sqlite';
import { LEGACY_MUSCLE_MAP } from '../theme/colors';

let dbInstance: SQLite.SQLiteDatabase | null = null;
let initialized = false;

export function getDb(): SQLite.SQLiteDatabase {
  if (!dbInstance) {
    dbInstance = SQLite.openDatabaseSync('gymtracker.db');
  }
  return dbInstance;
}

const STARTER_EXERCISES: Array<{
  name: string;
  muscle_group: string;
  target_reps_min: number;
  target_reps_max: number;
}> = [
  { name: 'Bench Press', muscle_group: 'Chest', target_reps_min: 8, target_reps_max: 10 },
  { name: 'Incline Dumbbell Press', muscle_group: 'Chest', target_reps_min: 8, target_reps_max: 10 },
  { name: 'Lat Pulldown', muscle_group: 'Back', target_reps_min: 8, target_reps_max: 10 },
  { name: 'Barbell Row', muscle_group: 'Back', target_reps_min: 8, target_reps_max: 10 },
  { name: 'Squat', muscle_group: 'Legs', target_reps_min: 8, target_reps_max: 10 },
  { name: 'Romanian Deadlift', muscle_group: 'Legs', target_reps_min: 8, target_reps_max: 10 },
  { name: 'Overhead Press', muscle_group: 'Shoulders', target_reps_min: 8, target_reps_max: 10 },
  { name: 'Lateral Raise', muscle_group: 'Shoulders', target_reps_min: 12, target_reps_max: 20 },
  { name: 'Barbell Curl', muscle_group: 'Biceps', target_reps_min: 10, target_reps_max: 15 },
  { name: 'Triceps Pushdown', muscle_group: 'Triceps', target_reps_min: 10, target_reps_max: 15 },
];

export function initDatabase(): void {
  if (initialized) return;
  const db = getDb();

  db.execSync(`
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS exercises (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      muscle_group TEXT NOT NULL,
      notes TEXT,
      default_rest_seconds INTEGER NOT NULL DEFAULT 120,
      target_reps_min INTEGER,
      target_reps_max INTEGER,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS app_state (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS workout_templates (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      notes TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS template_exercises (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      template_id INTEGER NOT NULL,
      exercise_id INTEGER NOT NULL,
      order_index INTEGER NOT NULL,
      default_sets INTEGER NOT NULL DEFAULT 3,
      FOREIGN KEY (template_id) REFERENCES workout_templates(id) ON DELETE CASCADE,
      FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS workout_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      template_id INTEGER,
      name TEXT NOT NULL,
      date TEXT NOT NULL,
      started_at TEXT,
      finished_at TEXT,
      is_live INTEGER NOT NULL DEFAULT 1,
      notes TEXT,
      FOREIGN KEY (template_id) REFERENCES workout_templates(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS session_exercises (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      exercise_id INTEGER NOT NULL,
      order_index INTEGER NOT NULL,
      FOREIGN KEY (session_id) REFERENCES workout_sessions(id) ON DELETE CASCADE,
      FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS workout_sets (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_exercise_id INTEGER NOT NULL,
      set_number INTEGER NOT NULL,
      weight REAL,
      reps INTEGER,
      rir_level TEXT,
      is_completed INTEGER NOT NULL DEFAULT 0,
      FOREIGN KEY (session_exercise_id) REFERENCES session_exercises(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_template_exercises_tpl
      ON template_exercises(template_id, order_index);
    CREATE INDEX IF NOT EXISTS idx_workout_sessions_date
      ON workout_sessions(date DESC, id DESC);
    CREATE INDEX IF NOT EXISTS idx_session_exercises_sess
      ON session_exercises(session_id, order_index);
    CREATE INDEX IF NOT EXISTS idx_workout_sets_se
      ON workout_sets(session_exercise_id, set_number);
  `);

  // Non-destructive migration for existing installs missing newer exercise columns
  const exerciseColumns = db.getAllSync<{ name: string }>(
    'PRAGMA table_info(exercises)'
  );
  if (!exerciseColumns.some((col) => col.name === 'default_rest_seconds')) {
    db.execSync(
      'ALTER TABLE exercises ADD COLUMN default_rest_seconds INTEGER NOT NULL DEFAULT 120'
    );
  }
  if (!exerciseColumns.some((col) => col.name === 'target_reps_min')) {
    db.execSync('ALTER TABLE exercises ADD COLUMN target_reps_min INTEGER');
  }
  if (!exerciseColumns.some((col) => col.name === 'target_reps_max')) {
    db.execSync('ALTER TABLE exercises ADD COLUMN target_reps_max INTEGER');
  }

  // Normalize any legacy Turkish muscle group labels in existing local databases
  for (const [legacy, eng] of Object.entries(LEGACY_MUSCLE_MAP)) {
    db.runSync('UPDATE exercises SET muscle_group = ? WHERE muscle_group = ?', [
      eng,
      legacy,
    ]);
  }

  const exCount =
    db.getFirstSync<{ count: number }>('SELECT COUNT(*) as count FROM exercises')
      ?.count ?? 0;
  const sessCount =
    db.getFirstSync<{ count: number }>(
      'SELECT COUNT(*) as count FROM workout_sessions'
    )?.count ?? 0;

  if (exCount === 0 && sessCount === 0) {
    seedInitialData(db);
  }

  initialized = true;
}

function seedInitialData(db: SQLite.SQLiteDatabase): void {
  const now = new Date().toISOString();
  db.withTransactionSync(() => {
    const insertedIds: Record<string, number> = {};
    for (const ex of STARTER_EXERCISES) {
      const res = db.runSync(
        'INSERT INTO exercises (name, muscle_group, notes, target_reps_min, target_reps_max, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        [ex.name, ex.muscle_group, null, ex.target_reps_min, ex.target_reps_max, now]
      );
      insertedIds[ex.name] = res.lastInsertRowId;
    }

    const tplRes = db.runSync(
      'INSERT INTO workout_templates (name, notes, created_at) VALUES (?, ?, ?)',
      [
        'Example: Push Day',
        'Starter template (edit or delete anytime)',
        now,
      ]
    );
    const tplId = tplRes.lastInsertRowId;

    const pushExercises = [
      'Bench Press',
      'Incline Dumbbell Press',
      'Overhead Press',
      'Lateral Raise',
      'Triceps Pushdown',
    ];
    pushExercises.forEach((name, index) => {
      const exId = insertedIds[name];
      if (exId) {
        db.runSync(
          'INSERT INTO template_exercises (template_id, exercise_id, order_index, default_sets) VALUES (?, ?, ?, ?)',
          [tplId, exId, index, 3]
        );
      }
    });
  });
}
