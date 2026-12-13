import assert from 'node:assert/strict';

import { getMasterDataset } from '../data/index.ts';
import type { VocabItem } from '../types/vocab.ts';
import type { DeterminerType } from '../types/cards.ts';
import { getDisplayForm, getEnglishDeterminerPrompt } from './articleHelper.ts';
import { generateCard1006 } from './cardGenerator.ts';
import { validateAnswer } from './validationEngine.ts';
import {
  SPANISH_STRESSED_A_BODY,
  SPANISH_STRESSED_A_NOTE,
  productionRevealStrip,
  showsSpanishStressedANote,
} from './spanishStressedANote.ts';

function word(language: 'de' | 'fr' | 'es', id: string): VocabItem {
  const found = getMasterDataset(language).find(item => item.id === id);
  if (!found) throw new Error(`missing ${id}`);
  return found;
}

function cardOf(
  item: VocabItem,
  language: 'de' | 'fr' | 'es',
  determiner: DeterminerType | 'any',
) {
  if (language === 'de' || determiner === 'any') {
    return generateCard1006(item, language, 'native_to_target');
  }
  for (let i = 0; i < 80; i++) {
    const card = generateCard1006(item, language, 'native_to_target');
    if (card.determinerType === determiner) return card;
  }
  throw new Error(`no ${determiner} card for ${item.id}`);
}

const agua = word('es', 'es_agua');
const aguila = word('es', 'es_aguila');
const casa = word('es', 'es_casa');
const maison = word('fr', 'fr_maison');
const haus = word('de', 'de_haus');

for (let i = 0; i < 40; i++) {
  const card = generateCard1006(agua, 'es', 'native_to_target');
  assert.notEqual(card.determinerType, 'possessive');
}

const theWater = cardOf(agua, 'es', 'definite');
const aWater = cardOf(agua, 'es', 'indefinite');
const theEagle = cardOf(aguila, 'es', 'definite');
const theHouse = cardOf(casa, 'es', 'definite');
const frenchHouse = cardOf(maison, 'fr', 'definite');
const germanHouse = cardOf(haus, 'de', 'any');

assert.equal(theWater.prompt, 'the water');
assert.equal(theWater.canonicalAnswer, 'el agua');
assert.equal(aWater.prompt, 'a water');
assert.equal(aWater.canonicalAnswer, 'un agua');
assert.equal(theEagle.prompt, 'the eagle');
assert.equal(theEagle.canonicalAnswer, 'el águila');
assert.equal(theHouse.prompt, 'the house');
assert.equal(theHouse.canonicalAnswer, 'la casa');

const possessivePrompt = getEnglishDeterminerPrompt('water', 'possessive', 'first', 'es');
const possessiveAnswer = getDisplayForm('es', 'feminine', 'agua', 'possessive', 'first');
assert.equal(possessivePrompt, 'my water');
assert.equal(possessiveAnswer, 'mi agua');
assert.equal(
  showsSpanishStressedANote({
    language: 'es',
    direction: 'native_to_target',
    determinerType: 'possessive',
    lemma: 'agua',
  }),
  false,
);

assert.equal(SPANISH_STRESSED_A_BODY.includes('águila'), false);
assert.equal(SPANISH_STRESSED_A_BODY.includes('aula'), false);
assert.equal(SPANISH_STRESSED_A_BODY.includes('hambre'), false);
assert.equal(SPANISH_STRESSED_A_NOTE, 'Special case: see more.');

type Row = {
  prompt: string;
  typed: string;
  correct: boolean;
  strip: string;
};

function row(
  card: ReturnType<typeof cardOf>,
  language: 'de' | 'fr' | 'es',
  typed: string,
  revealed = true,
): Row {
  const result = validateAnswer(
    typed,
    card.canonicalAnswer,
    card.acceptedAnswers,
    card.direction,
  );
  const strip = productionRevealStrip({
    revealed,
    language,
    direction: card.direction,
    determinerType: card.determinerType,
    possessivePerson: card.possessivePerson,
    lemma: card.item.lemma,
    gender: card.item.gender,
    alternateNouns: card.item.alternateTargetAnswers ?? [],
    typed,
  });
  return {
    prompt: card.prompt,
    typed,
    correct: result.correct,
    strip: strip === 'special' ? SPANISH_STRESSED_A_NOTE : strip === 'wrong_gender' ? '(wrong gender)' : 'none',
  };
}

const possessiveResult = validateAnswer(possessiveAnswer, possessiveAnswer, [], 'native_to_target');
const possessiveStrip = productionRevealStrip({
  revealed: true,
  language: 'es',
  direction: 'native_to_target',
  determinerType: 'possessive',
  possessivePerson: 'first',
  lemma: 'agua',
  gender: 'feminine',
  typed: possessiveAnswer,
});

const rows: Row[] = [
  row(theWater, 'es', 'el agua'),
  row(theWater, 'es', 'la agua'),
  row(aWater, 'es', 'un agua'),
  row(aWater, 'es', 'una agua'),
  row(theEagle, 'es', 'el águila'),
  row(theHouse, 'es', 'el casa'),
  {
    prompt: possessivePrompt,
    typed: possessiveAnswer,
    correct: possessiveResult.correct,
    strip: possessiveStrip === 'none' ? 'none' : possessiveStrip,
  },
  row(frenchHouse, 'fr', frenchHouse.canonicalAnswer),
  row(germanHouse, 'de', germanHouse.canonicalAnswer),
];

const hiddenUntilReveal = row(theWater, 'es', 'la agua', false);
assert.equal(hiddenUntilReveal.strip, 'none');

const expected = [
  ['the water', 'el agua', true, SPANISH_STRESSED_A_NOTE],
  ['the water', 'la agua', false, SPANISH_STRESSED_A_NOTE],
  ['a water', 'un agua', true, SPANISH_STRESSED_A_NOTE],
  ['a water', 'una agua', true, SPANISH_STRESSED_A_NOTE],
  ['the eagle', 'el águila', true, SPANISH_STRESSED_A_NOTE],
  ['the house', 'el casa', false, '(wrong gender)'],
  ['my water', 'mi agua', true, 'none'],
  [frenchHouse.prompt, frenchHouse.canonicalAnswer, true, 'none'],
  [germanHouse.prompt, germanHouse.canonicalAnswer, true, 'none'],
] as const;

rows.forEach((entry, index) => {
  const want = expected[index];
  assert.equal(entry.prompt, want[0], entry.prompt);
  assert.equal(entry.typed, want[1]);
  assert.equal(entry.correct, want[2], `${entry.prompt} | ${entry.typed}`);
  assert.equal(entry.strip, want[3], `${entry.prompt} | ${entry.typed} | ${entry.strip}`);
});

console.log('prompt | typed | correct | hint strip');
for (const entry of rows) {
  console.log(`${entry.prompt} | ${entry.typed} | ${entry.correct ? 'correct' : 'wrong'} | ${entry.strip}`);
}
console.log('spanish stressed-a note ok');
