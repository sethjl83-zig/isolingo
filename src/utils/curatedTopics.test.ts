import assert from 'node:assert/strict';
import fs from 'node:fs';
import { LIST_TOPIC_KEYS, listRowTopicKey } from '../components/lists/listTopicIcon.ts';
import { topicsStillToAdd } from './availableTopics.ts';
import {
  buildCuratedTopicEntries,
  findCuratedListToReuse,
  topicDisplayName,
  topicKeyForExactCuratedName,
  withCuratedTopicKey,
} from './curatedTopics.ts';
import { hiddenSenseLabelIds } from './topicSenseLabels.ts';
import type { VocabItem } from '../types/vocab.ts';

const glyphRoot = new URL(
  '../../node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/glyphmaps/',
  import.meta.url,
);
const ionicons = JSON.parse(fs.readFileSync(new URL('Ionicons.json', glyphRoot), 'utf8'));
const community = JSON.parse(fs.readFileSync(new URL('MaterialCommunityIcons.json', glyphRoot), 'utf8'));
const entypo = JSON.parse(fs.readFileSync(new URL('Entypo.json', glyphRoot), 'utf8'));

const topicIcon = fs.readFileSync(new URL('../components/lists/TopicIcon.tsx', import.meta.url), 'utf8');
const persisted = fs.readFileSync(new URL('../storage/persistedState.ts', import.meta.url), 'utf8');

const FILES = {
  de: new URL('../../docs/V0_German_Vocab_List.json', import.meta.url),
  fr: new URL('../../docs/V0_French_Vocab_List.json', import.meta.url),
  es: new URL('../../docs/V0_Spanish_Vocab_List.json', import.meta.url),
};

const EXPECTED_ORDER = [
  'Animals',
  'Basic Words',
  'Body',
  'Civics',
  'Culture',
  'Emotions',
  'Finance',
  'Food',
  'Health',
  'Home',
  'Leisure',
  'Linking Words',
  'Music',
  'Nature',
  'Objects',
  'People',
  'School',
  'Science',
  'Shopping',
  'Sports',
  'Technology',
  'Time',
  'Travel',
  'Work',
];

const EXPECTED_COUNTS: Record<string, Record<string, number>> = {
  de: { Music: 43, Sports: 60, Science: 58, School: 67, Civics: 81, Finance: 65, 'Linking Words': 41 },
  fr: { Music: 43, Sports: 60, Science: 58, School: 64, Civics: 83, Finance: 64, 'Linking Words': 44 },
  es: { Music: 43, Sports: 62, Science: 59, School: 68, Civics: 82, Finance: 68, 'Linking Words': 36 },
};

const NEW_KEYS = ['music', 'sports', 'civics', 'finance', 'school', 'science'] as const;

function load(language: keyof typeof FILES) {
  return JSON.parse(fs.readFileSync(FILES[language], 'utf8')) as { category: string[] }[];
}

const rows: string[] = [];
function check(name: string, ok: boolean, detail: string) {
  rows.push(`${ok ? 'pass' : 'FAIL'} | ${name} | ${detail}`);
  assert.equal(ok, true, `${name}: ${detail}`);
}

for (const language of ['de', 'fr', 'es'] as const) {
  const entries = buildCuratedTopicEntries(load(language));
  check(
    `${language} row count`,
    entries.length === 24,
    `${entries.length} rows`,
  );
  check(
    `${language} A-Z names`,
    entries.map(entry => entry.displayName).join(', ') === EXPECTED_ORDER.join(', '),
    entries.map(entry => entry.displayName).join(', '),
  );
  for (const [name, count] of Object.entries(EXPECTED_COUNTS[language])) {
    const entry = entries.find(item => item.displayName === name);
    check(
      `${language} ${name}`,
      entry?.words.length === count,
      `${entry?.words.length ?? 'missing'} words, key ${entry?.key ?? 'none'}`,
    );
  }
  check(
    `${language} connectors key`,
    entries.find(entry => entry.displayName === 'Linking Words')?.key === 'connectors',
    'stored key stays connectors',
  );
}

check('Finance display', topicDisplayName('finance') === 'Finance', topicDisplayName('finance'));
check('Civics display', topicDisplayName('civics') === 'Civics', topicDisplayName('civics'));
check('Linking Words display', topicDisplayName('connectors') === 'Linking Words', topicDisplayName('connectors'));

for (const key of NEW_KEYS) {
  check(`${key} known`, LIST_TOPIC_KEYS.includes(key), 'in LIST_TOPIC_KEYS');
  check(`${key} in TopicIcon`, new RegExp(`${key}:`).test(topicIcon), 'icon table entry');
}

const glyphChecks: [string, Record<string, number>, string][] = [
  ['note', entypo, 'Entypo'],
  ['american-football', ionicons, 'Ionicons'],
  ['bank', community, 'Material Community'],
  ['currency-usd', community, 'Material Community'],
  ['school', community, 'Material Community'],
  ['flask', community, 'Material Community'],
  ['body', ionicons, 'Ionicons'],
];
for (const [name, map, set] of glyphChecks) {
  check(`glyph ${name}`, Object.prototype.hasOwnProperty.call(map, name), `${set} code ${map[name]}`);
}

check('body still Ionicons', /set: 'ionicons'[\s\S]*name: 'body'/.test(topicIcon), 'body entry');
check(
  'new glyphs drop font padding',
  /ANDROID_CENTERED_TOPICS[\s\S]*music[\s\S]*science/.test(topicIcon)
    && /centeredGlyph: \{[\s\S]*includeFontPadding: false/.test(topicIcon),
  'includeFontPadding false on the six new glyphs',
);

for (const key of NEW_KEYS) {
  const renamed = listRowTopicKey({ createdVia: 'curated', topicKey: key });
  check(`${key} icon after rename`, renamed === key, `listRowTopicKey returned ${renamed}`);
}

const connectorsBackfill = withCuratedTopicKey({
  name: 'Connectors',
  createdVia: 'curated' as const,
  language: 'de',
});
check(
  'Connectors backfill keeps the name',
  connectorsBackfill.name === 'Connectors' && connectorsBackfill.topicKey === 'connectors',
  `name ${connectorsBackfill.name}, key ${connectorsBackfill.topicKey ?? 'none'}`,
);
check(
  'exact Connectors name',
  topicKeyForExactCuratedName('Connectors') === 'connectors',
  topicKeyForExactCuratedName('Connectors') ?? 'none',
);
check(
  'Linking Words name',
  topicKeyForExactCuratedName('Linking Words') === 'connectors',
  topicKeyForExactCuratedName('Linking Words') ?? 'none',
);
check(
  'People backfill unchanged',
  topicKeyForExactCuratedName('People') === 'people',
  topicKeyForExactCuratedName('People') ?? 'none',
);
check('load path uses backfill', persisted.includes('withCuratedTopicKey'), 'persistedState.ts');

const german = buildCuratedTopicEntries(load('de'));
const hiddenAfterBackfill = topicsStillToAdd(german, [connectorsBackfill], 'de');
check(
  'backfilled Connectors hides Linking Words',
  !hiddenAfterBackfill.some(entry => entry.key === 'connectors'),
  hiddenAfterBackfill.some(entry => entry.key === 'connectors') ? 'still shown' : 'hidden',
);

const keyed = topicsStillToAdd(
  german,
  [{ language: 'de', createdVia: 'curated', topicKey: 'connectors', name: 'My links' }],
  'de',
);
check(
  'stored connectors key hides Linking Words',
  !keyed.some(entry => entry.key === 'connectors'),
  keyed.some(entry => entry.key === 'connectors') ? 'still shown' : 'hidden',
);

const namedConnectors = findCuratedListToReuse(
  [{ name: 'Connectors', createdVia: 'curated', language: 'de' }],
  { key: 'connectors', displayName: 'Linking Words' },
);
const namedLinking = findCuratedListToReuse(
  [{ name: 'Linking Words', createdVia: 'curated', language: 'de' }],
  { key: 'connectors', displayName: 'Linking Words' },
);
const namedByKey = findCuratedListToReuse(
  [{ name: 'My links', topicKey: 'connectors', createdVia: 'curated', language: 'de' }],
  { key: 'connectors', displayName: 'Linking Words' },
);
check('reuse Connectors', namedConnectors?.name === 'Connectors', namedConnectors?.name ?? 'none');
check('reuse Linking Words', namedLinking?.name === 'Linking Words', namedLinking?.name ?? 'none');
check('reuse stored key', namedByKey?.topicKey === 'connectors', namedByKey?.name ?? 'none');

function word(id: string, english: string, lemma: string, senseLabel: string, category: string[]): VocabItem {
  return {
    id,
    targetLanguage: 'de',
    english,
    senseLabel,
    lemma,
    partOfSpeech: 'noun',
    gender: 'masculine',
    plural: null,
    category,
    competencies: ['vocab', 'gender'],
  };
}

const senseCases: [string, string, string, string][] = [
  ['Animals', 'animal', 'animals', 'a-animal'],
  ['Food', 'food', 'food', 'a-food'],
  ['Health', 'illness', 'health', 'a-health'],
  ['Technology', 'computer', 'technology', 'a-tech'],
];
for (const [name, label, category, id] of senseCases) {
  const hidden = hiddenSenseLabelIds({
    name,
    createdVia: 'curated',
    items: [word(id, `${label} word`, lemmaFor(id), label, [category])],
  });
  check(`sense hide ${name}`, hidden.has(id), hidden.has(id) ? 'hidden' : 'shown');
}

const linking = hiddenSenseLabelIds({
  name: 'Linking Words',
  createdVia: 'curated',
  items: [word('a-link', 'therefore', 'also', 'animal', ['connectors'])],
});
check('Linking Words does not use the sense table', linking.size === 0, `${linking.size} hidden`);

const customAnimals = hiddenSenseLabelIds({
  name: 'Animals',
  createdVia: 'custom',
  items: [word('a-custom', 'hound', 'Hundz', 'animal', ['animals'])],
});
check('custom Animals still shows the label', customAnimals.size === 0, `${customAnimals.size} hidden`);

function lemmaFor(id: string): string {
  return `Lemma${id}`;
}

console.log('case | result | detail');
for (const row of rows) console.log(row);
console.log(`curated topics ok (${rows.length} cases)`);
