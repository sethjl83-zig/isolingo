import type { VocabItem } from '../types/vocab';
import type { DeterminerType, PossessivePerson } from '../types/cards';
import {
  findGenderedCounterpart,
  mergeCounterpartEnglishAccepted,
} from './genderedCounterpartHelper';

export {
  buildDisambiguatedEnglishPrompt,
  collectCounterpartEnglishAnswers,
  collectTargetToNativeEnglishGlosses,
  findGenderedCounterpart,
  getPrimaryEnglish,
  isAmbiguousEnglishPair,
  mergeCounterpartEnglishAccepted,
  stripEnglishGenderPrefix,
} from './genderedCounterpartHelper';

// ── Normalization ─────────────────────────────────────────────────────────────

export function normalizeInput(raw: string): string {
  return raw
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[.,!?]+$/, '');
}

function stripToPrefix(s: string): string {
  return s.replace(/^to\s+/i, '');
}

/** Noun inside the shown French son/sa answer, "his eyebrow/her eyebrow". */
function frenchSonSaNoun(canonicalAnswer: string): string | null {
  const lower = canonicalAnswer.toLowerCase();
  const mid = '/her ';
  if (!lower.startsWith('his ')) return null;
  const rest = lower.slice(4);
  const splitAt = rest.indexOf(mid);
  if (splitAt <= 0) return null;
  const noun = rest.slice(0, splitAt);
  if (rest.slice(splitAt + mid.length) !== noun) return null;
  return noun;
}

/** Combined his/her forms. Both halves have to name this noun. */
function isFrenchSonSaCombined(userKey: string, noun: string): boolean {
  return (
    userKey === `his/her ${noun}` ||
    userKey === `her/his ${noun}` ||
    userKey === `his / her ${noun}` ||
    userKey === `her / his ${noun}` ||
    userKey === `his or her ${noun}` ||
    userKey === `her or his ${noun}` ||
    userKey === `his ${noun} or her ${noun}` ||
    userKey === `her ${noun} or his ${noun}` ||
    userKey === `his ${noun}/her ${noun}`
  );
}

/** Remove combining diacritic marks while keeping base letters. */
export function stripDiacritics(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '');
}

/** Classic Levenshtein edit distance. */
export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;

  const prev = new Array<number>(b.length + 1);
  const curr = new Array<number>(b.length + 1);

  for (let j = 0; j <= b.length; j++) prev[j] = j;

  for (let i = 1; i <= a.length; i++) {
    curr[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(
        prev[j] + 1,
        curr[j - 1] + 1,
        prev[j - 1] + cost,
      );
    }
    for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
  }

  return prev[b.length];
}

function isCapitalizationOnlyDifference(user: string, correct: string): boolean {
  if (user === correct) return false;
  return user.toLowerCase() === correct.toLowerCase();
}

function isDiacriticOnlyDifference(user: string, correct: string): boolean {
  if (user === correct) return false;
  return stripDiacritics(user) === stripDiacritics(correct);
}

function closestAcceptedForm(
  user: string,
  acceptedAnswers: string[],
): { distance: number; matched: string } {
  let bestDistance = Infinity;
  let bestMatched = acceptedAnswers[0] ?? '';

  for (const answer of acceptedAnswers) {
    const candidate = normalizeInput(answer);
    const distance = levenshteinDistance(user, candidate);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestMatched = candidate;
    }
  }

  return { distance: bestDistance, matched: bestMatched };
}

/**
 * Whether the first wrong typed answer deserves the softer typo hint
 * ("Almost! Check your spelling") instead of "Not quite — try again".
 * Does not apply to gender tile selection — use shouldShowTypoHintForGermanNoun.
 */
export function shouldShowTypoHint(
  userInput: string,
  acceptedAnswers: string[],
): boolean {
  const user = normalizeInput(userInput);
  if (!user || acceptedAnswers.length === 0) return false;

  const { distance, matched } = closestAcceptedForm(user, acceptedAnswers);
  if (distance < 1 || distance > 2) return false;
  if (isCapitalizationOnlyDifference(user, matched)) return false;
  if (isDiacriticOnlyDifference(user, matched)) return false;
  return true;
}

/** Typo hint for German native_to_target — only when gender is already correct. */
export function shouldShowTypoHintForGermanNoun(
  typedNoun: string,
  selectedGender: string | null,
  correctNoun: string,
  correctGender: string,
  alternateNouns: string[] = [],
): boolean {
  if (selectedGender !== correctGender) return false;
  return shouldShowTypoHint(typedNoun, [correctNoun, ...alternateNouns]);
}

// ── Main validation ───────────────────────────────────────────────────────────

export interface ValidationResult {
  correct: boolean;
  alsoCorrect: string[]; // other accepted answers not entered by user
}

/**
 * direction = 'target_to_native'  → English output:
 *   case-insensitive, "to" prefix on verbs optional
 *
 * direction = 'native_to_target'  → Target-language output:
 *   exact match required; diacritics and German noun capitalisation mandatory
 */
export function validateAnswer(
  userInput: string,
  canonicalAnswer: string,
  acceptedAnswers: string[],
  direction: 'native_to_target' | 'target_to_native',
): ValidationResult {
  const normalized = normalizeInput(userInput);
  const allAccepted = [canonicalAnswer, ...acceptedAnswers];

  if (direction === 'target_to_native') {
    const userKey = stripToPrefix(normalized).toLowerCase();
    const sonSaNoun = frenchSonSaNoun(canonicalAnswer);
    if (sonSaNoun && isFrenchSonSaCombined(userKey, sonSaNoun)) {
      return { correct: true, alsoCorrect: [] };
    }
    const matched = allAccepted.find(
      a => stripToPrefix(normalizeInput(a)).toLowerCase() === userKey,
    );
    if (matched) {
      const slashParts = canonicalAnswer.includes('/')
        ? canonicalAnswer.split('/').map(part => stripToPrefix(normalizeInput(part)).toLowerCase())
        : [];
      const typedSlashPart = slashParts.includes(userKey);
      const others = allAccepted
        .filter(a => stripToPrefix(normalizeInput(a)).toLowerCase() !== userKey)
        .filter(a => {
          if (!typedSlashPart) return true;
          return stripToPrefix(normalizeInput(a)).toLowerCase() !==
            stripToPrefix(normalizeInput(canonicalAnswer)).toLowerCase();
        })
        .map(a => normalizeInput(a));
      return { correct: true, alsoCorrect: others };
    }
    return { correct: false, alsoCorrect: [] };
  }

  // native_to_target: exact (after whitespace/punctuation normalisation only)
  const matched = allAccepted.find(a => normalizeInput(a) === normalized);
  if (matched) {
    const others = allAccepted
      .filter(a => normalizeInput(a) !== normalized)
      .map(a => normalizeInput(a));
    return { correct: true, alsoCorrect: others };
  }
  return { correct: false, alsoCorrect: [] };
}

/**
 * Resolves the full set of accepted English answers for a target-to-native
 * Card 1006, including glosses from a gendered counterpart when present.
 */
export function resolveTargetToNativeEnglishAnswers(
  item: VocabItem,
  bankById: Map<string, VocabItem>,
  canonicalAnswer: string,
  acceptedAnswers: string[],
  usedDeterminer: DeterminerType | null,
): { canonicalAnswer: string; acceptedAnswers: string[] } {
  const counterpart = findGenderedCounterpart(item, bankById);
  if (!counterpart) {
    return { canonicalAnswer, acceptedAnswers };
  }
  return {
    canonicalAnswer,
    acceptedAnswers: mergeCounterpartEnglishAccepted(
      canonicalAnswer,
      acceptedAnswers,
      counterpart,
      usedDeterminer,
    ),
  };
}

/**
 * Validates a Card 1006 German native_to_target submission.
 * Both the typed noun AND the selected gender tile must be correct.
 *
 * @param alternateNouns - Optional alternate accepted noun spellings/forms
 *   (from VocabItem.alternateTargetAnswers). When the user types one of these
 *   and the gender is correct, the answer is marked correct and the canonical
 *   noun is returned in `alsoCorrect` so the UI can show "Also accepted: X".
 */
export function validateGermanNoun(
  typedNoun: string,
  selectedGender: string | null,
  correctNoun: string,
  correctGender: string,
  alternateNouns: string[] = [],
): ValidationResult {
  const normalizedTyped = normalizeInput(typedNoun);
  const genderOk = selectedGender === correctGender;

  if (!genderOk) return { correct: false, alsoCorrect: [] };

  // Canonical match
  if (normalizeInput(correctNoun) === normalizedTyped) {
    return { correct: true, alsoCorrect: [] };
  }

  // Alternate match — surface the canonical as "Also accepted"
  if (alternateNouns.some(n => normalizeInput(n) === normalizedTyped)) {
    return { correct: true, alsoCorrect: [correctNoun] };
  }

  return { correct: false, alsoCorrect: [] };
}

/**
 * Builds user-facing hints for a wrong German native-to-target noun submission.
 * Returns an empty array when the typed noun spelling does not match the answer.
 */
export function getGermanNounErrorHints(
  typedNoun: string,
  selectedGender: string | null,
  correctNoun: string,
  correctGender: string,
  alternateNouns: string[] = [],
): string[] {
  const normalizedTyped = normalizeInput(typedNoun);
  const allForms = [correctNoun, ...alternateNouns].map(normalizeInput);
  const spellingOk = allForms.some(
    a => a.toLowerCase() === normalizedTyped.toLowerCase(),
  );
  if (!spellingOk) return [];

  const hints: string[] = [];
  if (selectedGender !== correctGender) {
    hints.push('(wrong gender)');
  }

  const exactOk = allForms.some(a => a === normalizedTyped);
  const capitalizationIssue =
    normalizedTyped.length > 0 &&
    normalizedTyped[0] !== normalizedTyped[0].toUpperCase();
  if (!exactOk && capitalizationIssue) {
    hints.push('(check capitalization)');
  }

  return hints;
}

const FRENCH_VOWEL_OR_H = /^[aeiouéèêëàâùûîïôœæh]/i;

function parseTypedArticleNoun(raw: string): { article: string; noun: string } | null {
  const text = normalizeInput(raw);
  if (!text) return null;
  const elided = text.match(/^l['’ʼ]\s*(.*)$/i);
  if (elided) {
    const noun = elided[1].trim();
    if (!noun) return null;
    return { article: "l'", noun };
  }
  const space = text.indexOf(' ');
  if (space <= 0) return null;
  const noun = text.slice(space + 1).trim();
  if (!noun) return null;
  return { article: text.slice(0, space).toLowerCase(), noun };
}

function matchingStoredNoun(typedNoun: string, forms: string[]): string | null {
  const key = normalizeInput(typedNoun).toLowerCase();
  if (!key) return null;
  const found = forms.find(form => normalizeInput(form).toLowerCase() === key);
  return found ? normalizeInput(found) : null;
}

function isSpanishVowel(char: string): boolean {
  return 'aeiouáéíóúü'.includes(char);
}

/** Strong vowels split; a weak vowel stays in the same syllable. */
function vowelGroupCount(group: string): number {
  if (group.length <= 1) return 1;
  let count = 1;
  for (let i = 1; i < group.length; i++) {
    const prevStrong = 'aeoáéíóú'.includes(group[i - 1]);
    const curStrong = 'aeoáéíóú'.includes(group[i]);
    if (prevStrong && curStrong) count += 1;
  }
  return count;
}

function spanishSyllableCount(word: string): number {
  let count = 0;
  let i = 0;
  while (i < word.length) {
    if (!isSpanishVowel(word[i])) {
      i += 1;
      continue;
    }
    let group = '';
    while (i < word.length && isSpanishVowel(word[i])) {
      group += word[i];
      i += 1;
    }
    count += vowelGroupCount(group);
  }
  return Math.max(count, 1);
}

/**
 * Singular feminine nouns with a stressed a- or ha- take el and un.
 * agua, alma, águila, and hambre qualify. amiga and actriz do not.
 */
function spanishFeminineTakesEl(noun: string): boolean {
  const folded = normalizeInput(noun).toLowerCase().normalize('NFC').replace(/^h/, '');
  if (!folded.startsWith('a') && !folded.startsWith('á')) return false;
  if (folded.startsWith('á')) return true;
  if (/[áéíóú]/.test(folded)) return false;
  const syllables = spanishSyllableCount(folded);
  if (syllables <= 1) return true;
  const stressOnPenultimate = /[aeiouns]$/.test(folded);
  return stressOnPenultimate && syllables === 2;
}

/**
 * Gender the typed article claims, for this card's article kind.
 * Null means the article is missing, the wrong kind, or does not show gender.
 */
function typedArticleGender(
  language: 'fr' | 'es',
  determinerType: DeterminerType,
  possessivePerson: PossessivePerson | null,
  article: string,
  storedNoun: string,
  nounGender: 'masculine' | 'feminine',
): 'masculine' | 'feminine' | null {
  const a = article.toLowerCase();
  if (language === 'fr') {
    if (a === "l'") return null;
    if (determinerType === 'definite') {
      if (a === 'le') return 'masculine';
      if (a === 'la') return 'feminine';
      return null;
    }
    if (determinerType === 'indefinite') {
      if (a === 'un') return 'masculine';
      if (a === 'une') return 'feminine';
      return null;
    }
    if (!possessivePerson || possessivePerson === 'formal_second') return null;
    const pair =
      possessivePerson === 'first'
        ? { masculine: 'mon', feminine: 'ma' }
        : possessivePerson === 'second'
          ? { masculine: 'ton', feminine: 'ta' }
          : { masculine: 'son', feminine: 'sa' };
    if (a === pair.feminine) return 'feminine';
    if (a === pair.masculine) {
      if (FRENCH_VOWEL_OR_H.test(storedNoun)) return null;
      return 'masculine';
    }
    return null;
  }

  if (determinerType === 'possessive') return null;
  if (determinerType === 'definite') {
    if (a === 'la') return 'feminine';
    if (a === 'el') {
      if (nounGender === 'feminine' && spanishFeminineTakesEl(storedNoun)) return null;
      return 'masculine';
    }
    return null;
  }
  if (determinerType === 'indefinite') {
    if (a === 'una') return 'feminine';
    if (a === 'un') {
      if (nounGender === 'feminine' && spanishFeminineTakesEl(storedNoun)) return null;
      return 'masculine';
    }
    return null;
  }
  return null;
}

/**
 * "(wrong gender)" for a French or Spanish article-plus-noun answer.
 * Empty when the noun is not this card's, or the article does not show the other gender.
 * Does not change whether the answer is accepted.
 */
export function getFrenchSpanishGenderHints(
  typed: string,
  language: 'fr' | 'es',
  determinerType: DeterminerType,
  possessivePerson: PossessivePerson | null,
  gender: string,
  lemma: string,
  alternateNouns: string[] = [],
): string[] {
  if (gender !== 'masculine' && gender !== 'feminine') return [];
  const parsed = parseTypedArticleNoun(typed);
  if (!parsed) return [];
  const stored = matchingStoredNoun(parsed.noun, [lemma, ...alternateNouns]);
  if (!stored) return [];
  const articleGender = typedArticleGender(
    language,
    determinerType,
    possessivePerson,
    parsed.article,
    stored,
    gender,
  );
  if (!articleGender || articleGender === gender) return [];
  return ['(wrong gender)'];
}
