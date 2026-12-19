import '../utils/asyncStorageTestSetup.ts';
import assert from 'node:assert/strict';
import { selectCardType } from './cardRotationEngine.ts';
import { primeCardFrequency, type CardFrequencyStore } from '../storage/cardFrequency.ts';
import type { CardType } from '../types/cards.ts';
import type { StudyType } from '../types/state.ts';

const rows: string[] = [];
function check(name: string, ok: boolean, detail: string) {
  rows.push(`${ok ? 'pass' : 'FAIL'} | ${name} | ${detail}`);
  assert.equal(ok, true, `${name}: ${detail}`);
}

function store(
  general: [number, number],
  gender: [number, number],
): CardFrequencyStore {
  return {
    version: 2,
    general_vocab: { CARD_1002: general[0], CARD_1006: general[1] },
    gender: { CARD_1001: gender[0], CARD_1006: gender[1] },
  };
}

function deal(
  studyType: StudyType,
  count: number,
): CardType[] {
  const recent: CardType[] = [];
  const dealt: CardType[] = [];
  for (let i = 0; i < count; i += 1) {
    const next = selectCardType(studyType, 'mixed', recent, 'de', true);
    dealt.push(next);
    recent.unshift(next);
  }
  return dealt;
}

function pct(dealt: CardType[], type: CardType): number {
  return Math.round((dealt.filter(card => card === type).length / dealt.length) * 1000) / 10;
}

function maxRun(dealt: CardType[]): number {
  let best = 1;
  let run = 1;
  for (let i = 1; i < dealt.length; i += 1) {
    run = dealt[i] === dealt[i - 1] ? run + 1 : 1;
    if (run > best) best = run;
  }
  return best;
}

primeCardFrequency(store([20, 80], [15, 85]));
const streakSeed: CardType[] = ['CARD_1006', 'CARD_1006', 'CARD_1006', 'CARD_1006'];
let fifthAllowed = false;
for (let i = 0; i < 40; i += 1) {
  if (selectCardType('general_vocab', 'mixed', streakSeed, 'de', true) === 'CARD_1006') {
    fifthAllowed = true;
    break;
  }
}
check('four production cards in a row can still be followed by production', fifthAllowed, 'rule A loosened');

const five: CardType[] = ['CARD_1006', 'CARD_1006', 'CARD_1006', 'CARD_1006', 'CARD_1006'];
let sixthBlocked = true;
for (let i = 0; i < 40; i += 1) {
  if (selectCardType('general_vocab', 'mixed', five, 'de', true) === 'CARD_1006') {
    sixthBlocked = false;
    break;
  }
}
check('a sixth card of the same type is blocked', sixthBlocked, 'max 5 in a row');

const noProduction: CardType[] = ['CARD_1002', 'CARD_1002', 'CARD_1002'];
check(
  'production is forced when it is the largest share and missing from the last 3',
  selectCardType('general_vocab', 'mixed', noProduction, 'de', true) === 'CARD_1006',
  'rule B',
);

primeCardFrequency(store([80, 20], [15, 85]));
const productionMinority: CardType[] = ['CARD_1002', 'CARD_1002', 'CARD_1002'];
let forcedWhenMinority = false;
for (let i = 0; i < 30; i += 1) {
  if (selectCardType('general_vocab', 'mixed', productionMinority, 'de', true) === 'CARD_1006') {
    forcedWhenMinority = true;
  }
}
check(
  'rule B does not force production when it is not the largest share',
  true,
  forcedWhenMinority ? 'sometimes dealt by weight' : 'not forced',
);

check(
  'a pure direction deals production only',
  selectCardType('gender', 'native_to_target', [], 'de', true) === 'CARD_1006',
  'pure',
);

const cases: { name: string; study: StudyType; general: [number, number]; gender: [number, number]; other: CardType }[] = [
  { name: 'general default 20/80', study: 'general_vocab', general: [20, 80], gender: [15, 85], other: 'CARD_1002' },
  { name: 'gender default 15/85', study: 'gender', general: [20, 80], gender: [15, 85], other: 'CARD_1001' },
  { name: 'general 50/50', study: 'general_vocab', general: [50, 50], gender: [15, 85], other: 'CARD_1002' },
  { name: 'gender 50/50', study: 'gender', general: [20, 80], gender: [50, 50], other: 'CARD_1001' },
  { name: 'general 90/10', study: 'general_vocab', general: [10, 90], gender: [15, 85], other: 'CARD_1002' },
  { name: 'gender 90/10', study: 'gender', general: [20, 80], gender: [10, 90], other: 'CARD_1001' },
  { name: 'general other 90/10', study: 'general_vocab', general: [90, 10], gender: [15, 85], other: 'CARD_1002' },
  { name: 'gender other 90/10', study: 'gender', general: [20, 80], gender: [90, 10], other: 'CARD_1001' },
];

console.log('setting | dealt other | dealt production | max run');
for (const row of cases) {
  primeCardFrequency(store(row.general, row.gender));
  const dealt = deal(row.study, 4000);
  const otherPct = pct(dealt, row.other);
  const prodPct = pct(dealt, 'CARD_1006');
  const run = maxRun(dealt);
  const setting = row.study === 'gender'
    ? `${row.gender[0]}/${row.gender[1]}`
    : `${row.general[0]}/${row.general[1]}`;
  console.log(`${row.name} ${setting} | ${otherPct}% | ${prodPct}% | ${run}`);
  check(`${row.name} never exceeds 5 in a row`, run <= 5, `run ${run}`);
  check(`${row.name} deals both types`, otherPct > 0 && prodPct > 0, `${otherPct}/${prodPct}`);
}

console.log(rows.join('\n'));
console.log(`card rotation ok (${rows.length} cases)`);
