/**
 * Hidden store of words created with Add Missing Word.
 * Not shown as a list. Deleting a list or removing a word leaves it.
 * Start Over clears it only when the confirmation checkbox is checked.
 *
 * AsyncStorage key: @isolingo/user_added_words
 * { version: 1, words: [{ language, item }] }
 */
import AsyncStorageImport from '@react-native-async-storage/async-storage';
import type { Language, PartOfSpeech, VocabItem } from '../types/vocab';

/** React Native uses the default export. The Node test loader nests it one level down. */
const AsyncStorage = (
  typeof (AsyncStorageImport as { getItem?: unknown }).getItem === 'function'
    ? AsyncStorageImport
    : (AsyncStorageImport as unknown as { default: typeof AsyncStorageImport }).default
);

export const USER_ADDED_WORDS_KEY = '@isolingo/user_added_words';

export type UserAddedWordRecord = {
  language: Language;
  item: VocabItem;
};

export type UserAddedWordsStore = {
  version: 1;
  words: UserAddedWordRecord[];
};

const EMPTY_STORE: UserAddedWordsStore = { version: 1, words: [] };

function isLanguage(value: unknown): value is Language {
  return value === 'de' || value === 'fr' || value === 'es';
}

function isPartOfSpeech(value: unknown): value is PartOfSpeech {
  return value === 'noun' || value === 'verb' || value === 'adjective' || value === 'adverb';
}

function readItem(raw: unknown): VocabItem | null {
  if (!raw || typeof raw !== 'object') return null;
  const item = raw as Record<string, unknown>;
  if (typeof item.id !== 'string' || !item.id) return null;
  if (typeof item.lemma !== 'string' || !item.lemma.trim()) return null;
  if (typeof item.english !== 'string') return null;
  if (!isLanguage(item.targetLanguage) || !isPartOfSpeech(item.partOfSpeech)) return null;
  const category = Array.isArray(item.category)
    ? item.category.filter((tag): tag is string => typeof tag === 'string')
    : typeof item.category === 'string'
      ? [item.category]
      : [];
  const gender = item.gender === 'masculine' || item.gender === 'feminine' || item.gender === 'neuter'
    ? item.gender
    : null;
  return {
    ...(item as unknown as VocabItem),
    id: item.id,
    targetLanguage: item.targetLanguage,
    english: item.english,
    senseLabel: typeof item.senseLabel === 'string' ? item.senseLabel : null,
    lemma: item.lemma,
    partOfSpeech: item.partOfSpeech,
    gender,
    plural: typeof item.plural === 'string' ? item.plural : null,
    category,
    competencies: Array.isArray(item.competencies)
      ? (item.competencies.filter(value => value === 'vocab' || value === 'gender') as VocabItem['competencies'])
      : item.partOfSpeech === 'noun' ? ['vocab', 'gender'] : ['vocab'],
    user_added: 'y',
  };
}

function readRecord(raw: unknown): UserAddedWordRecord | null {
  if (!raw || typeof raw !== 'object') return null;
  const record = raw as Record<string, unknown>;
  const item = readItem(record.item);
  if (!item) return null;
  const language = isLanguage(record.language) ? record.language : item.targetLanguage;
  return { language, item: { ...item, targetLanguage: language } };
}

/** Missing, empty, or corrupt storage reads as an empty store. */
export function parseUserAddedWords(raw: string | null): UserAddedWordsStore {
  if (raw == null || raw.trim() === '') return { version: 1, words: [] };
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== 'object') return { version: 1, words: [] };
    const words = (parsed as { words?: unknown }).words;
    if (!Array.isArray(words)) return { version: 1, words: [] };
    return {
      version: 1,
      words: words.map(readRecord).filter((record): record is UserAddedWordRecord => record != null),
    };
  } catch {
    return { version: 1, words: [] };
  }
}

export function sameUserAddedWord(
  language: Language,
  lemma: string,
  partOfSpeech: string,
  record: UserAddedWordRecord,
): boolean {
  return record.language === language
    && record.item.lemma.trim().toLowerCase() === lemma.trim().toLowerCase()
    && record.item.partOfSpeech === partOfSpeech;
}

export function userAddedItemsForLanguage(
  store: UserAddedWordsStore,
  language: Language,
): VocabItem[] {
  return store.words.filter(record => record.language === language).map(record => record.item);
}

export async function readUserAddedWords(): Promise<UserAddedWordsStore> {
  try {
    const raw = await AsyncStorage.getItem(USER_ADDED_WORDS_KEY);
    return parseUserAddedWords(raw);
  } catch {
    return { version: 1, words: [] };
  }
}

async function writeUserAddedWords(store: UserAddedWordsStore): Promise<void> {
  await AsyncStorage.setItem(USER_ADDED_WORDS_KEY, JSON.stringify(store));
}

/**
 * Records the word once per language, lowercased lemma, and part of speech.
 * Returns false when the write fails. The caller still finishes the list writes.
 */
export async function recordUserAddedWord(language: Language, item: VocabItem): Promise<boolean> {
  try {
    const store = await readUserAddedWords();
    if (store.words.some(record => sameUserAddedWord(language, item.lemma, item.partOfSpeech, record))) {
      return true;
    }
    const next: UserAddedWordsStore = {
      version: 1,
      words: [...store.words, { language, item: { ...item, targetLanguage: language, user_added: 'y' } }],
    };
    await writeUserAddedWords(next);
    return true;
  } catch (error) {
    console.warn('[userAddedWords] save failed', error);
    return false;
  }
}

export async function clearUserAddedWords(): Promise<void> {
  try {
    await AsyncStorage.removeItem(USER_ADDED_WORDS_KEY);
  } catch (error) {
    console.warn('[userAddedWords] clear failed', error);
  }
}

export { EMPTY_STORE };
