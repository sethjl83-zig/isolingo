import '../utils/asyncStorageTestSetup.ts';
import assert from 'node:assert/strict';
import { consecutiveCapFor, selectCardType } from './cardRotationEngine.ts';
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

function deal(studyType: StudyType, count: number): CardType[] {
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

function maxRun(dealt: CardType[], type: CardType): number {
  let best = 0;
  let run = 0;
  for (const card of dealt) {
    run = card === type ? run + 1 : 0;
    if (run > best) best = run;
  }
  return best;
}

function neverDealt(studyType: StudyType, recent: CardType[], forbidden: CardType, tries = 40): boolean {
  for (let i = 0; i < tries; i += 1) {
    if (selectCardType(studyType, 'mixed', recent, 'de', true) === forbidden) return false;
  }
  return true;
}

function sometimesDealt(studyType: StudyType, recent: CardType[], wanted: CardType, tries = 40): boolean {
  for (let i = 0; i < tries; i += 1) {
    if (selectCardType(studyType, 'mixed', recent, 'de', true) === wanted) return true;
  }
  return false;
}

primeCardFrequency(store([20, 80], [15, 85]));
check(
  'the larger share has no cap',
  consecutiveCapFor('CARD_1006', { CARD_1001: 0, CARD_1002: 20, CARD_1006: 80 }, ['CARD_1006', 'CARD_1002']) === null,
  'production uncapped',
);
check(
  'the smaller share keeps the original cap of 2',
  consecutiveCapFor('CARD_1002', { CARD_1001: 0, CARD_1002: 20, CARD_1006: 80 }, ['CARD_1006', 'CARD_1002']) === 2,
  'relationships capped at 2',
);

const fiveProduction: CardType[] = ['CARD_1006', 'CARD_1006', 'CARD_1006', 'CARD_1006', 'CARD_1006'];
check(
  'the larger share can follow five of itself',
  sometimesDealt('general_vocab', fiveProduction, 'CARD_1006'),
  'no cap on 80%',
);

const twoRelationships: CardType[] = ['CARD_1002', 'CARD_1002'];
check(
  'the smaller share cannot appear 3 times in a row',
  neverDealt('general_vocab', twoRelationships, 'CARD_1002'),
  'third relationships blocked',
);
check(
  'one smaller-share card can still be followed by the same type',
  sometimesDealt('general_vocab', ['CARD_1002'], 'CARD_1002'),
  'second allowed',
);

const noProduction: CardType[] = ['CARD_1002', 'CARD_1002', 'CARD_1002'];
check(
  'production is forced when it is strictly larger and missing from the last 3',
  selectCardType('general_vocab', 'mixed', noProduction, 'de', true) === 'CARD_1006'
    && selectCardType('gender', 'mixed', ['CARD_1001', 'CARD_1001', 'CARD_1001'], 'de', true) === 'CARD_1006',
  'rule B',
);

primeCardFrequency(store([80, 20], [15, 85]));
check(
  'rule B does not force production when it is not the largest share',
  consecutiveCapFor('CARD_1006', { CARD_1001: 0, CARD_1002: 80, CARD_1006: 20 }, ['CARD_1006', 'CARD_1002']) === 2
    && consecutiveCapFor('CARD_1002', { CARD_1001: 0, CARD_1002: 80, CARD_1006: 20 }, ['CARD_1006', 'CARD_1002']) === null
    && sometimesDealt('general_vocab', ['CARD_1002', 'CARD_1002', 'CARD_1002'], 'CARD_1002'),
  'production is now the smaller share',
);

primeCardFrequency(store([50, 50], [50, 50]));
check(
  'equal shares keep the cap of 5 on both',
  consecutiveCapFor('CARD_1006', { CARD_1001: 0, CARD_1002: 50, CARD_1006: 50 }, ['CARD_1006', 'CARD_1002']) === 5
    && consecutiveCapFor('CARD_1002', { CARD_1001: 0, CARD_1002: 50, CARD_1006: 50 }, ['CARD_1006', 'CARD_1002']) === 5,
  'cap 5',
);
const fiveEqual: CardType[] = ['CARD_1006', 'CARD_1006', 'CARD_1006', 'CARD_1006', 'CARD_1006'];
check(
  'equal shares block a sixth card of the same type',
  neverDealt('general_vocab', fiveEqual, 'CARD_1006'),
  'sixth blocked',
);
check(
  'equal shares still allow a fifth card of the same type',
  sometimesDealt('general_vocab', ['CARD_1006', 'CARD_1006', 'CARD_1006', 'CARD_1006'], 'CARD_1006'),
  'fifth allowed',
);
check(
  'rule B does not fire at equal shares',
  sometimesDealt('general_vocab', ['CARD_1002', 'CARD_1002', 'CARD_1002'], 'CARD_1002')
    && sometimesDealt('gender', ['CARD_1001', 'CARD_1001', 'CARD_1001'], 'CARD_1001'),
  'equal shares are not forced to production',
);

primeCardFrequency(store([0, 100], [0, 100]));
check(
  'a type at 0% is never dealt',
  neverDealt('general_vocab', [], 'CARD_1002', 80) && neverDealt('gender', [], 'CARD_1001', 80),
  '0%',
);
check(
  'a type at 100% is never capped',
  consecutiveCapFor('CARD_1006', { CARD_1001: 0, CARD_1002: 0, CARD_1006: 100 }, ['CARD_1006', 'CARD_1002']) === null
    && sometimesDealt('general_vocab', fiveProduction, 'CARD_1006'),
  '100%',
);

check(
  'a pure direction deals production only',
  selectCardType('gender', 'native_to_target', [], 'de', true) === 'CARD_1006',
  'pure',
);

const cases: { name: string; study: StudyType; general: [number, number]; gender: [number, number]; other: CardType; otherShare: number; prodShare: number }[] = [
  { name: 'general default', study: 'general_vocab', general: [20, 80], gender: [15, 85], other: 'CARD_1002', otherShare: 20, prodShare: 80 },
  { name: 'gender default', study: 'gender', general: [20, 80], gender: [15, 85], other: 'CARD_1001', otherShare: 15, prodShare: 85 },
  { name: 'general 50/50', study: 'general_vocab', general: [50, 50], gender: [15, 85], other: 'CARD_1002', otherShare: 50, prodShare: 50 },
  { name: 'gender 50/50', study: 'gender', general: [20, 80], gender: [50, 50], other: 'CARD_1001', otherShare: 50, prodShare: 50 },
  { name: 'general 10/90', study: 'general_vocab', general: [10, 90], gender: [15, 85], other: 'CARD_1002', otherShare: 10, prodShare: 90 },
  { name: 'gender 10/90', study: 'gender', general: [20, 80], gender: [10, 90], other: 'CARD_1001', otherShare: 10, prodShare: 90 },
  { name: 'general 90/10', study: 'general_vocab', general: [90, 10], gender: [15, 85], other: 'CARD_1002', otherShare: 90, prodShare: 10 },
  { name: 'gender 90/10', study: 'gender', general: [20, 80], gender: [90, 10], other: 'CARD_1001', otherShare: 90, prodShare: 10 },
];

console.log('setting | dealt other | dealt production | miss other | miss prod');
for (const row of cases) {
  primeCardFrequency(store(row.general, row.gender));
  const dealt = deal(row.study, 20000);
  const otherPct = pct(dealt, row.other);
  const prodPct = pct(dealt, 'CARD_1006');
  const otherMiss = Math.round(Math.abs(otherPct - row.otherShare) * 10) / 10;
  const prodMiss = Math.round(Math.abs(prodPct - row.prodShare) * 10) / 10;
  console.log(`${row.name} ${row.otherShare}/${row.prodShare} | ${otherPct}% | ${prodPct}% | ${otherMiss} | ${prodMiss}`);
  check(`${row.name} deals both types`, otherPct > 0 && prodPct > 0, `${otherPct}/${prodPct}`);
  if (row.otherShare !== row.prodShare) {
    const smaller = row.otherShare < row.prodShare ? row.other : 'CARD_1006';
    check(`${row.name} smaller share never runs 3`, maxRun(dealt, smaller) <= 2, `run ${maxRun(dealt, smaller)}`);
  } else {
    check(`${row.name} equal shares never run 6`, maxRun(dealt, row.other) <= 5 && maxRun(dealt, 'CARD_1006') <= 5, 'cap 5');
  }
}

console.log('short sessions | mix | length | avg other | avg production');
for (const mix of [
  { name: 'general default', study: 'general_vocab' as StudyType, general: [20, 80] as [number, number], gender: [15, 85] as [number, number], other: 'CARD_1002' as CardType },
  { name: 'gender default', study: 'gender' as StudyType, general: [20, 80] as [number, number], gender: [15, 85] as [number, number], other: 'CARD_1001' as CardType },
]) {
  primeCardFrequency(store(mix.general, mix.gender));
  for (const length of [10, 15, 20, 25]) {
    let otherTotal = 0;
    let prodTotal = 0;
    const sessions = 2000;
    for (let s = 0; s < sessions; s += 1) {
      const dealt = deal(mix.study, length);
      otherTotal += dealt.filter(card => card === mix.other).length / length;
      prodTotal += dealt.filter(card => card === 'CARD_1006').length / length;
    }
    const otherAvg = Math.round((otherTotal / sessions) * 1000) / 10;
    const prodAvg = Math.round((prodTotal / sessions) * 1000) / 10;
    console.log(`${mix.name} | ${length} | ${otherAvg}% | ${prodAvg}%`);
  }
}

console.log(rows.join('\n'));
console.log(`card rotation ok (${rows.length} cases)`);
