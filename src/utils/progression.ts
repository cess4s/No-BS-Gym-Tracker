import { PreviousSetHint, ProgressionSuggestion } from '../types/models';

function roundToHalfKg(value: number): number {
  return Math.round(value * 2) / 2;
}

/**
 * Computes a gym-independent weight increment scaled to the exercise's current load
 * (assuming dumbbells are logged per single hand).
 */
export function getWeightIncrement(
  weight: number,
  isEasyOverride = false
): number {
  if (weight < 5) return isEasyOverride ? 1 : 0.5;
  if (weight < 15) return isEasyOverride ? 2 : 1;
  if (weight < 25) return isEasyOverride ? 3 : 2;
  if (weight < 120) return isEasyOverride ? 5 : 2.5;
  return isEasyOverride ? 7.5 : 5;
}

interface WorkingSet {
  set_number: number;
  weight: number;
  reps: number;
  rir_level: PreviousSetHint['rir_level'];
}

/**
 * Double Progression + RIR suggestion engine:
 * 1. Full Trigger: all working sets >= targetMax and last set is not Failure -> increase weight, reset to targetMin.
 * 2. Peak Set / AMRAP Trigger: >=1 set reached targetMax and all sets >= targetMin (and not all Failure) -> increase weight, reset to targetMin.
 * 3. Consolidation Rule: any working set < targetMin (fatigue drop) -> hold weight, bring all sets to targetMin+.
 * 4. In-range steady build: all sets in [targetMin, targetMax) -> hold weight, push +1 rep (or consolidate if all Failure).
 */
export function calculateProgressionSuggestion(
  previousSets: PreviousSetHint[],
  targetMin?: number | null,
  targetMax?: number | null
): ProgressionSuggestion | null {
  const valid = previousSets.filter(
    (s): s is WorkingSet & { is_completed?: number } =>
      typeof s.weight === 'number' &&
      s.weight > 0 &&
      typeof s.reps === 'number' &&
      s.reps > 0
  );

  if (valid.length === 0) return null;

  const hasCompleted = valid.some((s) => s.is_completed === 1);
  const completedPool = hasCompleted
    ? valid.filter((s) => s.is_completed === 1)
    : valid;

  if (completedPool.length === 0) return null;

  const maxLoggedWeight = Math.max(...completedPool.map((s) => s.weight));
  // Exclude obvious light warmup sets (<65% of top working weight)
  const workingSets = completedPool.filter(
    (s) => s.weight >= maxLoggedWeight * 0.65
  );
  if (workingSets.length === 0) return null;

  // Use top working weight as base load (supports pyramid or straight sets cleanly)
  const baseWeight = roundToHalfKg(maxLoggedWeight);
  const lastSet = workingSets[workingSets.length - 1];
  const lastSetFailure = lastSet.rir_level === 'failure';
  const allFailure = workingSets.every((s) => s.rir_level === 'failure');
  const allEasy = workingSets.every((s) => s.rir_level === 'easy');

  const normalInc = getWeightIncrement(baseWeight, false);
  const easyInc = getWeightIncrement(baseWeight, true);

  const hasMin = typeof targetMin === 'number' && targetMin > 0;
  const hasMax = typeof targetMax === 'number' && targetMax > 0;

  if (hasMin || hasMax) {
    const minReps = hasMin ? targetMin! : targetMax!;
    const maxReps = hasMax ? targetMax! : targetMin!;

    const allReachedMax = workingSets.every((s) => s.reps >= maxReps);
    const anyReachedMax = workingSets.some((s) => s.reps >= maxReps);
    const noneBelowMin = workingSets.every((s) => s.reps >= minReps);
    const bestReps = Math.max(...workingSets.map((s) => s.reps));

    // Rule 1: Every set felt easy and stayed above minimum -> jump with easy increment
    if (allEasy && noneBelowMin) {
      const nextWeight = roundToHalfKg(baseWeight + easyInc);
      return {
        action: 'increase_weight',
        weight: nextWeight,
        reps: minReps,
        deltaWeight: roundToHalfKg(nextWeight - baseWeight),
        reason: 'All sets felt easy — increase weight',
      };
    }

    // Rule 2: Full Trigger — all sets hit top of range and last set wasn't failure
    if (allReachedMax && !lastSetFailure) {
      const nextWeight = roundToHalfKg(baseWeight + normalInc);
      return {
        action: 'increase_weight',
        weight: nextWeight,
        reps: minReps,
        deltaWeight: roundToHalfKg(nextWeight - baseWeight),
        reason: 'Hit top of rep range on all sets',
      };
    }

    // Rule 3: Hit top reps on all sets, but last set hit failure -> consolidate cleanly
    if (allReachedMax && lastSetFailure) {
      return {
        action: 'consolidate',
        weight: baseWeight,
        reps: maxReps,
        deltaWeight: 0,
        reason: 'Last set hit failure — consolidate cleanly',
      };
    }

    // Rule 4: Peak Set / AMRAP Trigger — >=1 set hit max and no set fell below min
    if (anyReachedMax && noneBelowMin && !allFailure) {
      const nextWeight = roundToHalfKg(baseWeight + normalInc);
      return {
        action: 'increase_weight',
        weight: nextWeight,
        reps: minReps,
        deltaWeight: roundToHalfKg(nextWeight - baseWeight),
        reason: 'Hit max reps & stayed above min on all sets',
      };
    }

    // Rule 5: Consolidation Rule — at least one set dropped below targetMin
    if (!noneBelowMin) {
      return {
        action: 'consolidate',
        weight: baseWeight,
        reps: minReps,
        deltaWeight: 0,
        reason: `Keep weight — bring all sets to ${minReps}+ reps`,
      };
    }

    // Rule 6: All sets in [minReps, maxReps) — build reps
    if (allFailure) {
      return {
        action: 'consolidate',
        weight: baseWeight,
        reps: bestReps,
        deltaWeight: 0,
        reason: 'Sets hit failure — hold weight & build control',
      };
    }

    const nextReps = Math.min(maxReps, bestReps + 1);
    return {
      action: 'increase_reps',
      weight: baseWeight,
      reps: nextReps,
      deltaWeight: 0,
      reason: `Keep weight — push toward ${maxReps} reps`,
    };
  }

  // Fallback when no target rep range is configured for the exercise
  const lastMaxReps = Math.max(...workingSets.map((s) => s.reps));
  if (allEasy) {
    const nextWeight = roundToHalfKg(baseWeight + normalInc);
    return {
      action: 'increase_weight',
      weight: nextWeight,
      reps: lastMaxReps,
      deltaWeight: roundToHalfKg(nextWeight - baseWeight),
      reason: 'Previous session felt easy',
    };
  }
  if (allFailure) {
    return {
      action: 'consolidate',
      weight: baseWeight,
      reps: lastMaxReps,
      deltaWeight: 0,
      reason: 'Previous sets hit failure — hold weight',
    };
  }
  return {
    action: 'increase_reps',
    weight: baseWeight,
    reps: lastMaxReps + 1,
    deltaWeight: 0,
    reason: 'Keep weight — push +1 rep',
  };
}
