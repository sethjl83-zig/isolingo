/**
 * What the Start screen shows for deck size and the launch button.
 * A list of 10 or fewer words studies the whole list, so the size pills hide.
 * A longer list offers 10, 15, 20, and 25, dropping any size the list cannot fill.
 */

export const START_DECK_SIZES = [10, 15, 20, 25] as const;

export type StartDeckSize = (typeof START_DECK_SIZES)[number];

export function wordCountLabel(count: number): string {
  return count === 1 ? '1 word' : `${count} words`;
}

/** Count under the list name. Gender counts nouns. */
export function startCountLabel(count: number, isGender: boolean): string {
  const n = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  if (!isGender) return wordCountLabel(n);
  return n === 1 ? '1 noun' : `${n} nouns`;
}

export function startEmptyMessage(isGender: boolean): string {
  return isGender ? 'No lists with nouns yet' : 'No lists with words yet';
}

/**
 * Ids Continue can reopen, in their saved order.
 * No saved deck, an emptied deck, or a deck with nothing left is not a Continue.
 */
export function continueDeckIds(kept: readonly string[] | null | undefined): string[] | null {
  if (!kept || kept.length === 0) return null;
  return [...kept];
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

function largestFitting(saved: number, eligibleCount: number): StartDeckSize | null {
  const pills = startDeckPills(eligibleCount);
  const largest = pills[pills.length - 1];
  if (!largest) return null;
  if (saved >= largest) return largest;
  for (let i = pills.length - 1; i >= 0; i--) {
    if (pills[i] <= saved) return pills[i];
  }
  return largest;
}

/** A saved size the list can no longer fill becomes the largest pill that fits. */
export function snappedDeckSize(saved: number | null, eligibleCount: number): StartDeckSize | null {
  if (!Number.isFinite(eligibleCount) || eligibleCount <= 10) return null;
  const pills = startDeckPills(eligibleCount);
  const largest = pills[pills.length - 1];
  if (!largest) return null;
  if (saved == null || saved <= 0) return largest;
  return largestFitting(saved, eligibleCount);
}

/** How many words a fresh Start deck draws. Ten or fewer eligible words uses all of them. */
export function freshDeckCount(eligibleCount: number, chosenSize: number): number {
  if (!Number.isFinite(eligibleCount) || eligibleCount <= 0) return 0;
  if (eligibleCount <= 10) return Math.floor(eligibleCount);
  return largestFitting(chosenSize, eligibleCount) ?? eligibleCount;
}

/** Shown in place of the pills when the whole list is the deck. */
export function studyingAllLine(wordCount: number): string | null {
  if (!Number.isFinite(wordCount) || wordCount > 10) return null;
  return `Studying all ${wordCountLabel(wordCount)}.`;
}

export type StartActions =
  | { kind: 'start'; primaryLabel: 'Start'; continueLabel: null; newDeckLabel: null; replaceLine: null }
  | {
      kind: 'continue';
      primaryLabel: 'Continue';
      continueLabel: 'Continue';
      newDeckLabel: 'Start new deck';
      replaceLine: 'Replaces your saved deck';
    };

export function startActions(hasSavedDeck: boolean, savedDeckWordCount: number): StartActions {
  const count = Number.isFinite(savedDeckWordCount) ? Math.max(0, Math.floor(savedDeckWordCount)) : 0;
  if (!hasSavedDeck || count < 1) {
    return {
      kind: 'start',
      primaryLabel: 'Start',
      continueLabel: null,
      newDeckLabel: null,
      replaceLine: null,
    };
  }
  return {
    kind: 'continue',
    primaryLabel: 'Continue',
    continueLabel: 'Continue',
    newDeckLabel: 'Start new deck',
    replaceLine: 'Replaces your saved deck',
  };
}

/** Count line on the continue card. Never says "saved". */
export function savedDeckCountLine(listName: string, count: number, isGender: boolean): string {
  const n = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0;
  const unit = isGender
    ? (n === 1 ? 'noun' : 'nouns')
    : (n === 1 ? 'word' : 'words');
  return `${listName} · ${n} ${unit} in deck`;
}

/**
 * A list that already chose a size uses that size, snapped down if the list shrank.
 * A list that never chose a size uses the size currently on screen, reduced to
 * the largest pill that fits. With no current size, the largest fitting pill.
 */
export function hybridStartDeckSize(
  chosen: boolean,
  listSize: number | null,
  currentSelection: number | null,
  eligibleCount: number,
): StartDeckSize | null {
  if (chosen) return snappedDeckSize(listSize, eligibleCount);
  const inherited = currentSelection ?? defaultStartDeckSize(eligibleCount);
  return snappedDeckSize(inherited, eligibleCount);
}

/**
 * Pill for the list now on the row. A chosen size comes from that list only.
 * A never-set list still inherits the size currently on screen.
 */
export function startDeckSizeForList(
  chosen: boolean,
  listSize: number | null,
  currentSelection: number | null,
  eligibleCount: number,
): StartDeckSize | null {
  return hybridStartDeckSize(chosen, listSize, chosen ? null : currentSelection, eligibleCount);
}
