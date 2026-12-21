/**
 * Add Missing Word targets and the browse merge for user-added words.
 * The bundled master list is not changed. These helpers only combine copies.
 */
import { BASIC_WORDS_KEY } from '../components/lists/listTopicIcon';
import type { Pool } from '../types/pool';
import type { Language, VocabItem } from '../types/vocab';
import { CURATED_CATEGORIES } from './curatedTopics';
import { sameUserAddedWord, type UserAddedWordRecord } from '../storage/userAddedWords';

const CURATED_TAGS = new Set<string>(CURATED_CATEGORIES);

export function wordMatchKey(item: { lemma: string; partOfSpeech: string }): string {
  return `${item.lemma.trim().toLowerCase()}\0${item.partOfSpeech}`;
}

export function poolHasLemma(pool: Pick<Pool, 'words'>, lemma: string): boolean {
  const needle = lemma.trim().toLowerCase();
  return pool.words.some(word => word.item.lemma.trim().toLowerCase() === needle);
}

/** Checklist rows. Curated lists stay off this picker. */
export function customPickerPools<T extends { createdVia: string }>(pools: readonly T[]): T[] {
  return pools.filter(pool => pool.createdVia === 'custom');
}

export function originatingCustomStartsChecked(
  pool: { id: string; createdVia: string } | undefined,
): boolean {
  return pool?.createdVia === 'custom';
}

export function repositoryHasWord(
  records: readonly UserAddedWordRecord[],
  language: Language,
  lemma: string,
  partOfSpeech: string,
): boolean {
  return records.some(record => sameUserAddedWord(language, lemma, partOfSpeech, record));
}

/** Save stays available when the form can be filled. A checked list is not required. */
export function missingWordSaveAllowed(): boolean {
  return true;
}

export type MissingWordTargets = {
  explicit: Pool[];
  autoCurated: Pool[];
  targets: Pool[];
};

/**
 * A curated originating list always receives the word. A custom originating list
 * receives it only when its row is checked. Matching curated lists and other
 * checked custom lists are unchanged. A missing topic list is not created.
 * The general tag matches no curated list.
 */
export function selectMissingWordTargets(args: {
  pools: readonly Pool[];
  language: Language;
  originatingPoolId?: string | null;
  checkedCustomIds: ReadonlySet<string>;
  categories: readonly string[];
}): MissingWordTargets {
  const languagePools = args.pools.filter(pool => pool.language === args.language);
  const byId = new Map(languagePools.map(pool => [pool.id, pool]));
  const explicit: Pool[] = [];
  const seenExplicit = new Set<string>();

  const originating = args.originatingPoolId ? byId.get(args.originatingPoolId) : undefined;
  if (originating && originating.createdVia !== 'custom') {
    explicit.push(originating);
    seenExplicit.add(originating.id);
  }

  for (const pool of languagePools) {
    if (pool.createdVia !== 'custom' || !args.checkedCustomIds.has(pool.id) || seenExplicit.has(pool.id)) continue;
    explicit.push(pool);
    seenExplicit.add(pool.id);
  }

  const tags = new Set(
    args.categories.map(tag => tag.toLowerCase()).filter(tag => CURATED_TAGS.has(tag)),
  );
  const autoCurated: Pool[] = [];
  const seenAuto = new Set<string>();
  for (const pool of languagePools) {
    if (pool.createdVia !== 'curated' || !pool.topicKey || !tags.has(pool.topicKey)) continue;
    if (seenExplicit.has(pool.id) || seenAuto.has(pool.id)) continue;
    autoCurated.push(pool);
    seenAuto.add(pool.id);
  }

  return { explicit, autoCurated, targets: [...explicit, ...autoCurated] };
}

export function explicitLemmaDuplicate(pools: readonly Pool[], lemma: string): boolean {
  return pools.some(pool => poolHasLemma(pool, lemma));
}

/** Append extras after the base words. Same lemma and part of speech is kept once. */
export function mergeBrowseWords(
  master: readonly VocabItem[],
  extras: readonly VocabItem[],
): VocabItem[] {
  const seen = new Set(master.map(wordMatchKey));
  const merged = [...master];
  for (const item of extras) {
    const key = wordMatchKey(item);
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }
  return merged;
}

/**
 * Words for a new curated list. Basic Words stays the master snapshot.
 * Other topics append matching repository words for this language.
 */
export function mergeCuratedTopicWords(
  masterWords: readonly VocabItem[],
  repositoryItems: readonly VocabItem[],
  topicKey: string,
  language: Language,
): VocabItem[] {
  if (topicKey === BASIC_WORDS_KEY) return [...masterWords];
  const extras = repositoryItems.filter(item =>
    item.targetLanguage === language
    && item.category.some(tag => tag.toLowerCase() === topicKey),
  );
  return mergeBrowseWords(masterWords, extras);
}

/** Pools that should receive the word. A pool that already has the lemma is left out. */
export function poolsToAppend(targets: readonly Pool[], lemma: string): Pool[] {
  return targets.filter(pool => !poolHasLemma(pool, lemma));
}
