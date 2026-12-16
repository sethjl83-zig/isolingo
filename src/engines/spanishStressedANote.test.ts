import assert from 'node:assert/strict';

import { getMasterDataset } from '../data/index.ts';
import type { VocabItem } from '../types/vocab.ts';
import type { DeterminerType } from '../types/cards.ts';
import { getDisplayForm, getEnglishDeterminerPrompt } from './articleHelper.ts';
import { generateCard1006 } from './cardGenerator.ts';
import { validateAnswer } from './validationEngine.ts';
import {
  SPANISH_STRESSED_A_NOTE,
  productionFirstMiss,
  productionRevealStrip,
  showsSpanishStressedANote,
  spanishStressedABody,
  spanishStressedATitle,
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

assert.equal(SPANISH_STRESSED_A_NOTE, 'Special case: see more.');

const popupLemmas = ['agua', 'águila', 'ala', 'aula', 'hambre'] as const;
const plain = (text: string) => text.replaceAll('\u00A0', ' ');
const examples =
  "It is still feminine: el agua fría, not el agua frío. The plural is regular: las aguas. Nouns that do not start with a stressed 'a' work as usual: la abeja.";
for (const lemma of popupLemmas) {
  const title = spanishStressedATitle(lemma);
  const body = spanishStressedABody(lemma);
  const parts = body.split('\n\n');
  const name = lemma[0].toLocaleUpperCase('es') + lemma.slice(1);
  assert.equal(title, `Why 'el ${lemma}'?`);
  assert.equal(parts.length, 3, lemma);
  assert.equal(parts[0].startsWith(`${name} is a feminine noun.`), true, lemma);
  assert.equal(plain(parts[0]).includes("Same reason we say 'an apple' and not 'a apple'."), true, lemma);
  assert.equal(parts[0].includes("and\u00A0not\u00A0'a\u00A0apple'."), true, lemma);
  assert.equal(plain(parts[1]), examples, lemma);
  assert.equal(parts[1].includes('not\u00A0el\u00A0agua\u00A0frío.'), true, lemma);
  assert.equal(parts[1].includes('las\u00A0aguas.'), true, lemma);
  assert.equal(parts[1].includes('la\u00A0abeja.'), true, lemma);
  assert.equal(plain(parts[2]), `For the indefinite, both 'un ${lemma}' and 'una ${lemma}' are accepted.`, lemma);
  assert.equal(parts[2].includes(`'un\u00A0${lemma}'`), true, lemma);
  assert.equal(parts[2].includes(`'una\u00A0${lemma}'`), true, lemma);
  assert.equal(parts[2].includes('are\u00A0accepted.'), true, lemma);
  assert.equal(body.includes('\n\n'), true);
}

function wrapLines(paragraph: string, widthPx: number, charPx: number): string[] {
  const words = paragraph.split(' ');
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (line && next.length * charPx > widthPx) {
      lines.push(line);
      line = word;
    } else {
      line = next;
    }
  }
  if (line) lines.push(line);
  return lines;
}

const CHAR_PX = 7.4;
const BODY_PAD = 12;
for (const screen of [
  { name: 'iPhone 16', width: 393 },
  { name: 'iPhone SE', width: 375 },
]) {
  const sheet = Math.min(340, screen.width - 32);
  const inner = sheet - BODY_PAD * 2;
  const parts = spanishStressedABody('agua').split('\n\n');
  console.log(`${screen.name} sheet ${sheet} inner ${inner}`);
  parts.forEach((paragraph, index) => {
    const lines = wrapLines(paragraph, inner, CHAR_PX);
    lines.forEach((line, lineIndex) => {
      const shown = line.replaceAll('\u00A0', ' ');
      console.log(`  p${index + 1}.${lineIndex + 1} ${shown}`);
    });
    const last = lines[lines.length - 1].replaceAll('\u00A0', ' ');
    assert.equal(last.split(' ').length > 1 || lines.length === 1, true, `${screen.name} paragraph ${index + 1} orphan`);
  });
}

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

function firstMiss(
  card: ReturnType<typeof cardOf>,
  language: 'de' | 'fr' | 'es',
  typed: string,
) {
  return productionFirstMiss({
    language,
    direction: card.direction,
    determinerType: card.determinerType,
    lemma: card.item.lemma,
    typed,
    accepted: [card.canonicalAnswer, ...card.acceptedAnswers],
  });
}

const ala = word('es', 'es_ala');
const aula = word('es', 'es_aula');
const hambre = word('es', 'es_hambre');
const theWing = cardOf(ala, 'es', 'definite');
const theClassroom = cardOf(aula, 'es', 'definite');
const theHunger = cardOf(hambre, 'es', 'definite');

type FirstRow = {
  prompt: string;
  typed: string;
  correct: boolean;
  miss: string;
  strip: string;
};

const firstRows: FirstRow[] = [
  ['la agua', theWater],
  ['el aqua', theWater],
  ['la águila', theEagle],
  ['la aguila', theEagle],
  ['la ala', theWing],
  ['la aula', theClassroom],
  ['la hambre', theHunger],
  ['la casa', theHouse],
  ['el casa', theHouse],
  ['la agua', aWater],
].map(([typed, card]) => {
  const answer = card as ReturnType<typeof cardOf>;
  const text = typed as string;
  const result = validateAnswer(text, answer.canonicalAnswer, answer.acceptedAnswers, answer.direction);
  const miss = firstMiss(answer, 'es', text);
  const revealed = productionRevealStrip({
    revealed: true,
    language: 'es',
    direction: answer.direction,
    determinerType: answer.determinerType,
    possessivePerson: answer.possessivePerson,
    lemma: answer.item.lemma,
    gender: answer.item.gender,
    alternateNouns: answer.item.alternateTargetAnswers ?? [],
    typed: text,
  });
  const missLabel = result.correct
    ? 'none'
    : miss === 'special'
      ? SPANISH_STRESSED_A_NOTE
      : miss === 'spelling'
        ? 'check your spelling'
        : 'try again';
  return {
    prompt: answer.prompt,
    typed: text,
    correct: result.correct,
    miss: missLabel,
    strip: revealed === 'special' ? SPANISH_STRESSED_A_NOTE : revealed === 'wrong_gender' ? '(wrong gender)' : 'none',
  };
});

const firstExpected = [
  ['the water', 'la agua', false, SPANISH_STRESSED_A_NOTE],
  ['the water', 'el aqua', false, 'check your spelling'],
  ['the eagle', 'la águila', false, SPANISH_STRESSED_A_NOTE],
  ['the eagle', 'la aguila', false, 'try again'],
  ['the wing', 'la ala', false, SPANISH_STRESSED_A_NOTE],
  ['the classroom', 'la aula', false, SPANISH_STRESSED_A_NOTE],
  ['the hunger', 'la hambre', false, SPANISH_STRESSED_A_NOTE],
  ['the house', 'la casa', true, 'none'],
  ['the house', 'el casa', false, 'check your spelling'],
  ['a water', 'la agua', false, 'check your spelling'],
] as const;

firstRows.forEach((entry, index) => {
  const want = firstExpected[index];
  assert.equal(entry.prompt, want[0], entry.prompt);
  assert.equal(entry.typed, want[1]);
  assert.equal(entry.correct, want[2], `${entry.prompt} | ${entry.typed}`);
  assert.equal(entry.miss, want[3], `${entry.prompt} | ${entry.typed} | ${entry.miss}`);
});

const houseReveal = firstRows.find(entry => entry.typed === 'el casa');
assert.equal(houseReveal?.strip, '(wrong gender)');
assert.equal(houseReveal?.miss, 'check your spelling');
const aqua = firstRows.find(entry => entry.typed === 'el aqua');
assert.equal(aqua?.miss, 'check your spelling');
assert.equal(aqua?.strip, SPANISH_STRESSED_A_NOTE);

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

console.log('prompt | typed | correct | first try | after reveal');
for (const entry of firstRows) {
  console.log(`${entry.prompt} | ${entry.typed} | ${entry.correct ? 'correct' : 'wrong'} | ${entry.miss} | ${entry.strip}`);
}
console.log('--- revealed ---');
console.log('prompt | typed | correct | hint strip');
for (const entry of rows) {
  console.log(`${entry.prompt} | ${entry.typed} | ${entry.correct ? 'correct' : 'wrong'} | ${entry.strip}`);
}
console.log('spanish stressed-a note ok');
