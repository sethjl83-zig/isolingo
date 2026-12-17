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

/** Display names that are not just the category id with a capital letter. */
export const TOPIC_DISPLAY_NAMES: Readonly<Record<string, string>> = {
  connectors: 'Linking Words',
};

function capitalise(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export function topicDisplayName(key: string): string {
  if (key === BASIC_WORDS_KEY) return 'Basic Words';
  return TOPIC_DISPLAY_NAMES[key] ?? capitalise(key);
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
