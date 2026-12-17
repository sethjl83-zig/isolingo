/**
 * What the Start screen shows. No navigation and no saved data.
 * A list of 10 or fewer words studies the whole list, so the size pills hide.
 * A longer list offers 10, 15, 20, and 25, dropping any size the list cannot fill.
 */

export const START_DECK_SIZES = [10, 15, 20, 25] as const;

export type StartDeckSize = (typeof START_DECK_SIZES)[number];

export function wordCountLabel(count: number): string {
  return count === 1 ? '1 word' : `${count} words`;
}

/** Sizes the learner can pick. Empty when the list is short enough to study whole. */
export function startDeckPills(wordCount: number): StartDeckSize[] {
  if (!Number.isFinite(wordCount) || wordCount <= 10) return [];
  return START_DECK_SIZES.filter(size => size <= wordCount);
}

/** The largest pill that fits. Null when the pills are hidden. */
export function defaultStartDeckSize(wordCount: number): StartDeckSize | null {
  const pills = startDeckPills(wordCount);
  return pills.length === 0 ? null : pills[pills.length - 1];
}

/** Shown in place of the pills when the whole list is the deck. */
export function studyingAllLine(wordCount: number): string | null {
  if (!Number.isFinite(wordCount) || wordCount > 10) return null;
  return `Studying all ${wordCountLabel(wordCount)}.`;
}

export type StartActions =
  | { kind: 'start'; primaryLabel: 'Start'; secondaryLabel: null }
  | { kind: 'continue'; primaryLabel: string; secondaryLabel: 'Start New' };

export function startActions(hasSavedDeck: boolean, savedDeckWordCount: number): StartActions {
  if (!hasSavedDeck) {
    return { kind: 'start', primaryLabel: 'Start', secondaryLabel: null };
  }
  return {
    kind: 'continue',
    primaryLabel: `Continue (${wordCountLabel(savedDeckWordCount)})`,
    secondaryLabel: 'Start New',
  };
}
