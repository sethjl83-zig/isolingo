import assert from 'node:assert/strict';
import fs from 'node:fs';
import type { Pool } from '../types/pool.ts';
import type { VocabItem } from '../types/vocab.ts';
import {
  customPickerPools,
  explicitLemmaDuplicate,
  mergeBrowseWords,
  mergeCuratedTopicWords,
  missingWordSaveAllowed,
  originatingCustomStartsChecked,
  poolsToAppend,
  repositoryHasWord,
  selectMissingWordTargets,
} from './missingWordSave.ts';

const rows: string[] = [];
function check(name: string, ok: boolean, detail: string) {
  rows.push(`${ok ? 'pass' : 'FAIL'} | ${name} | ${detail}`);
  assert.equal(ok, true, `${name}: ${detail}`);
}

function item(partial: Partial<VocabItem> & Pick<VocabItem, 'id' | 'lemma'>): VocabItem {
  return {
    targetLanguage: 'de',
    english: partial.lemma,
    senseLabel: null,
    partOfSpeech: 'noun',
    gender: 'masculine',
    plural: null,
    category: ['home'],
    competencies: ['vocab', 'gender'],
    user_added: 'y',
    ...partial,
  };
}

function pool(partial: Partial<Pool> & Pick<Pool, 'id' | 'name' | 'createdVia'>): Pool {
  return {
    language: 'de',
    words: [],
    deckSize: 10,
    pausedWordIds: [],
    ...partial,
  };
}

const homeWord = item({ id: 'de_kiste_custom', lemma: 'Kiste', category: ['home'] });
const masterHome = item({ id: 'de_haus', lemma: 'Haus', category: ['home'], user_added: undefined });
const frenchHome = item({ id: 'fr_boite', lemma: 'boîte', targetLanguage: 'fr', category: ['home'] });
const foodWord = item({ id: 'de_brot_custom', lemma: 'Brotlaib', category: ['food'] });

const curatedHome = pool({ id: 'home', name: 'Home', createdVia: 'curated', topicKey: 'home' });
const curatedFood = pool({ id: 'food', name: 'Food', createdVia: 'curated', topicKey: 'food' });
const customA = pool({ id: 'custom-a', name: 'List 1', createdVia: 'custom' });
const customB = pool({ id: 'custom-b', name: 'List 2', createdVia: 'custom' });
const frenchCustom = pool({ id: 'fr-custom', name: 'Liste', createdVia: 'custom', language: 'fr' });

const picked = selectMissingWordTargets({
  pools: [curatedHome, curatedFood, customA, customB, frenchCustom],
  language: 'de',
  originatingPoolId: 'home',
  checkedCustomIds: new Set(['custom-a', 'home', 'fr-custom']),
  categories: ['home', 'general'],
});
check(
  'originating curated, matching curated, and checked custom lists',
  picked.targets.map(entry => entry.id).join(',') === 'home,custom-a',
  picked.targets.map(entry => entry.id).join(','),
);
check(
  'the originating curated list and the checked custom list are explicit',
  picked.explicit.map(entry => entry.id).join(',') === 'home,custom-a',
  picked.explicit.map(entry => entry.id).join(','),
);

const bothTopics = selectMissingWordTargets({
  pools: [curatedHome, curatedFood, customA],
  language: 'de',
  originatingPoolId: 'custom-a',
  checkedCustomIds: new Set(['custom-a']),
  categories: ['home', 'food'],
});
check(
  'each tagged topic with a saved list is included once',
  bothTopics.targets.map(entry => entry.id).join(',') === 'custom-a,home,food',
  bothTopics.targets.map(entry => entry.id).join(','),
);

const missingTopic = selectMissingWordTargets({
  pools: [customA],
  language: 'de',
  checkedCustomIds: new Set(['custom-a']),
  categories: ['animals'],
});
check(
  'a tagged category with no curated list creates nothing',
  missingTopic.targets.map(entry => entry.id).join(',') === 'custom-a' && missingTopic.autoCurated.length === 0,
  missingTopic.targets.map(entry => entry.id).join(','),
);

const generalOnly = selectMissingWordTargets({
  pools: [curatedHome, customA],
  language: 'de',
  originatingPoolId: 'custom-a',
  checkedCustomIds: new Set(),
  categories: ['general'],
});
check(
  'the general tag adds no curated pool',
  generalOnly.targets.length === 0 && generalOnly.autoCurated.length === 0,
  generalOnly.targets.map(entry => entry.id).join(',') || 'none',
);

const customOriginChecked = selectMissingWordTargets({
  pools: [curatedHome, customA, customB],
  language: 'de',
  originatingPoolId: 'custom-a',
  checkedCustomIds: new Set(['custom-a']),
  categories: ['general'],
});
check(
  'a checked custom originating list receives the word',
  customOriginChecked.targets.map(entry => entry.id).join(',') === 'custom-a',
  customOriginChecked.targets.map(entry => entry.id).join(','),
);

const customOriginOpen = pool({
  id: 'custom-a',
  name: 'List 1',
  createdVia: 'custom',
  words: [{ item: homeWord, frequency: 'normal' }],
});
const customOriginUnchecked = selectMissingWordTargets({
  pools: [customOriginOpen, customB],
  language: 'de',
  originatingPoolId: 'custom-a',
  checkedCustomIds: new Set(['custom-b']),
  categories: ['general'],
});
check(
  'an unchecked custom originating list does not receive the word',
  customOriginUnchecked.targets.map(entry => entry.id).join(',') === 'custom-b'
    && !customOriginUnchecked.explicit.some(entry => entry.id === 'custom-a'),
  customOriginUnchecked.targets.map(entry => entry.id).join(','),
);
check(
  'an unchecked custom originating list does not block the save',
  !explicitLemmaDuplicate(customOriginUnchecked.explicit, 'Kiste'),
  'not blocked',
);

const already = pool({
  id: 'home',
  name: 'Home',
  createdVia: 'curated',
  topicKey: 'home',
  words: [{ item: homeWord, frequency: 'normal' }],
});
check(
  'a pool that already has the lemma is skipped',
  poolsToAppend([already, customA], 'kiste').map(entry => entry.id).join(',') === 'custom-a',
  'custom only',
);
check(
  'an explicit pool with the lemma is a duplicate',
  explicitLemmaDuplicate([already], 'Kiste'),
  'blocked',
);

const picker = customPickerPools([curatedHome, customA, curatedFood, customB]);
check(
  'the picker shows only custom lists',
  picker.map(entry => entry.id).join(',') === 'custom-a,custom-b',
  picker.map(entry => entry.id).join(','),
);
check('a custom originating list starts checked', originatingCustomStartsChecked(customA), 'custom');
check('a curated originating list does not start checked', !originatingCustomStartsChecked(curatedHome), 'curated');
check(
  'a curated originating list is still a save target',
  selectMissingWordTargets({
    pools: [curatedHome, customA],
    language: 'de',
    originatingPoolId: 'home',
    checkedCustomIds: new Set(),
    categories: ['general'],
  }).targets.some(entry => entry.id === 'home'),
  'home',
);

check('save is allowed with no checked list', missingWordSaveAllowed(), 'allowed');
check(
  'a repository duplicate is the same language, lemma, and part of speech',
  repositoryHasWord([{ language: 'de', item: homeWord }], 'de', 'kiste', 'noun')
    && !repositoryHasWord([{ language: 'de', item: homeWord }], 'de', 'kiste', 'verb')
    && !repositoryHasWord([{ language: 'de', item: homeWord }], 'fr', 'kiste', 'noun'),
  'language lemma pos',
);

const created = mergeCuratedTopicWords([masterHome], [homeWord, frenchHome, foodWord, homeWord], 'home', 'de');
check(
  'a later Home list gets the matching German word once',
  created.map(entry => entry.id).join(',') === 'de_haus,de_kiste_custom',
  created.map(entry => entry.id).join(','),
);
check(
  'another language and another category stay out',
  !created.some(entry => entry.id === 'fr_boite' || entry.id === 'de_brot_custom'),
  'excluded',
);
const duplicateMaster = mergeCuratedTopicWords(
  [masterHome],
  [item({ id: 'de_haus_custom', lemma: 'haus', category: ['home'] })],
  'home',
  'de',
);
check(
  'a repository word already in the master topic is not added again',
  duplicateMaster.map(entry => entry.id).join(',') === 'de_haus',
  duplicateMaster.map(entry => entry.id).join(','),
);
const basic = mergeCuratedTopicWords([masterHome], [homeWord], '__basic_words__', 'de');
check('Basic Words stays the master snapshot', basic.map(entry => entry.id).join(',') === 'de_haus', basic.map(entry => entry.id).join(','));

const browsed = mergeBrowseWords([masterHome], [homeWord, item({ id: 'de_haus_custom', lemma: 'Haus' })]);
check(
  'browse keeps master words and adds repository words once',
  browsed.map(entry => entry.id).join(',') === 'de_haus,de_kiste_custom',
  browsed.map(entry => entry.id).join(','),
);

const addWord = fs.readFileSync(new URL('../../app/add-word.tsx', import.meta.url), 'utf8');
const curated = fs.readFileSync(new URL('../../app/curated-list.tsx', import.meta.url), 'utf8');
const buildOwn = fs.readFileSync(new URL('../../app/build-your-own.tsx', import.meta.url), 'utf8');
const addExisting = fs.readFileSync(new URL('../../app/add-existing-word.tsx', import.meta.url), 'utf8');
check(
  'add word picker is optional custom lists',
  addWord.includes('Also add to your lists (optional)')
    && addWord.includes('customPickerPools')
    && addWord.includes('missingWordSaveAllowed')
    && !addWord.includes('Add to which list(s)?')
    && !addWord.includes('Create one in My Vocabulary first'),
  'picker copy',
);
check(
  'browse and topic creation merge repository words',
  curated.includes('mergeCuratedTopicWords')
    && buildOwn.includes('mergeBrowseWords')
    && addExisting.includes('mergeBrowseWords'),
  'merge calls',
);

console.log('case | result | detail');
for (const row of rows) console.log(row);
console.log(`missing word save ok (${rows.length} cases)`);
