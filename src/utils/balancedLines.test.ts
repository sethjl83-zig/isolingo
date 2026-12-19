import assert from 'node:assert/strict';
import { balancedLines, keepLastWordsTogether } from './balancedLines.ts';

const title = 'Remove this word from your deck?';
const kept = keepLastWordsTogether(title);
assert.equal(kept.endsWith('your\u00A0deck?'), true);
assert.equal(kept.includes('deck?'), true);

const two = balancedLines(title, 2);
assert.equal(two.join(' '), title);
assert.equal(two.length, 2);
assert.equal(two[1] === 'deck?', false);

const three = balancedLines('Your deck has only 3 words, so words will repeat often. Add words or start a new deck.', 3);
assert.equal(three.join(' ').replace(/\s+/g, ' ').includes('new deck.'), true);

console.log('balanced lines ok');
