import assert from 'node:assert/strict'

import { getMasterDataset } from '../data'
import type { VocabItem } from '../types/vocab'
import { generateCard1006 } from './cardGenerator'
import {
  getFrenchSpanishGenderHints,
  shouldShowTypoHint,
  targetToNativeFirstMiss,
  type TargetToNativeMiss,
} from './validationEngine'

function word(language: 'de' | 'fr' | 'es', id: string): VocabItem {
  const found = getMasterDataset(language).find(item => item.id === id)
  if (!found) throw new Error(`missing ${id}`)
  return found
}

function definiteCard(item: VocabItem, language: 'de' | 'fr' | 'es') {
  if (language === 'de') return generateCard1006(item, language, 'target_to_native')
  for (let i = 0; i < 80; i++) {
    const card = generateCard1006(item, language, 'target_to_native')
    if (card.determinerType === 'definite') return card
  }
  throw new Error(`no definite card for ${item.id}`)
}

function miss(item: VocabItem, language: 'de' | 'fr' | 'es', typed: string): TargetToNativeMiss {
  const card = definiteCard(item, language)
  return targetToNativeFirstMiss(
    typed,
    card.item,
    language,
    card.determinerType,
    card.possessivePerson,
    card.canonicalAnswer,
    card.acceptedAnswers,
  )
}

const amigo = word('es', 'es_amigo')
const amiga = word('es', 'es_amiga')
const freund = word('de', 'de_freund')
const freundin = word('de', 'de_freundin')
const ami = word('fr', 'fr_ami')
const amie = word('fr', 'fr_amie')

const amigoCard = definiteCard(amigo, 'es')
assert.equal(amigoCard.prompt, 'el amigo')
assert.equal(
  shouldShowTypoHint('the female friend', [amigoCard.canonicalAnswer, ...amigoCard.acceptedAnswers]),
  true,
  'spelling alone would fire; the counterpart check has to win',
)

const rows: { prompt: string; typed: string; result: TargetToNativeMiss }[] = [
  { prompt: 'el amigo', typed: 'the female friend', result: miss(amigo, 'es', 'the female friend') },
  { prompt: 'la amiga', typed: 'the male friend', result: miss(amiga, 'es', 'the male friend') },
  { prompt: 'Freund', typed: 'female friend', result: miss(freund, 'de', 'female friend') },
  { prompt: 'Freundin', typed: 'male friend', result: miss(freundin, 'de', 'male friend') },
  { prompt: "l'ami", typed: 'the female friend', result: miss(ami, 'fr', 'the female friend') },
  { prompt: "l'amie", typed: 'the male friend', result: miss(amie, 'fr', 'the male friend') },
  { prompt: 'el amigo', typed: 'the mail friend', result: miss(amigo, 'es', 'the mail friend') },
  { prompt: 'el amigo', typed: 'the friend', result: miss(amigo, 'es', 'the friend') },
  { prompt: 'el amigo', typed: 'the male friend', result: miss(amigo, 'es', 'the male friend') },
  { prompt: 'el amigo', typed: 'the femle friend', result: miss(amigo, 'es', 'the femle friend') },
  { prompt: 'el amigo', typed: 'the bicycle', result: miss(amigo, 'es', 'the bicycle') },
]

const expected: Record<string, TargetToNativeMiss> = {
  'el amigo|the female friend': 'wrong_gender',
  'la amiga|the male friend': 'wrong_gender',
  'Freund|female friend': 'wrong_gender',
  'Freundin|male friend': 'wrong_gender',
  "l'ami|the female friend": 'wrong_gender',
  "l'amie|the male friend": 'wrong_gender',
  'el amigo|the mail friend': 'spelling',
  'el amigo|the friend': 'correct',
  'el amigo|the male friend': 'correct',
  'el amigo|the femle friend': 'try_again',
  'el amigo|the bicycle': 'try_again',
}

for (const row of rows) {
  const key = `${row.prompt}|${row.typed}`
  assert.equal(row.result, expected[key], key)
  console.log(`${row.prompt} | ${row.typed} | ${row.result}`)
}

const elision = getFrenchSpanishGenderHints(
  "l'homard",
  'fr',
  'definite',
  null,
  'masculine',
  'homard',
)
assert.deepEqual(elision, [])
console.log("l'homard | l'homard | no (wrong gender)")

console.log('counterpart hint ok')
