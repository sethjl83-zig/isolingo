/**
 * Draws and stores the deck for one list in one study mode.
 * Ten or fewer eligible words use the whole list. A longer list uses a chosen size.
 */
import { snapToDeckSize, type Pool } from '../types/pool';
import type { StudyType, WordFrequencySetting } from '../types/state';
import type { Language, VocabItem } from '../types/vocab';
import { getListDeck, saveListDeck } from '../storage/listDecks';
import { selectSessionSubset } from '../engines/repetitionEngine';

/** A missing word list is treated as empty. A real list is left as it is. */
function poolWords(pool: { words?: Pool['words'] | null }): Pool['words'] {
  return Array.isArray(pool.words) ? pool.words : [];
}

/** Words that can sit in this mode's deck: not paused, and nouns in Gender mode. */
export function eligibleStudyWords(pool: Pool, studyType: StudyType): VocabItem[] {
  const paused = new Set(pool.pausedWordIds ?? []);
  const words: VocabItem[] = [];
  for (const pw of poolWords(pool)) {
    if (!pw?.item?.id || paused.has(pw.item.id)) continue;
    if (studyType === 'gender') {
      if (pw.item.partOfSpeech !== 'noun' || pw.item.gender == null) continue;
    }
    words.push(pw.item);
  }
  return words;
}

function frequencySettings(pool: Pool): Record<string, WordFrequencySetting> {
  const settings: Record<string, WordFrequencySetting> = {};
  for (const pw of poolWords(pool)) {
    if (pw?.item?.id) settings[pw.item.id] = pw.frequency;
  }
  return settings;
}

/**
 * Ids from a saved deck that are still in the list and not paused, in saved order.
 * Null means there is no saved deck. An empty list is a deck the user emptied.
 * A saved deck whose ids are all gone or paused counts as no saved deck.
 */
export function keptContinuableIds(
  saved: readonly string[] | null,
  listIds: readonly string[],
  pausedIds: readonly string[],
): string[] | null {
  if (saved === null) return null;
  const paused = new Set(pausedIds);
  const inList = new Set(listIds);
  const kept = saved.filter(id => inList.has(id) && !paused.has(id));
  if (saved.length > 0 && kept.length === 0) return null;
  return kept;
}

/**
 * Ids from the per-list store that are still in the list and not paused.
 * Null means there is no saved deck. An empty list is a deck the user emptied.
 * A saved deck whose ids are all gone or paused counts as no saved deck.
 */
export async function loadContinuableDeck(
  pool: Pool,
  language: Language,
  studyType: StudyType,
): Promise<string[] | null> {
  try {
    const saved = await getListDeck(language, studyType, pool.id);
    const listIds = poolWords(pool).map(pw => pw?.item?.id).filter((id): id is string => !!id);
    return keptContinuableIds(saved, listIds, pool.pausedWordIds ?? []);
  } catch {
    return null;
  }
}

export const DECK_SIZE_STEPS = [10, 15, 20, 25] as const;

/**
 * Words that can be added to the current deck.
 * Words already in the deck, and words removed or replaced this session, stay out.
 */
export function addableStudyWords(
  pool: Pool,
  studyType: StudyType,
  inDeck: ReadonlySet<string>,
  removed: ReadonlySet<string>,
): VocabItem[] {
  return eligibleStudyWords(pool, studyType).filter(
    word => !inDeck.has(word.id) && !removed.has(word.id),
  );
}

/** Size pills. A larger size is included only when that many words can actually be added. */
export function deckSizePills(deckLength: number, addableCount: number): number[] {
  return DECK_SIZE_STEPS.filter(size => {
    if (size <= deckLength) return true;
    return size - deckLength <= addableCount;
  });
}

/** Size stored on a new list. Ten or fewer words keeps the count. Larger lists use the biggest step that fits. */
export function deckSizeForNewList(wordCount: number): number {
  if (wordCount <= 10) return Math.max(0, wordCount);
  return snapToDeckSize(wordCount);
}

/**
 * How many words a new deck should draw.
 * Ten or fewer eligible words uses all of them.
 * A requested size the list can no longer hold drops to the largest step that fits.
 */
export function resolveRedrawCount(requested: number, eligibleCount: number): number {
  if (eligibleCount <= 0) return 0;
  if (eligibleCount <= 10) return eligibleCount;
  const valid = DECK_SIZE_STEPS.filter(size => size <= eligibleCount);
  if (valid.length === 0) return eligibleCount;
  if ((valid as readonly number[]).includes(requested)) return requested;
  if (requested > valid[valid.length - 1]) return valid[valid.length - 1];
  const smaller = valid.filter(size => size <= requested);
  return smaller.length > 0 ? smaller[smaller.length - 1] : valid[valid.length - 1];
}

export function drawSizedListDeck(
  pool: Pool,
  studyType: StudyType,
  size: number,
): string[] {
  const words = eligibleStudyWords(pool, studyType);
  if (words.length === 0 || size <= 0) return [];
  return selectSessionSubset(words, size, frequencySettings(pool)).map(word => word.id);
}

/** Sizes the Direction "New Deck" sheet can offer. Empty when the list has 10 or fewer eligible words. */
export function deckSizeChoices(eligibleCount: number): number[] {
  if (eligibleCount <= 10) return [];
  return DECK_SIZE_STEPS.filter(size => size <= eligibleCount);
}

function shuffleIds(ids: readonly string[]): string[] {
  const copy = [...ids];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * A drawn deck with excluded ids swapped for other eligible words.
 * Excluded ids fill only the slots that cannot be filled any other way.
 */
export function redrawDeckAvoiding(
  drawn: readonly string[],
  eligibleIds: readonly string[],
  excluded: ReadonlySet<string>,
  size: number,
): string[] {
  if (size <= 0) return [];
  const eligibleSet = new Set(eligibleIds);
  const kept: string[] = [];
  const seen = new Set<string>();
  const held: string[] = [];
  for (const id of drawn) {
    if (!eligibleSet.has(id) || seen.has(id)) continue;
    seen.add(id);
    if (excluded.has(id)) held.push(id);
    else kept.push(id);
  }
  for (const id of shuffleIds(eligibleIds.filter(id => !seen.has(id) && !excluded.has(id)))) {
    if (kept.length >= size) break;
    kept.push(id);
    seen.add(id);
  }
  if (kept.length < size) {
    const fillers = [
      ...held,
      ...eligibleIds.filter(id => excluded.has(id) && !seen.has(id)),
    ];
    for (const id of fillers) {
      if (kept.length >= size) break;
      kept.push(id);
      seen.add(id);
    }
  }
  return kept.slice(0, size);
}

const DECK_MODES: readonly StudyType[] = ['gender', 'general_vocab'];

/**
 * Bring both saved decks in line with the list. Does not read or write session state.
 * A missing deck is left missing. A deck longer than the list's chosen size is not cut down.
 */
export async function syncListDecks(language: Language, pool: Pool): Promise<void> {
  try {
    for (const studyType of DECK_MODES) {
      const saved = await getListDeck(language, studyType, pool.id);
      if (saved === null) continue;
      const eligible = eligibleStudyWords(pool, studyType);
      if (eligible.length <= 10) {
        await saveListDeck(
          language,
          studyType,
          pool.id,
          eligible.map(word => word.id),
        );
        continue;
      }
      const eligibleIds = new Set(eligible.map(word => word.id));
      const kept = saved.filter(id => eligibleIds.has(id));
      await saveListDeck(language, studyType, pool.id, kept);
    }
  } catch {
    // A failed read or save leaves the stored decks as they were.
  }
}

const ADDED_TO_DECK = 'Added to your list and your deck.';
const ADDED_WAITING =
  'Added to your list. It will appear in your deck the next time you tap New Deck.';
const ADDED_TO_LISTS = 'Added to your lists and your decks.';
const ADDED_LISTS_WAITING =
  'Added to your lists. They will appear in a deck the next time you tap New Deck.';

let pendingAddedNote: string | null = null;

/** Note for the screen the user returns to after adding words. */
export function queueAddedWordsNote(pools: Pool[]): void {
  if (pools.length === 0) return;
  const longer = pools.some(pool =>
    DECK_MODES.some(mode => eligibleStudyWords(pool, mode).length > 10),
  );
  if (pools.length > 1) {
    pendingAddedNote = longer ? ADDED_LISTS_WAITING : ADDED_TO_LISTS;
    return;
  }
  pendingAddedNote = longer ? ADDED_WAITING : ADDED_TO_DECK;
}

export function takeAddedWordsNote(): string | null {
  const note = pendingAddedNote;
  pendingAddedNote = null;
  return note;
}

/**
 * Deck ids the session keeps for an explicit deck.
 * An id is kept only when it is in one of the selected lists and not paused.
 */
export function sessionBankIds(
  pools: readonly { id: string; pausedWordIds?: readonly string[]; words: readonly { item?: { id?: string } }[] }[],
  poolIds: readonly string[],
  deckIds: readonly string[],
): string[] {
  const selected = new Set(poolIds);
  const inLists = new Set<string>();
  for (const pool of pools) {
    if (!selected.has(pool.id)) continue;
    const paused = new Set(pool.pausedWordIds ?? []);
    for (const word of Array.isArray(pool.words) ? pool.words : []) {
      const id = word?.item?.id;
      if (!id || paused.has(id)) continue;
      inLists.add(id);
    }
  }
  return deckIds.filter(id => inLists.has(id));
}
