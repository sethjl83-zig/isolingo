import assert from 'node:assert/strict';
import {
  defaultStartDeckSize,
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
  noDeck.kind === 'start' && noDeck.primaryLabel === 'Start' && noDeck.secondaryLabel === null,
  noDeck.primaryLabel,
);

const saved = startActions(true, 12);
check(
  'saved deck',
  saved.kind === 'continue'
    && saved.primaryLabel === 'Continue (12 words)'
    && saved.secondaryLabel === 'Start New',
  saved.kind === 'continue' ? `${saved.primaryLabel} / ${saved.secondaryLabel}` : saved.primaryLabel,
);

const one = startActions(true, 1);
check(
  'one saved word',
  one.kind === 'continue' && one.primaryLabel === 'Continue (1 word)',
  one.kind === 'continue' ? one.primaryLabel : '',
);

const emptied = startActions(true, 0);
check(
  'emptied deck is Start only',
  emptied.kind === 'start' && emptied.primaryLabel === 'Start' && emptied.secondaryLabel === null,
  emptied.primaryLabel,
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
