import { getDb } from './database';
import {
  ActiveRestTimerState,
  Exercise,
  ExerciseStatPoint,
  ExerciseStatsSummary,
  OverallStats,
  PreviousSetHint,
  RirLevel,
  SessionDetail,
  SessionExercise,
  SessionExerciseDetail,
  TemplateExercise,
  TemplateWithExercises,
  WorkoutSession,
  WorkoutSessionSummary,
  WorkoutSet,
  WorkoutTemplate,
} from '../types/models';
import { shiftDateISO, getTodayISO } from '../utils/date';
import { calculate1RM, getTargetHighReps } from '../utils/stats';

function normalizeRepRange(
  min?: number | null,
  max?: number | null
): { min: number | null; max: number | null } {
  const cleanMin =
    typeof min === 'number' && Number.isFinite(min) && min > 0
      ? Math.round(min)
      : null;
  const cleanMax =
    typeof max === 'number' && Number.isFinite(max) && max > 0
      ? Math.round(max)
      : null;
  if (cleanMin !== null && cleanMax !== null && cleanMin > cleanMax) {
    return { min: cleanMax, max: cleanMin };
  }
  return { min: cleanMin, max: cleanMax };
}

// ===================== EXERCISES =====================

export function getAllExercises(): Exercise[] {
  const db = getDb();
  return db.getAllSync<Exercise>(
    'SELECT * FROM exercises ORDER BY name COLLATE NOCASE ASC'
  );
}

export function getExerciseById(id: number): Exercise | null {
  const db = getDb();
  return db.getFirstSync<Exercise>('SELECT * FROM exercises WHERE id = ?', [id]) ?? null;
}

export function createExercise(
  name: string,
  muscleGroup: string,
  notes: string | null = null,
  defaultRestSeconds = 120,
  targetRepsMin: number | null = null,
  targetRepsMax: number | null = null
): number {
  const db = getDb();
  const safeRest = Math.max(15, Math.min(600, Math.round(defaultRestSeconds || 120)));
  const range = normalizeRepRange(targetRepsMin, targetRepsMax);
  const res = db.runSync(
    'INSERT INTO exercises (name, muscle_group, notes, default_rest_seconds, target_reps_min, target_reps_max, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
    [
      name.trim(),
      muscleGroup,
      notes?.trim() || null,
      safeRest,
      range.min,
      range.max,
      new Date().toISOString(),
    ]
  );
  return res.lastInsertRowId;
}

export function updateExercise(
  id: number,
  name: string,
  muscleGroup: string,
  notes: string | null = null,
  defaultRestSeconds = 120,
  targetRepsMin: number | null = null,
  targetRepsMax: number | null = null
): void {
  const db = getDb();
  const safeRest = Math.max(15, Math.min(600, Math.round(defaultRestSeconds || 120)));
  const range = normalizeRepRange(targetRepsMin, targetRepsMax);
  db.runSync(
    'UPDATE exercises SET name = ?, muscle_group = ?, notes = ?, default_rest_seconds = ?, target_reps_min = ?, target_reps_max = ? WHERE id = ?',
    [
      name.trim(),
      muscleGroup,
      notes?.trim() || null,
      safeRest,
      range.min,
      range.max,
      id,
    ]
  );
}

export function updateExerciseRestSeconds(exerciseId: number, seconds: number): void {
  const db = getDb();
  const safeRest = Math.max(15, Math.min(600, Math.round(seconds || 120)));
  db.runSync('UPDATE exercises SET default_rest_seconds = ? WHERE id = ?', [
    safeRest,
    exerciseId,
  ]);
}

export function deleteExercise(id: number): void {
  const db = getDb();
  db.runSync('DELETE FROM exercises WHERE id = ?', [id]);
}

// ===================== WORKOUT TEMPLATES =====================

export function getAllTemplatesWithExercises(): TemplateWithExercises[] {
  const db = getDb();
  const templates = db.getAllSync<WorkoutTemplate>(
    'SELECT * FROM workout_templates ORDER BY id DESC'
  );
  const items = db.getAllSync<TemplateExercise>(
    `SELECT te.*, e.name AS exercise_name, e.muscle_group AS muscle_group
     FROM template_exercises te
     JOIN exercises e ON e.id = te.exercise_id
     ORDER BY te.template_id ASC, te.order_index ASC`
  );

  const grouped = new Map<number, TemplateExercise[]>();
  for (const item of items) {
    const list = grouped.get(item.template_id) ?? [];
    list.push(item);
    grouped.set(item.template_id, list);
  }

  return templates.map((tpl) => ({
    ...tpl,
    exercises: grouped.get(tpl.id) ?? [],
  }));
}

export function getTemplateById(id: number): TemplateWithExercises | null {
  const db = getDb();
  const tpl = db.getFirstSync<WorkoutTemplate>(
    'SELECT * FROM workout_templates WHERE id = ?',
    [id]
  );
  if (!tpl) return null;

  const exercises = db.getAllSync<TemplateExercise>(
    `SELECT te.*, e.name AS exercise_name, e.muscle_group AS muscle_group
     FROM template_exercises te
     JOIN exercises e ON e.id = te.exercise_id
     WHERE te.template_id = ?
     ORDER BY te.order_index ASC`,
    [id]
  );
  return { ...tpl, exercises };
}

export function saveTemplate(params: {
  id?: number;
  name: string;
  notes?: string | null;
  items: Array<{ exercise_id: number; default_sets: number }>;
}): number {
  const db = getDb();
  let templateId = params.id;

  db.withTransactionSync(() => {
    if (templateId) {
      db.runSync(
        'UPDATE workout_templates SET name = ?, notes = ? WHERE id = ?',
        [params.name.trim(), params.notes?.trim() || null, templateId]
      );
      db.runSync('DELETE FROM template_exercises WHERE template_id = ?', [templateId]);
    } else {
      const res = db.runSync(
        'INSERT INTO workout_templates (name, notes, created_at) VALUES (?, ?, ?)',
        [params.name.trim(), params.notes?.trim() || null, new Date().toISOString()]
      );
      templateId = res.lastInsertRowId;
    }

    params.items.forEach((item, index) => {
      const setsCount = Math.max(1, Math.min(20, item.default_sets || 3));
      db.runSync(
        'INSERT INTO template_exercises (template_id, exercise_id, order_index, default_sets) VALUES (?, ?, ?, ?)',
        [templateId!, item.exercise_id, index, setsCount]
      );
    });
  });

  return templateId!;
}

export function deleteTemplate(id: number): void {
  const db = getDb();
  db.runSync('DELETE FROM workout_templates WHERE id = ?', [id]);
}

// ===================== WORKOUT SESSIONS =====================

export function startSessionFromTemplate(
  templateId: number,
  dateISO: string,
  isLive: boolean
): number {
  const db = getDb();
  const template = getTemplateById(templateId);
  if (!template) {
    throw new Error('Workout template not found.');
  }

  let newSessionId = 0;
  const now = new Date().toISOString();

  db.withTransactionSync(() => {
    const sessRes = db.runSync(
      `INSERT INTO workout_sessions (template_id, name, date, started_at, finished_at, is_live, notes)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        template.id,
        template.name,
        dateISO,
        isLive ? now : null,
        isLive ? null : now,
        isLive ? 1 : 0,
        null,
      ]
    );
    newSessionId = sessRes.lastInsertRowId;

    template.exercises.forEach((item, index) => {
      const seRes = db.runSync(
        'INSERT INTO session_exercises (session_id, exercise_id, order_index) VALUES (?, ?, ?)',
        [newSessionId, item.exercise_id, index]
      );
      const sessionExerciseId = seRes.lastInsertRowId;
      const setCount = Math.max(1, item.default_sets || 3);
      const exMeta = db.getFirstSync<{
        target_reps_min: number | null;
        target_reps_max: number | null;
      }>(
        'SELECT target_reps_min, target_reps_max FROM exercises WHERE id = ?',
        [item.exercise_id]
      );
      const defaultHighReps = getTargetHighReps(
        exMeta?.target_reps_min,
        exMeta?.target_reps_max
      );

      for (let s = 1; s <= setCount; s++) {
        db.runSync(
          `INSERT INTO workout_sets (session_exercise_id, set_number, weight, reps, rir_level, is_completed)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [sessionExerciseId, s, null, defaultHighReps, null, 0]
        );
      }
    });
  });

  return newSessionId;
}

export function startEmptySession(
  name: string,
  dateISO: string,
  isLive: boolean
): number {
  const db = getDb();
  const now = new Date().toISOString();
  const res = db.runSync(
    `INSERT INTO workout_sessions (template_id, name, date, started_at, finished_at, is_live, notes)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      null,
      name.trim() || 'Free Workout',
      dateISO,
      isLive ? now : null,
      isLive ? null : now,
      isLive ? 1 : 0,
      null,
    ]
  );
  return res.lastInsertRowId;
}

export function getLastSetsForExercise(
  exerciseId: number,
  excludeSessionId: number,
  beforeOrOnDate?: string
): PreviousSetHint[] {
  const db = getDb();
  const prevSession = beforeOrOnDate
    ? db.getFirstSync<{ id: number }>(
        `SELECT ws.id
         FROM workout_sessions ws
         JOIN session_exercises se ON se.session_id = ws.id
         JOIN workout_sets s ON s.session_exercise_id = se.id
         WHERE se.exercise_id = ?
           AND ws.id != ?
           AND ws.date <= ?
           AND (s.is_completed = 1 OR s.weight IS NOT NULL)
         ORDER BY ws.date DESC, ws.id DESC
         LIMIT 1`,
        [exerciseId, excludeSessionId, beforeOrOnDate]
      )
    : db.getFirstSync<{ id: number }>(
        `SELECT ws.id
         FROM workout_sessions ws
         JOIN session_exercises se ON se.session_id = ws.id
         JOIN workout_sets s ON s.session_exercise_id = se.id
         WHERE se.exercise_id = ?
           AND ws.id != ?
           AND (s.is_completed = 1 OR s.weight IS NOT NULL)
         ORDER BY ws.date DESC, ws.id DESC
         LIMIT 1`,
        [exerciseId, excludeSessionId]
      );

  if (!prevSession) return [];

  return db.getAllSync<PreviousSetHint>(
    `SELECT s.set_number, s.weight, s.reps, s.rir_level, s.is_completed
     FROM workout_sets s
     JOIN session_exercises se ON se.id = s.session_exercise_id
     WHERE se.session_id = ? AND se.exercise_id = ?
     ORDER BY s.set_number ASC`,
    [prevSession.id, exerciseId]
  );
}

export function getSessionDetail(sessionId: number): SessionDetail | null {
  const db = getDb();
  const session = db.getFirstSync<WorkoutSession>(
    'SELECT * FROM workout_sessions WHERE id = ?',
    [sessionId]
  );
  if (!session) return null;

  const sessionExercises = db.getAllSync<SessionExercise>(
    `SELECT se.*, e.name AS exercise_name, e.muscle_group AS muscle_group,
            COALESCE(e.default_rest_seconds, 120) AS default_rest_seconds,
            e.target_reps_min AS target_reps_min,
            e.target_reps_max AS target_reps_max
     FROM session_exercises se
     JOIN exercises e ON e.id = se.exercise_id
     WHERE se.session_id = ?
     ORDER BY se.order_index ASC`,
    [sessionId]
  );

  const exercises: SessionExerciseDetail[] = sessionExercises.map((se) => {
    const sets = db.getAllSync<WorkoutSet>(
      'SELECT * FROM workout_sets WHERE session_exercise_id = ? ORDER BY set_number ASC',
      [se.id]
    );
    const previousSets = getLastSetsForExercise(se.exercise_id, session.id, session.date);
    return {
      ...se,
      sets,
      previousSets,
    };
  });

  return { session, exercises };
}

export function getAllSessions(): WorkoutSessionSummary[] {
  const db = getDb();
  return db.getAllSync<WorkoutSessionSummary>(
    `SELECT
       ws.*,
       COUNT(DISTINCT se.id) AS exercise_count,
       COUNT(s.id) AS total_sets,
       COALESCE(SUM(CASE WHEN s.is_completed = 1 THEN 1 ELSE 0 END), 0) AS completed_sets,
       COALESCE(SUM(
         CASE WHEN s.is_completed = 1 AND s.weight IS NOT NULL AND s.reps IS NOT NULL
              THEN s.weight * s.reps ELSE 0 END
       ), 0) AS total_volume
     FROM workout_sessions ws
     LEFT JOIN session_exercises se ON se.session_id = ws.id
     LEFT JOIN workout_sets s ON s.session_exercise_id = se.id
     GROUP BY ws.id
     ORDER BY ws.date DESC, ws.id DESC`
  );
}

export function updateSet(
  setId: number,
  fields: {
    weight?: number | null;
    reps?: number | null;
    rir_level?: RirLevel | null;
    is_completed?: number;
  }
): void {
  const db = getDb();
  const sets: string[] = [];
  const values: Array<string | number | null> = [];

  if ('weight' in fields) {
    sets.push('weight = ?');
    values.push(fields.weight ?? null);
  }
  if ('reps' in fields) {
    sets.push('reps = ?');
    values.push(fields.reps ?? null);
  }
  if ('rir_level' in fields) {
    sets.push('rir_level = ?');
    values.push(fields.rir_level ?? null);
  }
  if ('is_completed' in fields) {
    sets.push('is_completed = ?');
    values.push(fields.is_completed ?? 0);
  }

  if (sets.length === 0) return;
  values.push(setId);
  db.runSync(`UPDATE workout_sets SET ${sets.join(', ')} WHERE id = ?`, values);
}

export function addSetToSessionExercise(sessionExerciseId: number): number {
  const db = getDb();
  const last = db.getFirstSync<{
    max_num: number | null;
    weight: number | null;
    reps: number | null;
    target_reps_min: number | null;
    target_reps_max: number | null;
  }>(
    `SELECT
       MAX(ws.set_number) AS max_num,
       (SELECT weight FROM workout_sets WHERE session_exercise_id = ? ORDER BY set_number DESC LIMIT 1) AS weight,
       (SELECT reps FROM workout_sets WHERE session_exercise_id = ? ORDER BY set_number DESC LIMIT 1) AS reps,
       e.target_reps_min AS target_reps_min,
       e.target_reps_max AS target_reps_max
     FROM session_exercises se
     JOIN exercises e ON e.id = se.exercise_id
     LEFT JOIN workout_sets ws ON ws.session_exercise_id = se.id
     WHERE se.id = ?`,
    [sessionExerciseId, sessionExerciseId, sessionExerciseId]
  );

  const fallbackReps = getTargetHighReps(
    last?.target_reps_min,
    last?.target_reps_max
  );
  const nextNum = (last?.max_num ?? 0) + 1;
  const res = db.runSync(
    `INSERT INTO workout_sets (session_exercise_id, set_number, weight, reps, rir_level, is_completed)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      sessionExerciseId,
      nextNum,
      last?.weight ?? null,
      last?.reps ?? fallbackReps,
      null,
      0,
    ]
  );
  return res.lastInsertRowId;
}

export function deleteSet(setId: number): void {
  const db = getDb();
  db.withTransactionSync(() => {
    const row = db.getFirstSync<{ session_exercise_id: number }>(
      'SELECT session_exercise_id FROM workout_sets WHERE id = ?',
      [setId]
    );
    if (!row) return;
    db.runSync('DELETE FROM workout_sets WHERE id = ?', [setId]);
    const remaining = db.getAllSync<{ id: number }>(
      'SELECT id FROM workout_sets WHERE session_exercise_id = ? ORDER BY set_number ASC',
      [row.session_exercise_id]
    );
    remaining.forEach((s, idx) => {
      db.runSync('UPDATE workout_sets SET set_number = ? WHERE id = ?', [idx + 1, s.id]);
    });
  });
}

export function addExerciseToSession(
  sessionId: number,
  exerciseId: number,
  defaultSets = 3
): number {
  const db = getDb();
  let sessionExerciseId = 0;

  db.withTransactionSync(() => {
    const maxOrder = db.getFirstSync<{ max_order: number | null }>(
      'SELECT MAX(order_index) AS max_order FROM session_exercises WHERE session_id = ?',
      [sessionId]
    )?.max_order;
    const nextOrder = maxOrder === null || maxOrder === undefined ? 0 : maxOrder + 1;

    const seRes = db.runSync(
      'INSERT INTO session_exercises (session_id, exercise_id, order_index) VALUES (?, ?, ?)',
      [sessionId, exerciseId, nextOrder]
    );
    sessionExerciseId = seRes.lastInsertRowId;

    const count = Math.max(1, defaultSets);
    const exMeta = db.getFirstSync<{
      target_reps_min: number | null;
      target_reps_max: number | null;
    }>('SELECT target_reps_min, target_reps_max FROM exercises WHERE id = ?', [
      exerciseId,
    ]);
    const defaultHighReps = getTargetHighReps(
      exMeta?.target_reps_min,
      exMeta?.target_reps_max
    );

    for (let s = 1; s <= count; s++) {
      db.runSync(
        `INSERT INTO workout_sets (session_exercise_id, set_number, weight, reps, rir_level, is_completed)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [sessionExerciseId, s, null, defaultHighReps, null, 0]
      );
    }
  });

  return sessionExerciseId;
}

export function removeExerciseFromSession(sessionExerciseId: number): void {
  const db = getDb();
  db.withTransactionSync(() => {
    const row = db.getFirstSync<{ session_id: number }>(
      'SELECT session_id FROM session_exercises WHERE id = ?',
      [sessionExerciseId]
    );
    if (!row) return;
    db.runSync('DELETE FROM session_exercises WHERE id = ?', [sessionExerciseId]);
    const remaining = db.getAllSync<{ id: number }>(
      'SELECT id FROM session_exercises WHERE session_id = ? ORDER BY order_index ASC',
      [row.session_id]
    );
    remaining.forEach((se, idx) => {
      db.runSync('UPDATE session_exercises SET order_index = ? WHERE id = ?', [idx, se.id]);
    });
  });
}

export function moveSessionExercise(
  sessionId: number,
  sessionExerciseId: number,
  direction: 'up' | 'down'
): void {
  const db = getDb();
  db.withTransactionSync(() => {
    const list = db.getAllSync<{ id: number }>(
      'SELECT id FROM session_exercises WHERE session_id = ? ORDER BY order_index ASC',
      [sessionId]
    );
    const idx = list.findIndex((item) => item.id === sessionExerciseId);
    if (idx === -1) return;
    const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
    if (targetIdx < 0 || targetIdx >= list.length) return;
    const swapped = [...list];
    const [moved] = swapped.splice(idx, 1);
    swapped.splice(targetIdx, 0, moved);
    swapped.forEach((item, order) => {
      db.runSync('UPDATE session_exercises SET order_index = ? WHERE id = ?', [order, item.id]);
    });
  });
}

export function updateSessionMeta(
  sessionId: number,
  fields: { name?: string; date?: string; notes?: string | null }
): void {
  const db = getDb();
  const updates: string[] = [];
  const values: Array<string | number | null> = [];
  if (fields.name !== undefined) {
    updates.push('name = ?');
    values.push(fields.name.trim() || 'Workout');
  }
  if (fields.date !== undefined) {
    updates.push('date = ?');
    values.push(fields.date);
  }
  if (fields.notes !== undefined) {
    updates.push('notes = ?');
    values.push(fields.notes?.trim() || null);
  }
  if (updates.length === 0) return;
  values.push(sessionId);
  db.runSync(`UPDATE workout_sessions SET ${updates.join(', ')} WHERE id = ?`, values);
}

export function finishSession(sessionId: number): void {
  const db = getDb();
  db.runSync(
    'UPDATE workout_sessions SET finished_at = ?, is_live = 0 WHERE id = ?',
    [new Date().toISOString(), sessionId]
  );
}

export function deleteSession(sessionId: number): void {
  const db = getDb();
  db.runSync('DELETE FROM workout_sessions WHERE id = ?', [sessionId]);
}

export function getActiveLiveSession(): WorkoutSession | null {
  const db = getDb();
  return (
    db.getFirstSync<WorkoutSession>(
      'SELECT * FROM workout_sessions WHERE is_live = 1 AND finished_at IS NULL ORDER BY id DESC LIMIT 1'
    ) ?? null
  );
}

// ===================== APP STATE (REST TIMER) =====================

const REST_TIMER_KEY = 'active_rest_timer';

export function getRestTimerState(): ActiveRestTimerState | null {
  const db = getDb();
  const row = db.getFirstSync<{ value: string }>(
    'SELECT value FROM app_state WHERE key = ?',
    [REST_TIMER_KEY]
  );
  if (!row) return null;
  try {
    const parsed = JSON.parse(row.value) as ActiveRestTimerState;
    if (
      typeof parsed?.endTimeMs === 'number' &&
      typeof parsed?.totalDurationSec === 'number'
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function saveRestTimerState(state: ActiveRestTimerState): void {
  const db = getDb();
  db.runSync(
    'INSERT OR REPLACE INTO app_state (key, value) VALUES (?, ?)',
    [REST_TIMER_KEY, JSON.stringify(state)]
  );
}

export function clearRestTimerState(): void {
  const db = getDb();
  db.runSync('DELETE FROM app_state WHERE key = ?', [REST_TIMER_KEY]);
}

// ===================== STATISTICS =====================

export function getOverallStats(): OverallStats {
  const db = getDb();
  const sevenDaysAgo = shiftDateISO(getTodayISO(), -6);

  const row = db.getFirstSync<{
    totalWorkouts: number;
    workoutsLast7Days: number;
  }>(
    `SELECT
       COUNT(*) AS totalWorkouts,
       COALESCE(SUM(CASE WHEN date >= ? THEN 1 ELSE 0 END), 0) AS workoutsLast7Days
     FROM workout_sessions`,
    [sevenDaysAgo]
  );

  const setRow = db.getFirstSync<{
    totalCompletedSets: number;
    totalVolume: number;
  }>(
    `SELECT
       COUNT(*) AS totalCompletedSets,
       COALESCE(SUM(CASE WHEN weight IS NOT NULL AND reps IS NOT NULL THEN weight * reps ELSE 0 END), 0) AS totalVolume
     FROM workout_sets
     WHERE is_completed = 1`
  );

  return {
    totalWorkouts: row?.totalWorkouts ?? 0,
    workoutsLast7Days: row?.workoutsLast7Days ?? 0,
    totalCompletedSets: setRow?.totalCompletedSets ?? 0,
    totalVolume: setRow?.totalVolume ?? 0,
  };
}

export function getExerciseStats(exerciseId: number): ExerciseStatsSummary | null {
  const exercise = getExerciseById(exerciseId);
  if (!exercise) return null;

  const db = getDb();
  const rows = db.getAllSync<{
    sessionId: number;
    date: string;
    sessionName: string;
    weight: number | null;
    reps: number | null;
    rir_level: RirLevel | null;
    is_completed: number;
  }>(
    `SELECT
       ws.id AS sessionId,
       ws.date AS date,
       ws.name AS sessionName,
       s.weight AS weight,
       s.reps AS reps,
       s.rir_level AS rir_level,
       s.is_completed AS is_completed
     FROM workout_sets s
     JOIN session_exercises se ON se.id = s.session_exercise_id
     JOIN workout_sessions ws ON ws.id = se.session_id
     WHERE se.exercise_id = ?
       AND (s.is_completed = 1 OR (s.weight IS NOT NULL AND s.weight > 0))
     ORDER BY ws.date ASC, ws.id ASC, s.set_number ASC`,
    [exerciseId]
  );

  const bySession = new Map<number, ExerciseStatPoint>();
  const rirDistribution: Record<RirLevel, number> = {
    easy: 0,
    medium: 0,
    hard: 0,
    failure: 0,
  };

  let prWeight = 0;
  let best1RM = 0;
  let totalCompletedSets = 0;

  for (const r of rows) {
    const w = r.weight ?? 0;
    const reps = r.reps ?? 0;
    const est1RM = w > 0 && reps > 0 ? calculate1RM(w, reps) : w;
    const vol = w > 0 && reps > 0 ? w * reps : 0;

    if (w > prWeight) prWeight = w;
    if (est1RM > best1RM) best1RM = est1RM;
    if (r.is_completed === 1) totalCompletedSets += 1;
    if (r.rir_level && r.rir_level in rirDistribution) {
      rirDistribution[r.rir_level] += 1;
    }

    const existing = bySession.get(r.sessionId);
    if (!existing) {
      bySession.set(r.sessionId, {
        sessionId: r.sessionId,
        date: r.date,
        sessionName: r.sessionName,
        maxWeight: w,
        estimated1RM: est1RM,
        totalVolume: vol,
        completedSets: r.is_completed === 1 ? 1 : 0,
      });
    } else {
      existing.maxWeight = Math.max(existing.maxWeight, w);
      existing.estimated1RM = Math.max(existing.estimated1RM, est1RM);
      existing.totalVolume += vol;
      if (r.is_completed === 1) existing.completedSets += 1;
    }
  }

  const points = Array.from(bySession.values());
  const bestSessionVolume = points.reduce(
    (max, p) => Math.max(max, p.totalVolume),
    0
  );

  return {
    exercise,
    points,
    prWeight,
    best1RM,
    bestSessionVolume,
    totalCompletedSets,
    rirDistribution,
  };
}
