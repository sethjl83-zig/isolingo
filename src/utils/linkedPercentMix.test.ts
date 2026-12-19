import assert from 'node:assert/strict';
import { stepLinkedMix } from './linkedPercentMix.ts';

const rows: string[] = [];
function check(name: string, ok: boolean, detail: string) {
  rows.push(`${ok ? 'pass' : 'FAIL'} | ${name} | ${detail}`);
  assert.equal(ok, true, `${name}: ${detail}`);
}

const up = stepLinkedMix([20, 80], 0, 1);
check('raising the first of two lowers the second', up[0] === 21 && up[1] === 79 && up[0] + up[1] === 100, up.join('/'));

const down = stepLinkedMix([20, 80], 1, -1);
check('lowering production raises the other type', down[0] === 21 && down[1] === 79, down.join('/'));

const floor = stepLinkedMix([0, 100], 0, -1);
check('a linked pair stays inside 0 to 100', floor[0] === 0 && floor[1] === 100, floor.join('/'));

const ceil = stepLinkedMix([100, 0], 0, 1);
check('the other side can sit at 0', ceil[0] === 100 && ceil[1] === 0, ceil.join('/'));

const independent = stepLinkedMix([20, 30, 50], 1, 1);
check(
  'three types step independently',
  independent[0] === 20 && independent[1] === 31 && independent[2] === 50,
  independent.join('/'),
);

const independentCap = stepLinkedMix([100, 0, 0], 0, 1);
check('an independent type stops at 100', independentCap[0] === 100, independentCap.join('/'));

console.log(rows.join('\n'));
console.log(`linked percent mix ok (${rows.length} cases)`);
