import type { VocabItem } from '@/src/types/vocab';
import { MASTER_DATASET } from '@/src/data';
import {
  findGenderedCounterpart,
  getPrimaryEnglish,
  nativeToTargetEnglishCue,
  stripEnglishGenderPrefix,
} from '@/src/engines/genderedCounterpartHelper';

interface SenseLabelIndex {
  ids: Set<string>;
  glossCounts: Map<string, number>;
  lemmaCounts: Map<string, number>;
}

interface EnglishPromptIndex {
  ids: Set<string>;
  byId: Map<string, VocabItem>;
  promptCounts: Map<string, number>;
}

const cache = new Map<string, SenseLabelIndex>();
const promptCache = new Map<string, EnglishPromptIndex>();

/** Primary English gloss: lowercase, trimmed, with a leading "male " or "female " removed. */
export function primaryGlossKey(item: VocabItem): string {
  return stripEnglishGenderPrefix(getPrimaryEnglish(item)).toLowerCase().trim();
}

export function lemmaKey(item: VocabItem): string {
  return item.lemma.trim().toLowerCase();
}

function addCount(counts: Map<string, number>, key: string): void {
  if (!key) return;
  counts.set(key, (counts.get(key) ?? 0) + 1);
}

/** Gloss and lemma counts for one language's vocabulary file. Built once and cached. */
function indexFor(language: string): SenseLabelIndex {
  const cached = cache.get(language);
  if (cached) return cached;

  const ids = new Set<string>();
  const glossCounts = new Map<string, number>();
  const lemmaCounts = new Map<string, number>();
  for (const item of MASTER_DATASET[language] ?? []) {
    if (!item?.id) continue;
    ids.add(item.id);
    addCount(glossCounts, primaryGlossKey(item));
    addCount(lemmaCounts, lemmaKey(item));
  }

  const index = { ids, glossCounts, lemmaCounts };
  cache.set(language, index);
  return index;
}

/**
 * True when another entry shares this word's lemma.
 * Words in the vocabulary file use that file's counts. A word that is not in the
 * file is also compared with the user's lists. The word's own id does not count.
 * Comparison is lemmaKey: trimmed and lowercased. Accents stay.
 */
export function sharesLemmaWithAnother(
  item: VocabItem,
  language: string,
  listItems: readonly VocabItem[] = [],
): boolean {
  const index = indexFor(language);
  const lemma = lemmaKey(item);
  if (!lemma) return false;

  if (index.ids.has(item.id)) {
    return (index.lemmaCounts.get(lemma) ?? 0) > 1;
  }

  if ((index.lemmaCounts.get(lemma) ?? 0) >= 1) return true;
  for (const other of listItems) {
    if (!other?.id || other.id === item.id) continue;
    if (lemmaKey(other) === lemma) return true;
  }
  return false;
}

/**
 * True when another entry shares this word's primary English gloss or its lemma.
 * Target-to-English cards no longer use the gloss half. The topic hide table still
 * treats a shared gloss as a reason to keep a label.
 */
export function sharesSenseWithAnother(
  item: VocabItem,
  language: string,
  listItems: readonly VocabItem[] = [],
): boolean {
  const index = indexFor(language);
  const gloss = primaryGlossKey(item);
  const lemma = lemmaKey(item);

  if (index.ids.has(item.id)) {
    return (
      (gloss !== '' && (index.glossCounts.get(gloss) ?? 0) > 1) ||
      (lemma !== '' && (index.lemmaCounts.get(lemma) ?? 0) > 1)
    );
  }

  if (gloss && (index.glossCounts.get(gloss) ?? 0) >= 1) return true;
  if (lemma && (index.lemmaCounts.get(lemma) ?? 0) >= 1) return true;
  for (const other of listItems) {
    if (!other?.id || other.id === item.id) continue;
    if (gloss && primaryGlossKey(other) === gloss) return true;
    if (lemma && lemmaKey(other) === lemma) return true;
  }
  return false;
}

/** Lowercased English-to-target cue, including the gender qualifier the prompt shows. */
export function englishPromptKey(item: VocabItem, byId: Map<string, VocabItem>): string {
  const counterpart = findGenderedCounterpart(item, byId);
  return nativeToTargetEnglishCue(item, counterpart).trim().toLowerCase();
}

/**
 * The English cue an English-to-target card shows for this entry, before a
 * French or Spanish determiner. File entries use the vocabulary file.
 */
export function englishPromptText(item: VocabItem, language: string): string {
  const index = promptIndexFor(language);
  const source = index.byId.get(item.id) ?? item;
  return nativeToTargetEnglishCue(source, findGenderedCounterpart(source, index.byId));
}

/** Prompt-text counts for one language file. Built once and cached. */
function promptIndexFor(language: string): EnglishPromptIndex {
  const cached = promptCache.get(language);
  if (cached) return cached;

  const byId = new Map<string, VocabItem>();
  const ids = new Set<string>();
  for (const item of MASTER_DATASET[language] ?? []) {
    if (!item?.id) continue;
    ids.add(item.id);
    byId.set(item.id, item);
  }

  const promptCounts = new Map<string, number>();
  for (const item of byId.values()) {
    addCount(promptCounts, englishPromptKey(item, byId));
  }

  const index = { ids, byId, promptCounts };
  promptCache.set(language, index);
  return index;
}

/**
 * True when another entry in the same language file has the same English-to-target
 * prompt text. "friend" and "friend (female)" do not clash. A shared lemma does not
 * count. A word that is not in the file is also compared with the user's lists.
 */
export function sharesEnglishPromptWithAnother(
  item: VocabItem,
  language: string,
  listItems: readonly VocabItem[] = [],
): boolean {
  const index = promptIndexFor(language);

  if (index.ids.has(item.id)) {
    const filed = index.byId.get(item.id) ?? item;
    const key = englishPromptKey(filed, index.byId);
    return key !== '' && (index.promptCounts.get(key) ?? 0) > 1;
  }

  const byId = new Map(index.byId);
  for (const other of listItems) {
    if (other?.id && !byId.has(other.id)) byId.set(other.id, other);
  }
  const key = englishPromptKey(item, byId);
  if (!key) return false;
  if ((index.promptCounts.get(key) ?? 0) >= 1) return true;
  for (const other of listItems) {
    if (!other?.id || other.id === item.id) continue;
    if (englishPromptKey(other, byId) === key) return true;
  }
  return false;
}
