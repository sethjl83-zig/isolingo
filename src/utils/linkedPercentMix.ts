/**
 * Linked percentage steppers. Two types always total 100. More than two types
 * step independently, each from 0 to 100, so a later mix can drop the link.
 */

export const PERCENT_MIN = 0;
export const PERCENT_MAX = 100;

export function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return PERCENT_MIN;
  return Math.max(PERCENT_MIN, Math.min(PERCENT_MAX, Math.round(value)));
}

export function stepLinkedMix(
  values: readonly number[],
  index: number,
  delta: number,
): number[] {
  if (index < 0 || index >= values.length || delta === 0) return [...values];
  const next = values.map(clampPercent);
  if (next.length === 2) {
    const other = index === 0 ? 1 : 0;
    const stepped = clampPercent(next[index] + delta);
    next[index] = stepped;
    next[other] = PERCENT_MAX - stepped;
    return next;
  }
  next[index] = clampPercent(next[index] + delta);
  return next;
}

/** Hold timing: one step on press, then faster repeats while the button stays down. */
export const HOLD_START_MS = 400;
export const HOLD_SLOW_MS = 120;
export const HOLD_FAST_AFTER_MS = 1200;
export const HOLD_FAST_MS = 50;
