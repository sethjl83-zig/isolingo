import assert from 'node:assert/strict';
import {
  startOverShouldClearAddedWords,
  startOverShowsAddedWordsRow,
} from './startOverDelete.ts';

const rows: string[] = [];
function check(name: string, ok: boolean, detail: string) {
  rows.push(`${ok ? 'pass' : 'FAIL'} | ${name} | ${detail}`);
  assert.equal(ok, true, `${name}: ${detail}`);
}

check(
  'a store with words shows the row',
  startOverShowsAddedWordsRow({ ok: true, wordCount: 1 }),
  'one word',
);
check(
  'an empty store hides the row',
  !startOverShowsAddedWordsRow({ ok: true, wordCount: 0 }),
  'empty',
);
check(
  'a failed read hides the row',
  !startOverShowsAddedWordsRow({ ok: false, wordCount: 3 }),
  'failed',
);
check(
  'unchecked keeps the store',
  !startOverShouldClearAddedWords(true, false),
  'unchecked',
);
check(
  'checked clears the store',
  startOverShouldClearAddedWords(true, true),
  'checked',
);
check(
  'a hidden row does not clear the store',
  !startOverShouldClearAddedWords(false, true),
  'hidden',
);

console.log('case | result | detail');
for (const row of rows) console.log(row);
console.log(`start over delete ok (${rows.length} cases)`);
