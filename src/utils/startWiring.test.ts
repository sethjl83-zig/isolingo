/**
 * Start screen wiring: which list opens, deck size per competency,
 * direction per competency and language, and the fresh deck Start draws.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  directionAfterSessionSlider,
  directionForStudy,
  ensureDeckSizes,
  ensureDirectionModes,
  pickStartList,
  sessionLaunchParams,
  studyListRowAction,
  writeDirectionMode,
} from './competencySettings.ts';
import {
  freshDeckCount,
  snappedDeckSize,
  startCountLabel,
  startDeckPills,
  startEmptyMessage,
  startLaunchLabel,
  studyingAllLine,
} from './startScreenState.ts';
import { drawSizedListDeck, eligibleStudyWords, resolveRedrawCount } from './listDeckLaunch.ts';
import type { Pool } from '../types/pool.ts';

const rows: string[] = [];
function check(name: string, ok: boolean, detail: string) {
  rows.push(`${ok ? 'pass' : 'FAIL'} | ${name} | ${detail}`);
  assert.equal(ok, true, `${name}: ${detail}`);
}

function pool(partial: Partial<Pool> & Pick<Pool, 'id'>): Pool {
  return {
    name: partial.id,
    language: 'de',
    words: [],
    deckSize: 25,
    createdVia: 'custom',
    pausedWordIds: [],
    ...partial,
  };
}

const read = (path: string) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');

const nouns = pool({
  id: 'nouns',
  words: [
    { item: { id: 'a', partOfSpeech: 'noun', gender: 'm' } as never, frequency: 'normal' },
    { item: { id: 'b', partOfSpeech: 'noun', gender: 'f' } as never, frequency: 'normal' },
  ],
});
const verbs = pool({
  id: 'verbs',
  words: [
    { item: { id: 'c', partOfSpeech: 'verb', gender: null } as never, frequency: 'normal' },
  ],
});
check(
  'gender eligibility skips a list with no nouns',
  eligibleStudyWords(verbs, 'gender').length === 0 && eligibleStudyWords(nouns, 'gender').length === 2,
  `${eligibleStudyWords(verbs, 'gender').length} verbs, ${eligibleStudyWords(nouns, 'gender').length} nouns`,
);
check(
  'general eligibility counts every unpaused word',
  eligibleStudyWords(verbs, 'general_vocab').length === 1,
  String(eligibleStudyWords(verbs, 'general_vocab').length),
);

const lists = [
  { id: 'alpha', eligible: true },
  { id: 'beta', eligible: false },
  { id: 'gamma', eligible: true },
];
check(
  'preselect uses the default list',
  pickStartList(lists, ['gamma'], 'alpha') === 'gamma',
  pickStartList(lists, ['gamma'], 'alpha') ?? 'none',
);
check(
  'preselect uses the last studied list when the default is missing',
  pickStartList(lists, ['gone'], 'alpha') === 'alpha',
  pickStartList(lists, ['gone'], 'alpha') ?? 'none',
);
check(
  'preselect uses the first eligible list',
  pickStartList(lists, ['gone'], 'missing') === 'alpha',
  pickStartList(lists, ['gone'], 'missing') ?? 'none',
);
check(
  'preselect is empty when nothing is eligible',
  pickStartList([{ id: 'beta', eligible: false }], ['beta'], 'beta') === null,
  'none',
);
check(
  'an ineligible gender default is skipped',
  pickStartList(
    [
      { id: 'verbs', eligible: false },
      { id: 'nouns', eligible: true },
    ],
    ['verbs'],
    null,
  ) === 'nouns',
  'nouns',
);

check(
  'picker returns a list without launching',
  studyListRowAction({ pickMode: true, disabled: false }) === 'pick'
    && studyListRowAction({ pickMode: false, disabled: false }) === 'launch'
    && studyListRowAction({ pickMode: true, disabled: true }) === 'disabled',
  'pick / launch / disabled',
);

const copied = ensureDeckSizes(pool({ id: 'old', deckSize: 20, deckSizeChosen: true }));
check(
  'deck size migration copies the shared size to both competencies',
  copied.deckSizes?.general_vocab?.deckSize === 20
    && copied.deckSizes?.gender?.deckSize === 20
    && copied.deckSizes?.general_vocab?.deckSizeChosen === true
    && copied.deckSizes?.gender?.deckSizeChosen === true
    && copied.deckSize === 20,
  `general ${copied.deckSizes?.general_vocab?.deckSize}, gender ${copied.deckSizes?.gender?.deckSize}, shared ${copied.deckSize}`,
);
const already = pool({
  id: 'kept',
  deckSize: 20,
  deckSizeChosen: true,
  deckSizes: {
    general_vocab: { deckSize: 15, deckSizeChosen: true },
    gender: { deckSize: 10, deckSizeChosen: true },
  },
});
const kept = ensureDeckSizes(already);
check(
  'a list that already has both sizes is left unchanged',
  kept === already
    && kept.deckSizes?.general_vocab?.deckSize === 15
    && kept.deckSizes?.gender?.deckSize === 10
    && kept.deckSize === 20,
  `general ${kept.deckSizes?.general_vocab?.deckSize}, gender ${kept.deckSizes?.gender?.deckSize}`,
);

function pillsFor(count: number, gender: boolean) {
  return `${startDeckPills(count).join(',') || 'none'} / ${studyingAllLine(count) ?? 'pills'} / ${startCountLabel(count, gender)}`;
}
for (const count of [8, 10, 11, 15, 25]) {
  const pills = startDeckPills(count);
  const expected = count <= 10 ? '' : [10, 15, 20, 25].filter(size => size <= count).join(',');
  check(
    `pills for ${count} words`,
    pills.join(',') === expected && (count > 10) === (studyingAllLine(count) === null),
    pillsFor(count, false),
  );
  check(
    `pills for ${count} gender nouns`,
    startDeckPills(count).join(',') === expected && startCountLabel(count, true).includes('noun'),
    pillsFor(count, true),
  );
}
check(
  'a saved size snaps down when the list shrinks',
  snappedDeckSize(25, 15) === 15
    && snappedDeckSize(20, 25) === 20
    && snappedDeckSize(25, 11) === 10
    && snappedDeckSize(25, 8) === null
    && snappedDeckSize(25, 15) === resolveRedrawCount(25, 15),
  `15->${snappedDeckSize(25, 15)}, 25->${snappedDeckSize(20, 25)}, 11->${snappedDeckSize(25, 11)}`,
);

const migrated = ensureDirectionModes('target_to_native', null);
const six = (['general_vocab', 'gender'] as const).flatMap(studyType =>
  (['de', 'fr', 'es'] as const).map(language => migrated[studyType][language]),
);
check(
  'direction migration fills all six combinations',
  six.length === 6 && six.every(mode => mode === 'target_to_native'),
  six.join(','),
);
const again = ensureDirectionModes('mixed', migrated);
check(
  'a later load does not replace directions that are already stored',
  again.general_vocab.de === 'target_to_native' && again.gender.es === 'target_to_native',
  `${again.general_vocab.de} / ${again.gender.es}`,
);
const oneChanged = writeDirectionMode(migrated, 'gender', 'fr', 'mixed');
check(
  'writing one direction leaves the other five',
  oneChanged.gender.fr === 'mixed' && oneChanged.general_vocab.de === 'target_to_native',
  `${oneChanged.gender.fr} / ${oneChanged.general_vocab.de}`,
);
const opened = directionForStudy(oneChanged, 'gender', 'fr', 'target_to_native');
const afterSlider = directionAfterSessionSlider(opened, 'native_to_target');
check(
  'the session starts from the saved direction and the slider stays on the session',
  opened === 'mixed' && afterSlider.saved === 'mixed' && afterSlider.session === 'native_to_target',
  `saved ${afterSlider.saved}, session ${afterSlider.session}`,
);

check(
  'a fresh deck uses the chosen size, or every word when the list is short',
  freshDeckCount(25, 15) === 15
    && freshDeckCount(8, 25) === 8
    && freshDeckCount(10, 20) === 10
    && freshDeckCount(11, 25) === 10,
  `25->${freshDeckCount(25, 15)}, 8->${freshDeckCount(8, 25)}, 10->${freshDeckCount(10, 20)}, 11->${freshDeckCount(11, 25)}`,
);
const params = sessionLaunchParams('nouns', ['a', 'b', 'c']);
check(
  'Start passes the list, the deck size, and the deck ids',
  params.poolIds === '["nouns"]' && params.deckSize === '3' && params.deckIds === '["a","b","c"]',
  `${params.poolIds} size ${params.deckSize}`,
);
check(
  'the launch button is Start, or Start New when a deck is already saved',
  startLaunchLabel(false) === 'Start' && startLaunchLabel(true) === 'Start New',
  `${startLaunchLabel(false)} / ${startLaunchLabel(true)}`,
);
check(
  'an empty gender list says there are no nouns',
  startEmptyMessage(true) === 'No lists with nouns yet'
    && startEmptyMessage(false) === 'No lists with words yet',
  startEmptyMessage(true),
);

const dashboard = read('../../app/dashboard.tsx');
const studyPress = dashboard.slice(
  dashboard.indexOf('const handleStudyModePress'),
  dashboard.indexOf('return (', dashboard.indexOf('const handleStudyModePress')),
);
check(
  'no language still shows the banner and does not open Start',
  studyPress.includes('Select a language from the dropdown above first')
    && studyPress.includes('if (!language)')
    && studyPress.indexOf('if (!language)') < studyPress.indexOf("'/start'"),
  'banner before start',
);
check(
  'no lists still opens Add List',
  studyPress.includes('pools.length === 0') && studyPress.includes("'/add-list'"),
  'add-list',
);
check(
  'a language with lists opens Start',
  studyPress.includes("'/start'") && !studyPress.includes('select-study-list') && !studyPress.includes('resolveSingleListLaunch'),
  'start',
);

const picker = read('../../app/select-study-list.tsx');
check(
  'pick mode returns the list and the old tap still launches',
  picker.includes("pick === '1'")
    && picker.includes('rememberStartListPick')
    && picker.includes('resolveSingleListLaunch')
    && picker.includes('if (pickMode)'),
  'pick and launch both present',
);

const start = read('../../app/start.tsx');
const drawn = drawSizedListDeck(pool({
  id: 'many',
  words: Array.from({ length: 12 }, (_, index) => ({
    item: { id: `n${index}`, partOfSpeech: 'noun', gender: 'm' } as never,
    frequency: 'normal' as const,
  })),
}), 'gender', freshDeckCount(12, 10));
check(
  'a gender deck draws the chosen number of nouns',
  drawn.length === 10 && drawn.every(id => id.startsWith('n')),
  `${drawn.length} nouns`,
);

check(
  'Start New saves a fresh deck and pushes the session',
  start.includes('saveListDeck')
    && start.includes('drawSizedListDeck')
    && start.includes("pathname: '/session'")
    && start.includes('router.push')
    && start.includes('setLastStudiedList')
    && start.includes('startLaunchLabel')
    && !start.includes('Continue ('),
  'push session',
);

const session = read('../../app/session.tsx');
const slider = session.slice(
  session.indexOf('const selectSessionDirection'),
  session.indexOf('Pool-derived session vocab'),
);
check(
  'the session slider does not write the saved direction',
  session.includes('directionForStudy')
    && slider.includes('setSessionDirection')
    && !slider.includes('setDirectionMode'),
  'session only',
);

const direction = read('../../app/direction.tsx');
check(
  'the Direction screen reads the competency direction and still saves it',
  direction.includes('directionForStudy') && direction.includes('setDirectionMode'),
  'direction screen',
);

console.log(rows.join('\n'));
console.log(`${rows.length} checks`);
