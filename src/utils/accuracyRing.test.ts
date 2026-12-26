import assert from 'node:assert/strict';
import { accuracyRingArc } from './accuracyRing';

function near(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 0.001, `${actual} vs ${expected}`);
}

const empty = accuracyRingArc(0);
assert.equal(empty.hasData, true);
assert.equal(empty.label, '0%');
near(empty.rightDeg, -135);
near(empty.leftDeg, -135);
assert.equal(empty.showLeft, false);

const four = accuracyRingArc(4);
assert.equal(four.label, '4%');
near(four.rightDeg, -120.6);
assert.equal(four.showLeft, false);

const thirtyOne = accuracyRingArc(31);
assert.equal(thirtyOne.label, '31%');
near(thirtyOne.rightDeg, -23.4);
assert.equal(thirtyOne.showLeft, false);

const half = accuracyRingArc(50);
assert.equal(half.label, '50%');
near(half.rightDeg, 45);
near(half.leftDeg, -135);
assert.equal(half.showLeft, false);

const seventyNine = accuracyRingArc(79);
assert.equal(seventyNine.label, '79%');
near(seventyNine.rightDeg, 45);
near(seventyNine.leftDeg, -30.6);
assert.equal(seventyNine.showLeft, true);

const ninetyNine = accuracyRingArc(99);
assert.equal(ninetyNine.label, '99%');
near(ninetyNine.rightDeg, 45);
near(ninetyNine.leftDeg, 41.4);
assert.equal(ninetyNine.showLeft, true);

const full = accuracyRingArc(100);
assert.equal(full.label, '100%');
near(full.rightDeg, 45);
near(full.leftDeg, 45);
assert.equal(full.showLeft, true);

const none = accuracyRingArc(-1);
assert.equal(none.hasData, false);
assert.equal(none.label, '—');
assert.equal(none.clamped, 0);
near(none.rightDeg, -135);
assert.equal(none.showLeft, false);

const over = accuracyRingArc(140);
assert.equal(over.clamped, 100);
assert.equal(over.label, '100%');
near(over.rightDeg, 45);
near(over.leftDeg, 45);
assert.equal(over.showLeft, true);

const under = accuracyRingArc(-4);
assert.equal(under.hasData, false);
assert.equal(under.label, '—');
assert.equal(under.showLeft, false);

console.log('accuracy ring ok');
