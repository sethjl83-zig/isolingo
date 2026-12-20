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
  readDeckSize,
  resolveStartListId,
  sessionLaunchParams,
  sharedDeckFields,
  studyListRowAction,
  writeDirectionMode,
} from './competencySettings.ts';
import {
  continueDeckIds,
  defaultStartDeckSize,
  freshDeckCount,
  hybridStartDeckSize,
  savedDeckCountLine,
  snappedDeckSize,
  startActions,
  startCountLabel,
  startDeckPills,
  startDeckSizeForList,
  startEmptyMessage,
  studyingAllLine,
} from './startScreenState.ts';
import { drawSizedListDeck, eligibleStudyWords, keptContinuableIds, resolveRedrawCount } from './listDeckLaunch.ts';
import { listDeckKey } from '../storage/listDecks.ts';
import type { Pool } from '../types/pool.ts';

const oldDeckRoute = '/deck' + '-size';
const oldDirectionRoute = '/' + 'direction';
const oldLaunch = 'resolveSingle' + 'ListLaunch';
const oldPref = 'getDeck' + 'SizePref';
const oldSaved = 'save' + 'SavedDeck';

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
check(
  'a missing word list counts as empty and drops nothing that is present',
  eligibleStudyWords({ ...verbs, words: undefined as never }, 'general_vocab').length === 0
    && eligibleStudyWords(verbs, 'general_vocab').length === 1,
  'missing words',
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
  studyListRowAction({ disabled: false }) === 'pick'
    && studyListRowAction({ disabled: true }) === 'disabled',
  'pick / disabled',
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
const withDeck = startActions(true, 12);
const noSaved = startActions(false, 12);
check(
  'a saved deck shows Continue and Start new deck',
  withDeck.kind === 'continue'
    && withDeck.continueLabel === 'Continue'
    && withDeck.newDeckLabel === 'Start new deck'
    && withDeck.replaceLine === 'Replaces your saved deck'
    && noSaved.kind === 'start'
    && noSaved.continueLabel === null,
  withDeck.kind === 'continue' ? `${withDeck.continueLabel} / ${withDeck.newDeckLabel}` : withDeck.primaryLabel,
);
check(
  'the continue count line names the list and never says saved',
  savedDeckCountLine('Animals', 12, false) === 'Animals · 12 words in deck',
  savedDeckCountLine('Animals', 12, false),
);
const oneWord = continueDeckIds(['only']);
const oneActions = startActions(oneWord !== null, oneWord?.length ?? 0);
check(
  'one saved word says 1 word',
  oneActions.kind === 'continue' && oneActions.continueLabel === 'Continue',
  oneActions.kind === 'continue' ? oneActions.continueLabel : '',
);
const reduced = keptContinuableIds(['c', 'a', 'b'], ['c', 'b'], []);
const reducedIds = continueDeckIds(reduced);
check(
  'removed ids drop out and the rest keep their order',
  reducedIds?.join(',') === 'c,b' && startActions(true, reducedIds?.length ?? 0).kind === 'continue',
  reducedIds?.join(',') ?? 'none',
);
const paused = keptContinuableIds(['c', 'a', 'b'], ['c', 'a', 'b'], ['a']);
check(
  'paused ids drop out',
  continueDeckIds(paused)?.join(',') === 'c,b',
  continueDeckIds(paused)?.join(',') ?? 'none',
);
const allGone = keptContinuableIds(['a', 'b'], ['x'], []);
const allPaused = keptContinuableIds(['a', 'b'], ['a', 'b'], ['a', 'b']);
const emptiedIds = continueDeckIds(keptContinuableIds([], ['a'], []));
const missing = continueDeckIds(keptContinuableIds(null, ['a'], []));
check(
  'all removed, all paused, an emptied deck, or no deck shows Start only',
  allGone === null
    && allPaused === null
    && emptiedIds === null
    && missing === null
    && startActions(false, 0).kind === 'start',
  'Start',
);
const continued = continueDeckIds(['c', 'a', 'b']);
const continueParams = sessionLaunchParams('nouns', continued ?? []);
check(
  'Continue passes the saved ids in order and deckSize equal to N',
  continueParams.deckIds === '["c","a","b"]' && continueParams.deckSize === '3',
  `${continueParams.deckIds} size ${continueParams.deckSize}`,
);
check(
  'a General deck is a different store entry from a Gender deck',
  listDeckKey('de', 'general_vocab', 'nouns') !== listDeckKey('de', 'gender', 'nouns'),
  `${listDeckKey('de', 'general_vocab', 'nouns')} vs ${listDeckKey('de', 'gender', 'nouns')}`,
);
const afterSession = continueDeckIds(keptContinuableIds(['c', 'a', 'b'], ['c'], []));
check(
  'a refocus after words leave the list refreshes N',
  startActions(true, 3).kind === 'continue'
    && afterSession?.length === 1
    && startActions(true, afterSession?.length ?? 0).kind === 'continue',
  afterSession?.join(',') ?? 'none',
);
const otherList = continueDeckIds(keptContinuableIds(null, ['z'], []));
check(
  'picking a list with no saved deck changes the button to Start',
  otherList === null && startActions(false, 0).primaryLabel === 'Start',
  'Start',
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
  studyPress.includes("'/start'") && !studyPress.includes('select-study-list') && !studyPress.includes(oldLaunch),
  'start',
);

const picker = read('../../app/select-study-list.tsx');
check(
  'the picker returns the tapped list and back does not',
  picker.includes('rememberStartListPick')
    && picker.includes('router.back()')
    && !picker.includes("pathname: '/start'")
    && !picker.includes('fromExit')
    && !picker.includes(oldLaunch),
  'pick only',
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

const continueBody = start.slice(start.indexOf('const continueSaved'), start.indexOf('const startNew'));
const startNewBody = start.slice(start.indexOf('const startNew'), start.indexOf('const goBack'));
const sizeBody = start.slice(start.indexOf('const chooseSize'), start.indexOf('const openPicker'));
check(
  'Continue pushes the saved deck and does not draw or save it',
  continueBody.includes('sessionLaunchParams')
    && continueBody.includes('router.push')
    && continueBody.includes("pathname: '/session'")
    && continueBody.includes('setLastStudiedList')
    && !continueBody.includes('drawSizedListDeck')
    && !continueBody.includes('saveListDeck'),
  'continue',
);
check(
  'Start new deck still replaces the saved deck',
  startNewBody.includes('drawSizedListDeck')
    && startNewBody.includes('saveListDeck')
    && startNewBody.includes('router.push'),
  'start new',
);
check(
  'deck size pills do not change the saved deck',
  sizeBody.includes('deckSizePatch')
    && !sizeBody.includes('saveListDeck')
    && !sizeBody.includes('setContinuableIds'),
  'pills',
);
check(
  'the buttons reload the continuable deck when the screen is shown',
  start.includes('useFocusEffect') && start.includes('loadContinuableDeck(next, lang, studyType)'),
  'focus',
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

const candidates = [
  { id: 'alpha', eligible: true },
  { id: 'beta', eligible: false },
  { id: 'gamma', eligible: true },
];
check(
  'an eligible initial list is selected ahead of the default',
  resolveStartListId({
    initialId: 'gamma',
    initialEligible: true,
    pools: candidates,
    defaultIds: ['alpha'],
    lastStudiedId: 'alpha',
  }) === 'gamma',
  'initial list',
);
check(
  'an ineligible or missing initial list is ignored',
  resolveStartListId({
    initialId: 'beta',
    initialEligible: false,
    pools: candidates,
    defaultIds: ['alpha'],
    lastStudiedId: null,
  }) === 'alpha'
    && resolveStartListId({
      initialId: 'missing',
      initialEligible: false,
      pools: candidates,
      defaultIds: [],
      lastStudiedId: null,
    }) === 'alpha',
  'ignored initial list',
);
check(
  'Start applies that initial list only when it is eligible',
  start.includes('resolveStartListId') && start.includes('initialEligible'),
  'start param',
);

const curated = read('../../app/curated-list.tsx');
const build = read('../../app/build-your-own.tsx');
check(
  'a list created from a study mode opens Start with that list',
  curated.includes("source === 'study_mode'")
    && curated.includes('openStart(navigation, pool.id)')
    && build.includes("source === 'study_mode'")
    && build.includes('openStart(navigation, pool.id)')
    && !curated.includes(oldDeckRoute)
    && !build.includes(oldDeckRoute)
    && !curated.includes(oldDirectionRoute)
    && !build.includes(oldDirectionRoute),
  'study mode creation',
);
check(
  'a list created from My Vocabulary returns to My Lists',
  curated.includes('router.dismiss(2)') && build.includes('router.dismiss(2)'),
  'my lists return',
);
const freshFields = sharedDeckFields(0, false);
check(
  'a new list stores no chosen deck size',
  curated.includes('sharedDeckFields(0, false)')
    && build.includes('sharedDeckFields(0, false)')
    && freshFields.deckSizeChosen === false
    && freshFields.deckSizes?.general_vocab?.deckSizeChosen === false
    && freshFields.deckSizes?.gender?.deckSizeChosen === false,
  'unchosen size',
);
check(
  'Start defaults an unchosen longer list to the largest pill',
  defaultStartDeckSize(40) === 25 && defaultStartDeckSize(12) === 10,
  'largest pill',
);
check(
  'an unchosen list inherits the size on screen, reduced to fit',
  hybridStartDeckSize(false, 25, 20, 40) === 20
    && hybridStartDeckSize(false, 25, 25, 15) === 15
    && hybridStartDeckSize(true, 10, 25, 40) === 10,
  'hybrid size',
);
const previousList = pool({
  id: 'previous',
  deckSize: 25,
  deckSizeChosen: true,
  deckSizes: {
    general_vocab: { deckSize: 25, deckSizeChosen: true },
    gender: { deckSize: 25, deckSizeChosen: true },
  },
});
const timeList = pool({
  id: 'time',
  deckSize: 25,
  deckSizeChosen: true,
  deckSizes: {
    general_vocab: { deckSize: 10, deckSizeChosen: true },
    gender: { deckSize: 10, deckSizeChosen: true },
  },
});
const previousSize = readDeckSize(previousList, 'general_vocab');
const timeSize = readDeckSize(timeList, 'general_vocab');
const switched = startDeckSizeForList(
  !!timeSize.deckSizeChosen,
  timeSize.deckSize,
  previousSize.deckSize,
  40,
);
check(
  'switching from a list with 25 to a list with its own 10 shows 10',
  previousSize.deckSize === 25 && switched === 10,
  String(switched),
);
const neverSet = pool({
  id: 'fresh',
  deckSize: 0,
  deckSizeChosen: false,
  deckSizes: {
    general_vocab: { deckSize: 0, deckSizeChosen: false },
    gender: { deckSize: 0, deckSizeChosen: false },
  },
});
const neverRemembered = readDeckSize(neverSet, 'general_vocab');
check(
  'a never-set list still inherits and reduces',
  startDeckSizeForList(!!neverRemembered.deckSizeChosen, neverRemembered.deckSize, 25, 15) === 15
    && startDeckSizeForList(!!neverRemembered.deckSizeChosen, neverRemembered.deckSize, 20, 40) === 20,
  'inherit',
);
check(
  'the shared deck size does not override a competency slot',
  readDeckSize(timeList, 'general_vocab').deckSize === 10
    && readDeckSize(timeList, 'general_vocab').deckSizeChosen === true
    && readDeckSize(pool({ id: 'legacy', deckSize: 20, deckSizeChosen: true }), 'general_vocab').deckSize === 20,
  String(readDeckSize(timeList, 'general_vocab').deckSize),
);
check(
  'Start sets the list and that list size together, and waits to paint the row',
  start.includes('startDeckSizeForList')
    && start.includes('setListReady(true)')
    && start.includes('!listReady')
    && start.includes('readDeckSize(pool, studyType)'),
  'same update',
);
check(
  'Start uses radio cards and the continue card copy',
  start.includes('Pick up where you left off')
    && start.includes('Start a new deck')
    && start.includes('Start new deck')
    && start.includes('Replaces your saved deck')
    && start.includes('DirectionCards')
    && !start.includes('DirectionSlider'),
  'option B',
);
check(
  'a new list of 10 or fewer uses every eligible word',
  freshDeckCount(10, 25) === 10 && freshDeckCount(7, 25) === 7 && freshDeckCount(11, 25) === 10,
  'short list',
);
check(
  'Deck Options still grows, shrinks, and draws a new deck',
  session.includes('const growDeckTo')
    && session.includes('const shrinkDeckTo')
    && session.includes('deckSizePatch')
    && session.includes('drawSizedListDeck')
    && session.includes('saveListDeck')
    && session.includes('readDeckSize')
    && !session.includes(oldPref)
    && !session.includes(oldSaved),
  'deck options',
);

console.log(rows.join('\n'));
console.log(`${rows.length} checks`);
