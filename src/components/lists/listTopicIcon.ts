/**
 * One set of topic-icon sizes and the rule for which icon a saved list uses.
 * Study a Topic uses the 56-point well. List rows use 44. Compact checklists
 * use 28. Glyphs are drawn for the 44-point well and stay that size in any
 * larger well. A smaller well scales the same drawing down.
 */

export const BASIC_WORDS_KEY = '__basic_words__';

export const LIST_ICON_WELL = {
  topic: 56,
  row: 44,
  checklist: 28,
} as const;

/** Drawn sizes inside a 44-point or larger well. */
export const LIST_ICON_GLYPH = {
  vector: 28,
  body: 36,
  bodyLine: 37,
} as const;

export const LIST_TOPIC_KEYS = [
  BASIC_WORDS_KEY,
  'people',
  'home',
  'food',
  'nature',
  'animals',
  'body',
  'travel',
  'work',
  'emotions',
  'health',
  'time',
  'technology',
  'objects',
  'shopping',
  'culture',
  'leisure',
  'connectors',
  'civics',
  'finance',
  'music',
  'school',
  'science',
  'sports',
] as const;

const KNOWN_TOPIC_KEYS = new Set<string>(LIST_TOPIC_KEYS);

export function isKnownTopicIcon(topicKey: string | undefined): boolean {
  return !!topicKey && KNOWN_TOPIC_KEYS.has(topicKey);
}

/**
 * Curated lists with a stored topic key use that icon. A custom list, a list
 * with no key, and a key this lookup does not know use the book icon.
 * An empty string selects the book drawing inside TopicIcon.
 */
export function listRowTopicKey(pool: {
  createdVia?: string;
  topicKey?: string;
}): string {
  if (pool.createdVia === 'curated' && isKnownTopicIcon(pool.topicKey) && pool.topicKey) {
    return pool.topicKey;
  }
  return '';
}

export function listIconScale(wellSize: number): number {
  if (wellSize >= LIST_ICON_WELL.row) return 1;
  return wellSize / LIST_ICON_WELL.row;
}

/** Width left for the list name beside the icon, on a 320-point-wide phone. */
export function listNameColumnWidth(options: {
  screenWidth: number;
  outerPadding: number;
  rowPadding: number;
  well: number;
  gap: number;
  extras?: number;
  fontSize: number;
  fontScale: number;
  trailingText?: string;
  trailingFontSize?: number;
}): number {
  const trailingSize = (options.trailingFontSize ?? options.fontSize) * options.fontScale;
  const trailing = options.trailingText
    ? options.trailingText.length * trailingSize * 0.62
    : 0;
  return (
    options.screenWidth
    - options.outerPadding
    - options.rowPadding
    - options.well
    - options.gap
    - (options.extras ?? 0)
    - trailing
  );
}
