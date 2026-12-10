import { RirLevel } from '../types/models';

export const COLORS = {
  bg: '#0B0F17',
  card: '#141B29',
  surface: '#1D273B',
  surfaceHover: '#24314A',
  border: '#26324A',
  primary: '#3B82F6',
  primarySoft: 'rgba(59, 130, 246, 0.16)',
  success: '#22C55E',
  successSoft: 'rgba(34, 197, 94, 0.16)',
  warning: '#F59E0B',
  warningSoft: 'rgba(245, 158, 11, 0.16)',
  danger: '#EF4444',
  dangerSoft: 'rgba(239, 68, 68, 0.16)',
  text: '#F8FAFC',
  textSecondary: '#94A3B8',
  textMuted: '#64748B',
} as const;

export interface RirOption {
  key: RirLevel;
  label: string;
  shortLabel: string;
  rirRange: string;
  description: string;
  color: string;
  bg: string;
}

export const RIR_OPTIONS: RirOption[] = [
  {
    key: 'easy',
    label: 'Easy',
    shortLabel: 'Easy',
    rirRange: '4+ RIR',
    description: '4 or more reps left in the tank',
    color: '#22C55E',
    bg: 'rgba(34, 197, 94, 0.16)',
  },
  {
    key: 'medium',
    label: 'Medium',
    shortLabel: 'Medium',
    rirRange: '2-3 RIR',
    description: '2-3 reps left in reserve',
    color: '#F59E0B',
    bg: 'rgba(245, 158, 11, 0.16)',
  },
  {
    key: 'hard',
    label: 'Hard',
    shortLabel: 'Hard',
    rirRange: '1 RIR',
    description: 'Only 1 rep left in reserve',
    color: '#F97316',
    bg: 'rgba(249, 115, 22, 0.16)',
  },
  {
    key: 'failure',
    label: 'Failure',
    shortLabel: 'Failure',
    rirRange: '0 RIR',
    description: 'Reached failure / no reps left',
    color: '#EF4444',
    bg: 'rgba(239, 68, 68, 0.16)',
  },
];

export const RIR_MAP: Record<RirLevel, RirOption> = {
  easy: RIR_OPTIONS[0],
  medium: RIR_OPTIONS[1],
  hard: RIR_OPTIONS[2],
  failure: RIR_OPTIONS[3],
};

export const MUSCLE_GROUPS = [
  'Chest',
  'Back',
  'Legs',
  'Shoulders',
  'Biceps',
  'Triceps',
  'Core',
  'Other',
] as const;

export const LEGACY_MUSCLE_MAP: Record<string, string> = {
  'Göğüs': 'Chest',
  'Sırt': 'Back',
  'Bacak': 'Legs',
  'Omuz': 'Shoulders',
  'Karın': 'Core',
  'Diğer': 'Other',
};

export function normalizeMuscleGroup(value: string): string {
  const trimmed = value.trim();
  return LEGACY_MUSCLE_MAP[trimmed] ?? (trimmed || 'Other');
}
