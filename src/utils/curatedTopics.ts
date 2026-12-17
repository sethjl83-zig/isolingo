/**
 * Study a Topic rows. The display-name map is the one other screens can reuse.
 * The stored topic key stays the category id. "connectors" is shown as
 * "Linking Words". An older list titled "Connectors" is still that topic.
 */
import { BASIC_WORDS_KEY, isKnownTopicIcon } from '../components/lists/listTopicIcon';

/** Regular single-category topics. On-screen order is A–Z by display name. */
export const CURATED_CATEGORIES = [
  'people',
  'body',
  'home',
  'food',
  'animals',
  'nature',
  'travel',
  'work',
  'health',
  'emotions',
  'shopping',
  'time',
  'objects',
  'culture',
  'technology',
  'leisure',
  'connectors',
  'civics',
  'finance',
  'music',
  'school',
  'science',
  'sports',
] as const;

/**
 * The four "basic" categories shown as one combined topic.
 * Words in any of these are included in Basic Words.
 */
export const BASIC_SUBCATEGORIES = new Set([
  'basic nouns',
  'basic verbs',
  'basic adjectives',
  'basic adverbs',
]);

/**
 * Display names that are not just the category id with a capital letter.
 * The four basic tags stay separate chips. They are not Study a Topic rows.
 */
export const TOPIC_DISPLAY_NAMES: Readonly<Record<string, string>> = {
  connectors: 'Linking Words',
  'basic nouns': 'Basic Nouns',
  'basic verbs': 'Basic Verbs',
  'basic adjectives': 'Basic Adjectives',
  'basic adverbs': 'Basic Adverbs',
};

function capitalise(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function topicDisplayName(key: string): string {
  if (key === BASIC_WORDS_KEY) return 'Basic Words';
  return TOPIC_DISPLAY_NAMES[key] ?? capitalise(key);
}

/** Label on a category chip. The chip's value stays the raw tag. */
export function categoryChipLabel(tag: string): string {
  return topicDisplayName(tag);
}

/** A–Z by the name the learner sees. "Linking Words" sorts with L, not C. */
export function sortCategoriesByLabel(tags: readonly string[]): string[] {
  return [...tags].sort((a, b) =>
    categoryChipLabel(a).localeCompare(categoryChipLabel(b), 'en', { sensitivity: 'base' }),
  );
}

/**
 * Add Missing Word chips: the 23 topics, A–Z by label, then General.
 * The four basic tags are not topics, so they are not offered here.
 */
export function addWordCategoryTags(): string[] {
  return [...sortCategoriesByLabel(CURATED_CATEGORIES), 'general'];
}

/** No selected chip still stores the general tag. Otherwise the raw tags are kept. */
export function storedCategories(selected: readonly string[]): string[] {
  return selected.length > 0 ? [...selected] : ['general'];
}

/**
 * Names that mean this topic when a list has no stored key, or when Study a
 * Topic looks for a list to reuse. The current display name is always included.
 * "Connectors" stays here so an older list is not treated as a new topic.
 */
export function namesThatReuseTopic(key: string): readonly string[] {
  const names = [topicDisplayName(key)];
  if (key === 'connectors') names.push('Connectors');
  return names;
}

export function topicKeyForExactCuratedName(name: string): string | undefined {
  if (name === 'Basic Words') return BASIC_WORDS_KEY;
  for (const [key, label] of Object.entries(TOPIC_DISPLAY_NAMES)) {
    if (label === name && isKnownTopicIcon(key)) return key;
  }
  const key = name.charAt(0).toLowerCase() + name.slice(1);
  if (isKnownTopicIcon(key) && capitalise(key) === name) return key;
  return undefined;
}

export function withCuratedTopicKey<T extends {
  name: string;
  createdVia?: string;
  topicKey?: string;
}>(pool: T): T {
  if (pool.topicKey || pool.createdVia !== 'curated') return pool;
  const topicKey = topicKeyForExactCuratedName(pool.name);
  return topicKey ? { ...pool, topicKey } : pool;
}

export interface CuratedTopicEntry<T> {
  key: string;
  displayName: string;
  words: T[];
}

export function buildCuratedTopicEntries<T extends { category: string[] }>(
  master: readonly T[],
): CuratedTopicEntry<T>[] {
  const basicWords = master.filter(word =>
    word.category.some(category => BASIC_SUBCATEGORIES.has(category.toLowerCase())),
  );
  const result: CuratedTopicEntry<T>[] = [{
    key: BASIC_WORDS_KEY,
    displayName: topicDisplayName(BASIC_WORDS_KEY),
    words: basicWords,
  }];

  const seenKeys = new Set<string>();
  for (const cat of CURATED_CATEGORIES) {
    const key = cat.toLowerCase();
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);
    const words = master.filter(word =>
      word.category.some(category => category.toLowerCase() === key),
    );
    result.push({ key, displayName: topicDisplayName(key), words });
  }

  result.sort((a, b) =>
    a.displayName.toLocaleLowerCase().localeCompare(b.displayName.toLocaleLowerCase()),
  );
  return result;
}

export function findCuratedListToReuse<T extends { name: string; topicKey?: string | null }>(
  pools: readonly T[],
  entry: { key: string; displayName: string },
): T | undefined {
  const names = new Set(namesThatReuseTopic(entry.key));
  return pools.find(pool => pool.topicKey === entry.key || names.has(pool.name));
}
