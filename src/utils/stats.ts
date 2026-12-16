/**
 * Epley 1RM tahmini: 1 tekrar için ağırlığın kendisi, >1 tekrar için w * (1 + r/30).
 */
export function calculate1RM(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return Number(weight.toFixed(1));
  return Number((weight * (1 + reps / 30)).toFixed(1));
}

export function calculateSetVolume(weight: number | null, reps: number | null): number {
  if (!weight || !reps || weight <= 0 || reps <= 0) return 0;
  return weight * reps;
}

export function formatWeight(value: number): string {
  if (!Number.isFinite(value)) return '0';
  return Number.isInteger(value) ? String(value) : value.toFixed(1);
}

export function formatVolume(volume: number): string {
  if (volume >= 1000) {
    return `${(volume / 1000).toFixed(1)}t`;
  }
  return `${Math.round(volume)} kg`;
}

export function formatTargetReps(
  min?: number | null,
  max?: number | null
): string | null {
  const hasMin = typeof min === 'number' && min > 0;
  const hasMax = typeof max === 'number' && max > 0;
  if (hasMin && hasMax) {
    return min === max ? `${min} reps` : `${min}-${max} reps`;
  }
  if (hasMax) return `${max} reps`;
  if (hasMin) return `${min}+ reps`;
  return null;
}

export function getTargetHighReps(
  min?: number | null,
  max?: number | null
): number | null {
  if (typeof max === 'number' && max > 0) return max;
  if (typeof min === 'number' && min > 0) return min;
  return null;
}
