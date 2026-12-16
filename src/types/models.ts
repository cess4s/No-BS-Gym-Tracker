export type RirLevel = 'easy' | 'medium' | 'hard' | 'failure';

export interface Exercise {
  id: number;
  name: string;
  muscle_group: string;
  notes: string | null;
  default_rest_seconds: number;
  target_reps_min: number | null;
  target_reps_max: number | null;
  created_at: string;
}

export interface WorkoutTemplate {
  id: number;
  name: string;
  notes: string | null;
  created_at: string;
}

export interface TemplateExercise {
  id: number;
  template_id: number;
  exercise_id: number;
  order_index: number;
  default_sets: number;
  exercise_name?: string;
  muscle_group?: string;
}

export interface TemplateWithExercises extends WorkoutTemplate {
  exercises: TemplateExercise[];
}

export interface WorkoutSession {
  id: number;
  template_id: number | null;
  name: string;
  date: string; // YYYY-MM-DD
  started_at: string | null;
  finished_at: string | null;
  is_live: number; // 1 = live, 0 = manual/past
  notes: string | null;
}

export interface WorkoutSessionSummary extends WorkoutSession {
  exercise_count: number;
  total_sets: number;
  completed_sets: number;
  total_volume: number;
}

export interface SessionExercise {
  id: number;
  session_id: number;
  exercise_id: number;
  order_index: number;
  exercise_name: string;
  muscle_group: string;
  default_rest_seconds: number;
  target_reps_min: number | null;
  target_reps_max: number | null;
}

export interface WorkoutSet {
  id: number;
  session_exercise_id: number;
  set_number: number;
  weight: number | null;
  reps: number | null;
  rir_level: RirLevel | null;
  is_completed: number; // 0 or 1
}

export interface PreviousSetHint {
  set_number: number;
  weight: number | null;
  reps: number | null;
  rir_level: RirLevel | null;
  is_completed?: number;
}

export type ProgressionAction = 'increase_weight' | 'increase_reps' | 'consolidate';

export interface ProgressionSuggestion {
  action: ProgressionAction;
  weight: number;
  reps: number;
  deltaWeight: number;
  reason: string;
}

export interface SessionExerciseDetail extends SessionExercise {
  sets: WorkoutSet[];
  previousSets: PreviousSetHint[];
}

export interface SessionDetail {
  session: WorkoutSession;
  exercises: SessionExerciseDetail[];
}

export interface OverallStats {
  totalWorkouts: number;
  workoutsLast7Days: number;
  totalCompletedSets: number;
  totalVolume: number;
}

export interface ExerciseStatPoint {
  sessionId: number;
  date: string;
  sessionName: string;
  maxWeight: number;
  estimated1RM: number;
  totalVolume: number;
  completedSets: number;
}

export interface ExerciseStatsSummary {
  exercise: Exercise;
  points: ExerciseStatPoint[];
  prWeight: number;
  best1RM: number;
  bestSessionVolume: number;
  totalCompletedSets: number;
  rirDistribution: Record<RirLevel, number>;
}

export interface ActiveRestTimerState {
  endTimeMs: number;
  totalDurationSec: number;
  exerciseName: string | null;
  defaultSeconds: number;
}

export interface BackupExercise
  extends Omit<
    Exercise,
    'default_rest_seconds' | 'target_reps_min' | 'target_reps_max'
  > {
  default_rest_seconds?: number;
  target_reps_min?: number | null;
  target_reps_max?: number | null;
}

export interface BackupPayload {
  schemaVersion: 1;
  app: 'GymTracker';
  exportedAt: string;
  data: {
    exercises: BackupExercise[];
    workout_templates: WorkoutTemplate[];
    template_exercises: Omit<TemplateExercise, 'exercise_name' | 'muscle_group'>[];
    workout_sessions: WorkoutSession[];
    session_exercises: Omit<
      SessionExercise,
      | 'exercise_name'
      | 'muscle_group'
      | 'default_rest_seconds'
      | 'target_reps_min'
      | 'target_reps_max'
    >[];
    workout_sets: WorkoutSet[];
  };
}
