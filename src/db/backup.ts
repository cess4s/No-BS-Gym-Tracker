import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';
import { getDb } from './database';
import { normalizeMuscleGroup } from '../theme/colors';
import {
  BackupPayload,
  Exercise,
  TemplateExercise,
  WorkoutSession,
  WorkoutSet,
  WorkoutTemplate,
} from '../types/models';
import { getTodayISO } from '../utils/date';

export function buildBackupPayload(): BackupPayload {
  const db = getDb();
  return {
    schemaVersion: 1,
    app: 'GymTracker',
    exportedAt: new Date().toISOString(),
    data: {
      exercises: db.getAllSync<Exercise>('SELECT * FROM exercises ORDER BY id ASC'),
      workout_templates: db.getAllSync<WorkoutTemplate>(
        'SELECT * FROM workout_templates ORDER BY id ASC'
      ),
      template_exercises: db.getAllSync<
        Omit<TemplateExercise, 'exercise_name' | 'muscle_group'>
      >('SELECT * FROM template_exercises ORDER BY id ASC'),
      workout_sessions: db.getAllSync<WorkoutSession>(
        'SELECT * FROM workout_sessions ORDER BY id ASC'
      ),
      session_exercises: db.getAllSync<{
        id: number;
        session_id: number;
        exercise_id: number;
        order_index: number;
      }>('SELECT * FROM session_exercises ORDER BY id ASC'),
      workout_sets: db.getAllSync<WorkoutSet>(
        'SELECT * FROM workout_sets ORDER BY id ASC'
      ),
    },
  };
}

export async function exportBackupToJson(): Promise<{
  fileUri: string;
  counts: { exercises: number; templates: number; sessions: number; sets: number };
}> {
  const payload = buildBackupPayload();
  const fileName = `gymtracker-backup-${getTodayISO()}.json`;
  const baseDir = FileSystem.cacheDirectory ?? FileSystem.documentDirectory;
  if (!baseDir) {
    throw new Error('Could not access device storage.');
  }
  const fileUri = `${baseDir}${fileName}`;
  await FileSystem.writeAsStringAsync(fileUri, JSON.stringify(payload, null, 2), {
    encoding: FileSystem.EncodingType.UTF8,
  });

  const canShare = await Sharing.isAvailableAsync();
  if (canShare) {
    await Sharing.shareAsync(fileUri, {
      mimeType: 'application/json',
      dialogTitle: 'Save / Share GymTracker Backup',
      UTI: 'public.json',
    });
  }

  return {
    fileUri,
    counts: {
      exercises: payload.data.exercises.length,
      templates: payload.data.workout_templates.length,
      sessions: payload.data.workout_sessions.length,
      sets: payload.data.workout_sets.length,
    },
  };
}

function validateBackupPayload(raw: unknown): raw is BackupPayload {
  if (!raw || typeof raw !== 'object') return false;
  const obj = raw as Record<string, unknown>;
  if (obj.schemaVersion !== 1 || !obj.data || typeof obj.data !== 'object') {
    return false;
  }
  const data = obj.data as Record<string, unknown>;
  const requiredArrays = [
    'exercises',
    'workout_templates',
    'template_exercises',
    'workout_sessions',
    'session_exercises',
    'workout_sets',
  ];
  return requiredArrays.every((key) => Array.isArray(data[key]));
}

export function restoreBackupPayload(payload: BackupPayload): {
  exercises: number;
  templates: number;
  sessions: number;
  sets: number;
} {
  const db = getDb();
  const { data } = payload;

  db.withTransactionSync(() => {
    db.runSync('DELETE FROM workout_sets');
    db.runSync('DELETE FROM session_exercises');
    db.runSync('DELETE FROM workout_sessions');
    db.runSync('DELETE FROM template_exercises');
    db.runSync('DELETE FROM workout_templates');
    db.runSync('DELETE FROM exercises');

    for (const ex of data.exercises) {
      db.runSync(
        'INSERT INTO exercises (id, name, muscle_group, notes, default_rest_seconds, target_reps_min, target_reps_max, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [
          ex.id,
          ex.name,
          normalizeMuscleGroup(ex.muscle_group),
          ex.notes ?? null,
          ex.default_rest_seconds ?? 120,
          ex.target_reps_min ?? null,
          ex.target_reps_max ?? null,
          ex.created_at,
        ]
      );
    }

    for (const tpl of data.workout_templates) {
      db.runSync(
        'INSERT INTO workout_templates (id, name, notes, created_at) VALUES (?, ?, ?, ?)',
        [tpl.id, tpl.name, tpl.notes ?? null, tpl.created_at]
      );
    }

    for (const te of data.template_exercises) {
      db.runSync(
        'INSERT INTO template_exercises (id, template_id, exercise_id, order_index, default_sets) VALUES (?, ?, ?, ?, ?)',
        [te.id, te.template_id, te.exercise_id, te.order_index, te.default_sets ?? 3]
      );
    }

    for (const ws of data.workout_sessions) {
      db.runSync(
        'INSERT INTO workout_sessions (id, template_id, name, date, started_at, finished_at, is_live, notes) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
        [
          ws.id,
          ws.template_id ?? null,
          ws.name,
          ws.date,
          ws.started_at ?? null,
          ws.finished_at ?? null,
          ws.is_live ?? 0,
          ws.notes ?? null,
        ]
      );
    }

    for (const se of data.session_exercises) {
      db.runSync(
        'INSERT INTO session_exercises (id, session_id, exercise_id, order_index) VALUES (?, ?, ?, ?)',
        [se.id, se.session_id, se.exercise_id, se.order_index]
      );
    }

    for (const s of data.workout_sets) {
      db.runSync(
        'INSERT INTO workout_sets (id, session_exercise_id, set_number, weight, reps, rir_level, is_completed) VALUES (?, ?, ?, ?, ?, ?, ?)',
        [
          s.id,
          s.session_exercise_id,
          s.set_number,
          s.weight ?? null,
          s.reps ?? null,
          s.rir_level ?? null,
          s.is_completed ?? 0,
        ]
      );
    }
  });

  return {
    exercises: data.exercises.length,
    templates: data.workout_templates.length,
    sessions: data.workout_sessions.length,
    sets: data.workout_sets.length,
  };
}

export async function pickAndImportBackupFromJson(): Promise<{
  cancelled: boolean;
  counts?: { exercises: number; templates: number; sessions: number; sets: number };
}> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
  });

  if (result.canceled || !result.assets || result.assets.length === 0) {
    return { cancelled: true };
  }

  const asset = result.assets[0];
  const content = await FileSystem.readAsStringAsync(asset.uri, {
    encoding: FileSystem.EncodingType.UTF8,
  });

  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error('Selected file is not valid JSON.');
  }

  if (!validateBackupPayload(parsed)) {
    throw new Error('Backup file format is not compatible with No BS GymTracker.');
  }

  const counts = restoreBackupPayload(parsed);
  return { cancelled: false, counts };
}
