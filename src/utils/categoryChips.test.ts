import assert from 'node:assert/strict';
import fs from 'node:fs';
import { filterVocabBySearch } from './vocabBank.ts';
import {
  addWordCategoryTags,
  buildCuratedTopicEntries,
  categoryChipLabel,
  sortCategoriesByLabel,
  storedCategories,
  topicKeyForExactCuratedName,
} from './curatedTopics.ts';
import type { VocabItem } from '../types/vocab.ts';

const german = JSON.parse(
  fs.readFileSync(new URL('../../docs/V0_German_Vocab_List.json', import.meta.url), 'utf8'),
) as VocabItem[];

const buildOwn = fs.readFileSync(new URL('../../app/build-your-own.tsx', import.meta.url), 'utf8');
const addExisting = fs.readFileSync(new URL('../../app/add-existing-word.tsx', import.meta.url), 'utf8');
const addWord = fs.readFileSync(new URL('../../app/add-word.tsx', import.meta.url), 'utf8');
const topicIcon = fs.readFileSync(new URL('../components/lists/TopicIcon.tsx', import.meta.url), 'utf8');
const curated = fs.readFileSync(new URL('../../app/curated-list.tsx', import.meta.url), 'utf8');

const rows: string[] = [];
function check(name: string, ok: boolean, detail: string) {
  rows.push(`${ok ? 'pass' : 'FAIL'} | ${name} | ${detail}`);
  assert.equal(ok, true, `${name}: ${detail}`);
}

function inTag(tag: string) {
  return german.filter(word => word.category.includes(tag));
}

const finance = inTag('finance');
check('finance chip count', finance.length === 65 && finance.every(word => word.category.includes('finance')), `${finance.length} words`);
check(
  'finance excludes a non-finance word',
  finance.every(word => word.id !== 'de_hund') && german.some(word => word.id === 'de_hund'),
  'Hund stays out of finance',
);
const basicNouns = inTag('basic nouns');
check(
  'basic nouns chip',
  basicNouns.length === 295 && basicNouns.every(word => word.category.includes('basic nouns')),
  `${basicNouns.length} words`,
);
check(
  'basic nouns stays off a verb-only word',
  german.some(word => word.category.includes('basic verbs') && !word.category.includes('basic nouns'))
    && basicNouns.every(word => word.category.includes('basic nouns')),
  'verbs are not pulled in',
);
const linking = inTag('connectors');
check(
  'linking words chip uses connectors',
  categoryChipLabel('connectors') === 'Linking Words' && linking.length === 41 && linking.every(word => word.category.includes('connectors')),
  `${linking.length} words`,
);

const labels = sortCategoriesByLabel([...new Set(german.flatMap(word => word.category))]).map(categoryChipLabel);
const expectedLabels = [
  'Animals', 'Basic Adjectives', 'Basic Adverbs', 'Basic Nouns', 'Basic Verbs',
  'Body', 'Civics', 'Culture', 'Emotions', 'Finance', 'Food', 'Health', 'Home',
  'Leisure', 'Linking Words', 'Music', 'Nature', 'Objects', 'People', 'School',
  'Science', 'Shopping', 'Sports', 'Technology', 'Time', 'Travel', 'Work',
];
check('chip order', labels.join(', ') === expectedLabels.join(', '), labels.join(', '));
check('four basic chips stay separate', expectedLabels.filter(label => label.startsWith('Basic ')).length === 4, 'four labels');

const draft = { selectedCategory: 'finance' };
check('draft stores the raw tag', draft.selectedCategory === 'finance' && categoryChipLabel(draft.selectedCategory) === 'Finance', draft.selectedCategory);
check(
  'draft filter matches the raw tag',
  inTag(draft.selectedCategory).every(word => word.category.includes('finance')),
  'finance',
);

const inside = filterVocabBySearch(finance, 'bank', 'english');
check(
  'search inside finance',
  inside.length > 0 && inside.every(word => word.category.includes('finance') && word.english.toLowerCase().includes('bank')),
  `${inside.length} matches`,
);

for (const [name, screen] of [['build your own wiring', buildOwn], ['add existing wiring', addExisting]] as const) {
  check(
    name,
    screen.includes('categoryChipLabel(cat)')
      && screen.includes('sortCategoriesByLabel(getUniqueCategories')
      && screen.includes('w.category.includes(selectedCategory)'),
    'label, sort, raw filter',
  );
}

const addTags = addWordCategoryTags();
check('add word chip count', addTags.length === 24, `${addTags.length}`);
check(
  'add word order',
  addTags.map(categoryChipLabel).join(', ') === `${expectedLabels.filter(label => !label.startsWith('Basic ')).join(', ')}, General`,
  addTags.map(categoryChipLabel).join(', '),
);
check('add word has no basic tags', addTags.every(tag => !tag.startsWith('basic ')), addTags.filter(tag => tag.startsWith('basic')).join(', ') || 'none');
check('linking words value', addTags.includes('connectors') && categoryChipLabel('connectors') === 'Linking Words', 'connectors');
check('finance value', addTags.includes('finance') && categoryChipLabel('finance') === 'Finance', 'finance');
check('general last', addTags[addTags.length - 1] === 'general' && categoryChipLabel('general') === 'General', 'general');
check('several chips', storedCategories(['connectors', 'finance']).join(',') === 'connectors,finance', 'connectors,finance');
check('no chip stores general', storedCategories([]).join(',') === 'general', 'general');
check(
  'add word screen uses those values',
  addWord.includes('storedCategories(categories)')
    && addWord.includes('addWordCategoryTags()')
    && addWord.includes('categoryChipLabel(cat)')
    && addWord.includes("tint={active ? '#38A19A' : '#000000'}")
    && addWord.includes('opacity: active ? 1 : 0.5')
    && addWord.includes('wellSize={CHIP_ICON}')
    && addWord.includes('const CHIP_ICON = 16'),
  'tint, opacity, 16pt, raw tags',
);
check(
  'add word checklist is optional custom lists',
  addWord.includes('Also add to your lists (optional)')
    && addWord.includes('customPickerPools(allPools)')
    && addWord.includes('recordUserAddedWord'),
  'optional custom lists and repository save',
);
check(
  'tint is opt-in',
  topicIcon.includes('tint?:')
    && topicIcon.includes("tint ? 'transparent'")
    && !curated.includes('tint='),
  'Study a Topic does not pass tint',
);
check(
  'basic labels are not study topics',
  topicKeyForExactCuratedName('Basic Nouns') === undefined
    && !buildCuratedTopicEntries(german).some(entry => entry.displayName === 'Basic Nouns'),
  'Study a Topic unchanged',
);

console.log('case | result | detail');
for (const row of rows) console.log(row);
console.log(`category chips ok (${rows.length} cases)`);
