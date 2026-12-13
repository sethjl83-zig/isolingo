import type { DeterminerType, PossessivePerson } from '../types/cards';
import { spanishFeminineTakesEl } from './articleHelper';
import { getFrenchSpanishGenderHints } from './validationEngine';

/** Hint-strip sentence. "see more" is the tappable part. */
export const SPANISH_STRESSED_A_NOTE = 'Special case: see more.';
export const SPANISH_STRESSED_A_LINK = 'see more';

export const SPANISH_STRESSED_A_TITLE = "Why 'el agua'?";

/**
 * The same words for every noun in SPANISH_FEMININE_EL_LEMMAS.
 * agua and abeja are the examples in the explanation, not the set.
 */
export const SPANISH_STRESSED_A_BODY =
  "Agua is a feminine noun. When a feminine noun starts with a stressed 'a' sound, Spanish uses 'el' (or 'un') in the singular so two 'a' sounds do not run together. It is still feminine: el agua fría, not el agua frío. The plural is regular: las aguas. Nouns that do not start with a stressed 'a' work as usual: la abeja.\n\nFor 'a water', both 'un agua' and 'una agua' are accepted.";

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

export type ProductionRevealStrip = 'special' | 'wrong_gender' | 'none';

/**
 * What the hint strip shows once the answer is on screen.
 * The special-case note wins over "(wrong gender)" for these nouns.
 * Before the answer is revealed, the strip does not show the note.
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
