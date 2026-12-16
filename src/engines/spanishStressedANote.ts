import type { DeterminerType, PossessivePerson } from '../types/cards';
import { spanishFeminineTakesEl } from './articleHelper';
import { getFrenchSpanishGenderHints, normalizeInput, shouldShowTypoHint } from './validationEngine';

/** Hint-strip sentence. "see more" is the tappable part. */
export const SPANISH_STRESSED_A_NOTE = 'Special case: see more.';
export const SPANISH_STRESSED_A_LINK = 'see more';

const NBSP = '\u00A0'

/** Keeps a short ending on one line so the last word is not left alone. */
function glue(phrase: string): string {
  return phrase.replace(/ /g, NBSP)
}

const EXAMPLES = [
  'It is still feminine: el agua fría, ',
  glue('not el agua frío.'),
  ' The plural is regular: ',
  glue('las aguas.'),
  " Nouns that do not start with a stressed 'a' work as usual: ",
  glue('la abeja.'),
].join('')

function capitalLemma(lemma: string): string {
  const trimmed = lemma.trim().normalize('NFC');
  const chars = [...trimmed];
  const first = chars[0];
  if (!first) return trimmed;
  return first.toLocaleUpperCase('es') + chars.slice(1).join('');
}

/** Title for this card's noun, for example Why 'el águila'? */
export function spanishStressedATitle(lemma: string): string {
  return `Why 'el ${lemma.trim().normalize('NFC')}'?`;
}

/**
 * Popup body for this card's noun. The examples in the middle stay agua and abeja.
 * Paragraphs are separated by a blank line.
 */
export function spanishStressedABody(lemma: string): string {
  const noun = lemma.trim().normalize('NFC');
  const name = capitalLemma(noun);
  return [
    `${name} is a feminine noun. When a feminine noun starts with a stressed 'a' sound, Spanish uses 'el' (or 'un') in the singular so two 'a' sounds do not run together. Same reason we say 'an apple' ${glue("and not 'a apple'.")}`,
    EXAMPLES,
    `For the indefinite, both ${glue(`'un ${noun}'`)} and ${glue(`'una ${noun}'`)} ${glue('are accepted.')}`,
  ].join('\n\n');
}

export function showsSpanishStressedANote(input: {
  language: string;
  direction: string;
  determinerType: DeterminerType | null;
  lemma: string;
}): boolean {
  return (
    input.language === 'es' &&
    input.direction === 'native_to_target' &&
    (input.determinerType === 'definite' || input.determinerType === 'indefinite') &&
    spanishFeminineTakesEl(input.lemma)
  );
}

/**
 * Definite card, and the typed text is "la" plus this noun.
 * Accents, case, and spacing follow normalizeInput, the same pass the validator uses.
 */
export function showsSpanishStressedAFirstMiss(input: {
  language: string;
  direction: string;
  determinerType: DeterminerType | null;
  lemma: string;
  typed: string;
}): boolean {
  if (input.language !== 'es') return false;
  if (input.direction !== 'native_to_target') return false;
  if (input.determinerType !== 'definite') return false;
  if (!spanishFeminineTakesEl(input.lemma)) return false;
  const noun = input.lemma.trim().normalize('NFC');
  return normalizeInput(input.typed) === normalizeInput(`la ${noun}`);
}

export type ProductionFirstMiss = 'special' | 'spelling' | 'try_again';

/**
 * First wrong try on an English-to-target card that is not German tiles.
 * "la" plus one of these nouns shows the special-case note and skips the spelling hint.
 */
export function productionFirstMiss(input: {
  language: string;
  direction: string;
  determinerType: DeterminerType | null;
  lemma: string;
  typed: string;
  accepted: string[];
}): ProductionFirstMiss {
  if (showsSpanishStressedAFirstMiss(input)) return 'special';
  if (shouldShowTypoHint(input.typed, input.accepted)) return 'spelling';
  return 'try_again';
}

export type ProductionRevealStrip = 'special' | 'wrong_gender' | 'none';

/**
 * What the hint strip shows once the answer is on screen.
 * The special-case note wins over "(wrong gender)" for these nouns.
 */
export function productionRevealStrip(input: {
  revealed: boolean;
  language: 'de' | 'fr' | 'es';
  direction: 'native_to_target' | 'target_to_native';
  determinerType: DeterminerType | null;
  possessivePerson: PossessivePerson | null;
  lemma: string;
  gender: string | null;
  alternateNouns?: string[];
  typed: string;
}): ProductionRevealStrip {
  if (!input.revealed) return 'none';
  if (showsSpanishStressedANote(input)) return 'special';
  if (
    (input.language === 'fr' || input.language === 'es') &&
    input.direction === 'native_to_target' &&
    input.determinerType &&
    input.gender
  ) {
    const hints = getFrenchSpanishGenderHints(
      input.typed,
      input.language,
      input.determinerType,
      input.possessivePerson,
      input.gender,
      input.lemma,
      input.alternateNouns ?? [],
    );
    if (hints.includes('(wrong gender)')) return 'wrong_gender';
  }
  return 'none';
}
