import assert from 'node:assert/strict';
import {
  defaultStartDeckSize,
  hybridStartDeckSize,
  savedDeckCountLine,
  startDeckSizeForList,
  startActions,
  startDeckPills,
  studyingAllLine,
  wordCountLabel,
} from './startScreenState.ts';

const rows: string[] = [];
function check(name: string, ok: boolean, detail: string) {
  rows.push(`${ok ? 'pass' : 'FAIL'} | ${name} | ${detail}`);
  assert.equal(ok, true, `${name}: ${detail}`);
}

const noDeck = startActions(false, 12);
check(
  'no saved deck',
  noDeck.kind === 'start' && noDeck.primaryLabel === 'Start' && noDeck.continueLabel === null,
  noDeck.primaryLabel,
);

const saved = startActions(true, 12);
check(
  'saved deck',
  saved.kind === 'continue'
    && saved.continueLabel === 'Continue'
    && saved.newDeckLabel === 'Start new deck'
    && saved.replaceLine === 'Replaces your saved deck',
  saved.kind === 'continue' ? `${saved.continueLabel} / ${saved.newDeckLabel}` : saved.primaryLabel,
);

const one = startActions(true, 1);
check(
  'one saved word still offers Continue',
  one.kind === 'continue' && one.continueLabel === 'Continue' && one.newDeckLabel === 'Start new deck',
  one.kind === 'continue' ? one.continueLabel : '',
);

const emptied = startActions(true, 0);
check(
  'emptied deck is Start only',
  emptied.kind === 'start' && emptied.primaryLabel === 'Start' && emptied.continueLabel === null,
  emptied.primaryLabel,
);

check(
  'saved deck count line never says saved',
  savedDeckCountLine('Animals', 15, false) === 'Animals · 15 words in deck'
    && savedDeckCountLine('Animals', 1, false) === 'Animals · 1 word in deck'
    && !savedDeckCountLine('Animals', 15, false).includes('saved'),
  savedDeckCountLine('Animals', 15, false),
);

check(
  'a chosen list keeps its own size',
  hybridStartDeckSize(true, 15, 25, 40) === 15,
  String(hybridStartDeckSize(true, 15, 25, 40)),
);
check(
  'an unchosen list inherits the current size, reduced to fit',
  hybridStartDeckSize(false, 25, 25, 15) === 15
    && hybridStartDeckSize(false, 25, 20, 40) === 20
    && hybridStartDeckSize(false, 25, null, 40) === 25,
  String(hybridStartDeckSize(false, 25, 25, 15)),
);
check(
  'switching from 25 to a list with its own 10 shows 10',
  startDeckSizeForList(true, 10, 25, 40) === 10,
  String(startDeckSizeForList(true, 10, 25, 40)),
);
check(
  'a never-set list still inherits and reduces',
  startDeckSizeForList(false, 25, 25, 15) === 15
    && startDeckSizeForList(false, 0, 20, 40) === 20
    && startDeckSizeForList(false, 0, null, 40) === 25,
  String(startDeckSizeForList(false, 25, 25, 15)),
);
check('singular label', wordCountLabel(1) === '1 word' && wordCountLabel(8) === '8 words', wordCountLabel(1));

const eight = startDeckPills(8);
check(
  '8-word list',
  eight.length === 0 && studyingAllLine(8) === 'Studying all 8 words.' && defaultStartDeckSize(8) === null,
  studyingAllLine(8) ?? 'pills',
);

const ten = startDeckPills(10);
check(
  '10-word list',
  ten.length === 0 && studyingAllLine(10) === 'Studying all 10 words.',
  studyingAllLine(10) ?? 'pills',
);

const eleven = startDeckPills(11);
check(
  '11-word list',
  eleven.join(',') === '10' && studyingAllLine(11) === null && defaultStartDeckSize(11) === 10,
  eleven.join(',') || 'none',
);

const fifteen = startDeckPills(15);
check(
  '15-word list',
  fifteen.join(',') === '10,15' && defaultStartDeckSize(15) === 15,
  fifteen.join(','),
);

const twentyFive = startDeckPills(25);
const forty = startDeckPills(40);
check(
  '25 words',
  twentyFive.join(',') === '10,15,20,25' && defaultStartDeckSize(25) === 25,
  twentyFive.join(','),
);
check(
  'more than 25',
  forty.join(',') === '10,15,20,25' && defaultStartDeckSize(40) === 25,
  forty.join(','),
);

console.log('case | result | detail');
for (const row of rows) console.log(row);
console.log(`start screen state ok (${rows.length} cases)`);
