import '../utils/asyncStorageTestSetup.ts';
import assert from 'node:assert/strict';
import AsyncStorageImport from '@react-native-async-storage/async-storage';
import type { VocabItem } from '../types/vocab.ts';

const AsyncStorage = (
  typeof (AsyncStorageImport as { setItem?: unknown }).setItem === 'function'
    ? AsyncStorageImport
    : (AsyncStorageImport as unknown as { default: typeof AsyncStorageImport }).default
);
import {
  USER_ADDED_WORDS_KEY,
  clearUserAddedWords,
  parseUserAddedWords,
  readUserAddedWords,
  recordUserAddedWord,
} from './userAddedWords.ts';

const rows: string[] = [];
function check(name: string, ok: boolean, detail: string) {
  rows.push(`${ok ? 'pass' : 'FAIL'} | ${name} | ${detail}`);
  assert.equal(ok, true, `${name}: ${detail}`);
}

function word(lemma: string, partOfSpeech: VocabItem['partOfSpeech'], language: VocabItem['targetLanguage'] = 'de'): VocabItem {
  return {
    id: `${language}_${lemma}_custom_1`,
    targetLanguage: language,
    english: lemma,
    senseLabel: null,
    lemma,
    partOfSpeech,
    gender: partOfSpeech === 'noun' ? 'masculine' : null,
    plural: null,
    category: ['home'],
    competencies: partOfSpeech === 'noun' ? ['vocab', 'gender'] : ['vocab'],
    user_added: 'y',
  };
}

check('missing value is empty', parseUserAddedWords(null).words.length === 0, 'null');
check('empty value is empty', parseUserAddedWords('').words.length === 0, 'empty');
check('corrupt value is empty', parseUserAddedWords('{nope').words.length === 0, 'corrupt');
check('wrong shape is empty', parseUserAddedWords('{"version":1}').words.length === 0, 'no words');

await AsyncStorage.removeItem(USER_ADDED_WORDS_KEY);
const missing = await readUserAddedWords();
check('read of a missing key is empty', missing.words.length === 0, `${missing.words.length}`);

await AsyncStorage.setItem(USER_ADDED_WORDS_KEY, 'not-json');
const corrupt = await readUserAddedWords();
check('read of a corrupt key is empty', corrupt.words.length === 0, `${corrupt.words.length}`);

await clearUserAddedWords();
const first = await recordUserAddedWord('de', word('Kiste', 'noun'));
const again = await recordUserAddedWord('de', word('kiste', 'noun'));
const otherPos = await recordUserAddedWord('de', word('Kiste', 'verb'));
const stored = await readUserAddedWords();
check('first record writes', first && stored.words.length === 2, `${stored.words.length}`);
check('same language lemma and part of speech is not added twice', again && stored.words.filter(record => record.item.partOfSpeech === 'noun').length === 1, 'one noun');
check('same lemma with another part of speech is a different word', otherPos && stored.words.some(record => record.item.partOfSpeech === 'verb'), 'verb kept');

await clearUserAddedWords();
const cleared = await readUserAddedWords();
const raw = await AsyncStorage.getItem(USER_ADDED_WORDS_KEY);
check('clear removes the repository', cleared.words.length === 0 && raw == null, String(raw));

console.log('case | result | detail');
for (const row of rows) console.log(row);
console.log(`user added words ok (${rows.length} cases)`);
