import type { Language, Gender } from '../types/vocab';
import type { DeterminerType, PossessivePerson } from '../types/cards';

// ── Article lookup tables ─────────────────────────────────────────────────────

const FRENCH_DEFINITE: Record<Gender, string> = {
  masculine: 'le',
  feminine: 'la',
  neuter: 'le', // fallback
};

const FRENCH_INDEFINITE: Record<Gender, string> = {
  masculine: 'un',
  feminine: 'une',
  neuter: 'un',
};

const FRENCH_POSSESSIVE: Record<PossessivePerson, Record<Gender, string>> = {
  first: { masculine: 'mon', feminine: 'ma', neuter: 'mon' },
  second: { masculine: 'ton', feminine: 'ta', neuter: 'ton' },
  formal_second: { masculine: 'votre', feminine: 'votre', neuter: 'votre' },
  third: { masculine: 'son', feminine: 'sa', neuter: 'son' },
};

const SPANISH_DEFINITE: Record<Gender, string> = {
  masculine: 'el',
  feminine: 'la',
  neuter: 'el',
};

const SPANISH_INDEFINITE: Record<Gender, string> = {
  masculine: 'un',
  feminine: 'una',
  neuter: 'un',
};

const SPANISH_POSSESSIVE: Record<PossessivePerson, string> = {
  first: 'mi',
  second: 'tu',
  formal_second: 'su', // unused — formal second is French-only
  third: 'su',
};

/**
 * Feminine singular nouns whose first syllable is a stressed "a"
 * (written a-, á-, ha-, or há-). They take "el" and "un" in the singular.
 * The noun stays feminine. This is a fixed list, not a spelling rule.
 * alma, hacha, hada, área, arma, and arte are not in the Spanish vocab.
 */
export const SPANISH_FEMININE_EL_LEMMAS: ReadonlySet<string> = new Set([
  'agua',
  'águila',
  'ala',
  'aula',
  'hambre',
]);

export function spanishFeminineTakesEl(lemma: string): boolean {
  const key = lemma.trim().normalize('NFC').toLowerCase();
  return SPANISH_FEMININE_EL_LEMMAS.has(key);
}

/**
 * Lemmas that block French elision and liaison. Aspirated h is in this list.
 * Mute h is not: heure, homme, horloge, and hôtel still elide.
 * Not a spelling rule. A new French noun with an aspirated h, or any other
 * lemma that does not elide (onze, yaourt, and the like), is added here.
 * The vocabulary files do not store this.
 * Adjectives haut and honteux are listed so the classification stays in one
 * place. Study cards do not put an article on an adjective.
 */
export const FRENCH_NO_ELISION_LEMMAS: ReadonlySet<string> = new Set([
  'haine',
  'hanche',
  'haut',
  'haut-parleur',
  'hibou',
  'homard',
  'honte',
  'honteux',
]);

/**
 * French definite elision, and the ma/ta/sa → mon/ton/son switch, share this test.
 * True for a vowel (including é, è, ê, ë, à, â, ù, û, î, ï, ô, œ, æ) or a mute h.
 * False for a consonant, and for every lemma in FRENCH_NO_ELISION_LEMMAS.
 */
export function frenchElides(lemma: string): boolean {
  const key = lemma.trim().normalize('NFC').toLowerCase();
  if (FRENCH_NO_ELISION_LEMMAS.has(key)) return false;
  return /^[aeiouéèêëàâùûîïôœæh]/i.test(key);
}

const POSSESSIVE_PERSONS_FR: PossessivePerson[] = ['first', 'second', 'formal_second', 'third'];
const POSSESSIVE_PERSONS_ES: PossessivePerson[] = ['first', 'second', 'third'];

/** Randomly pick a possessive person with equal weight (FR: four options; ES: three). */
export function pickRandomPossessivePerson(language: Language): PossessivePerson {
  const persons = language === 'fr' ? POSSESSIVE_PERSONS_FR : POSSESSIVE_PERSONS_ES;
  return persons[Math.floor(Math.random() * persons.length)];
}

// ── Core helpers ──────────────────────────────────────────────────────────────

/** Returns the raw article string (no trailing space). */
export function getArticle(
  language: Language,
  gender: Gender,
  determinerType: DeterminerType,
  possessivePerson: PossessivePerson = 'first',
  lemma?: string,
): string {
  if (language === 'fr') {
    if (determinerType === 'definite') return FRENCH_DEFINITE[gender];
    if (determinerType === 'indefinite') return FRENCH_INDEFINITE[gender];
    const article = FRENCH_POSSESSIVE[possessivePerson][gender];
    // Feminine singular ma/ta/sa become mon/ton/son before a vowel or mute h.
    // Aspirated h keeps ma/ta/sa. votre does not change.
    if (
      gender === 'feminine' &&
      lemma &&
      frenchElides(lemma) &&
      (article === 'ma' || article === 'ta' || article === 'sa')
    ) {
      return FRENCH_POSSESSIVE[possessivePerson].masculine;
    }
    return article;
  }
  if (language === 'es') {
    let article: string;
    if (determinerType === 'definite') article = SPANISH_DEFINITE[gender];
    else if (determinerType === 'indefinite') article = SPANISH_INDEFINITE[gender];
    else article = SPANISH_POSSESSIVE[possessivePerson];
    if (lemma && spanishFeminineTakesEl(lemma)) {
      if (determinerType === 'definite' && article === 'la') return 'el';
      if (determinerType === 'indefinite' && article === 'una') return 'un';
    }
    return article;
  }
  return ''; // German: no article in display forms for study cards
}

/**
 * Card 1001 display form: the bare lemma only, in every language.
 * German is capitalized. French and Spanish keep the stored lemma.
 */
export function getBareLemmaDisplayForm(language: Language, lemma: string): string {
  const trimmed = lemma.trim();
  if (!trimmed) return trimmed;
  if (language === 'de') {
    return trimmed.charAt(0).toLocaleUpperCase('de-DE') + trimmed.slice(1);
  }
  return trimmed;
}

/** Returns the full display form: article + noun, handling French elision. */
export function getDisplayForm(
  language: Language,
  gender: Gender,
  lemma: string,
  determinerType: DeterminerType = 'definite',
  possessivePerson: PossessivePerson = 'first',
): string {
  if (language === 'de') return lemma;

  const article = getArticle(language, gender, determinerType, possessivePerson, lemma);

  // French elision: le/la → l' before a vowel or mute h. Same test as mon/ton/son.
  if (language === 'fr' && determinerType === 'definite' && frenchElides(lemma)) {
    return `l'${lemma}`;
  }

  return `${article} ${lemma}`;
}

/**
 * Splits a FR/ES display form into its article and noun parts for two-color
 * rendering (article in default color, noun in gender color).
 * Returns empty article for German.
 * For French elision ("l'hôtel") the separator is '' rather than ' '.
 */
export function splitDisplayForm(
  language: Language,
  gender: Gender,
  lemma: string,
  determinerType: DeterminerType = 'definite',
  possessivePerson: PossessivePerson = 'first',
): { article: string; separator: string; noun: string } {
  if (language === 'de') return { article: '', separator: '', noun: lemma };

  // French elision: le/la → l' before a vowel or mute h. Same test as mon/ton/son.
  if (language === 'fr' && determinerType === 'definite' && frenchElides(lemma)) {
    return { article: "l'", separator: '', noun: lemma };
  }

  const article = getArticle(language, gender, determinerType, possessivePerson, lemma);
  return { article, separator: ' ', noun: lemma };
}

export interface TargetToNativeDeterminerAnswer {
  /** Shown as the correct answer. */
  display: string;
  /** Extra typed forms. Does not repeat display. */
  alternates: string[];
}

/**
 * English answers for a target-to-native noun whose prompt shows a determiner.
 * Indefinite prompts also accept "one". French son/sa accepts his and her, and
 * the shown answer joins them with a slash. French votre is "your", with no
 * "(formal)". Definite articles and other possessives are unchanged.
 */
export function expandTargetToNativeDeterminerAnswer(
  englishNoun: string,
  determinerType: DeterminerType,
  possessivePerson: PossessivePerson = 'first',
  language?: Language,
): TargetToNativeDeterminerAnswer {
  switch (determinerType) {
    case 'definite':
      return { display: `the ${englishNoun}`, alternates: [] };
    case 'indefinite': {
      const startsWithVowel = /^[aeiou]/i.test(englishNoun);
      const display = `${startsWithVowel ? 'an' : 'a'} ${englishNoun}`;
      return { display, alternates: [`one ${englishNoun}`] };
    }
    case 'possessive':
      switch (possessivePerson) {
        case 'first':
          return { display: `my ${englishNoun}`, alternates: [] };
        case 'second':
        case 'formal_second':
          return { display: `your ${englishNoun}`, alternates: [] };
        case 'third':
          if (language === 'fr') {
            const his = `his ${englishNoun}`;
            const her = `her ${englishNoun}`;
            return { display: `${his}/${her}`, alternates: [his, her] };
          }
          return { display: `his/her ${englishNoun}`, alternates: [] };
      }
  }
}

/** Returns an English determiner+noun prompt: "the dog", "a cat", "your friend". */
export function getEnglishDeterminerPrompt(
  englishNoun: string,
  determinerType: DeterminerType,
  possessivePerson: PossessivePerson = 'first',
  language?: Language,
): string {
  switch (determinerType) {
    case 'definite':
      return `the ${englishNoun}`;
    case 'indefinite': {
      const startsWithVowel = /^[aeiou]/i.test(englishNoun);
      return `${startsWithVowel ? 'an' : 'a'} ${englishNoun}`;
    }
    case 'possessive':
      switch (possessivePerson) {
        case 'first':
          return `my ${englishNoun}`;
        case 'second':
          return `your ${englishNoun}`;
        case 'formal_second':
          return `your ${englishNoun}`;
        case 'third':
          // French son/sa: "his" or "her" at random, not tied to the noun's gender.
          // Spanish does not deal possessives; its prompt text stays "his/her".
          if (language === 'fr') {
            const word = Math.random() < 0.5 ? 'his' : 'her';
            return `${word} ${englishNoun}`;
          }
          return `his/her ${englishNoun}`;
      }
  }
}
