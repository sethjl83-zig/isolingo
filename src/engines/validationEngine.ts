import type { VocabItem } from '../types/vocab';
import type { DeterminerType, PossessivePerson } from '../types/cards';
import { expandTargetToNativeDeterminerAnswer, frenchElides, spanishFeminineTakesEl } from './articleHelper';
import {
  collectTargetToNativeEnglishGlosses,
  mergeCounterpartEnglishAccepted,
  resolveGenderedCounterpart,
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
    .normalize('NFC')
    .replace(/[’‘ʼ`´]/g, "'")
    .replace(/[‐‑‒–—]/g, '-')
    .replace(/[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g, ' ')
    .trim()
    .replace(/\s+/g, ' ')
    .replace(/[.,!?]+$/, '');
}

/** "una agua" matches the stored "un agua" for a noun that takes el. */
function unaMatchesUnForSpanishElNoun(typed: string, accepted: string): boolean {
  if (!accepted.startsWith('un ') || !typed.startsWith('una ')) return false;
  const noun = accepted.slice(3);
  if (typed.slice(4) !== noun) return false;
  return spanishFeminineTakesEl(noun);
}

function answersMatch(typed: string, accepted: string): boolean {
  return typed === accepted || unaMatchesUnForSpanishElNoun(typed, accepted);
}

function stripToPrefix(s: string): string {
  return s.replace(/^to\s+/i, '');
}

/** Noun inside the shown French son/sa answer, "his eyebrow/her eyebrow". */
function frenchSonSaNoun(canonicalAnswer: string): string | null {
  const lower = normalizeInput(canonicalAnswer).toLowerCase();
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
 * Hint order for a Production answer, after it has already been marked wrong:
 * 1. Target-to-English only: an exact normalized match to the counterpart's own
 *    accepted English (its gloss, or its own "male"/"female" form, with this
 *    card's determiner) is "(wrong gender)". This runs before any spelling check.
 *    A near miss of that English is not "(wrong gender)".
 * 2. First miss: spelling hint when the typed text is 1 or 2 edits from this
 *    card's own accepted answers, and the difference is not only capitals or
 *    diacritics. German tiles do this only when the gender tile is already right.
 *    Spanish definite "la" plus agua, águila, ala, aula, or hambre skips that
 *    spelling hint and shows the special-case note. productionFirstMiss decides.
 * 3. Otherwise the first miss is "Not quite — try again".
 * 4. On the revealed answer, German tiles add "(wrong gender)" and
 *    "(check capitalization)" only when the noun itself matches. French and
 *    Spanish English-to-target add "(wrong gender)" only when the noun matches
 *    and the article shows the other gender. A wrong elision, such as "l'homard",
 *    does not. There is no separate elision hint.
 */
function englishAnswerKey(raw: string): string {
  return stripToPrefix(normalizeInput(raw)).toLowerCase();
}

/**
 * English forms the gendered counterpart would accept on a target-to-English
 * card that uses the same determiner. Not used to mark an answer correct.
 */
export function counterpartAcceptedEnglish(
  item: VocabItem,
  language: 'de' | 'fr' | 'es',
  determinerType: DeterminerType | null,
  possessivePerson: PossessivePerson | null,
  bankById: Map<string, VocabItem> = new Map(),
): string[] {
  const counterpart = resolveGenderedCounterpart(item, bankById);
  if (!counterpart) return [];
  const glosses = collectTargetToNativeEnglishGlosses(counterpart, item);
  if (!determinerType) return glosses;
  const forms: string[] = [];
  for (const gloss of glosses) {
    const expanded = expandTargetToNativeDeterminerAnswer(
      gloss,
      determinerType,
      possessivePerson ?? 'first',
      language,
    );
    const slashJoin =
      expanded.alternates.length > 1 &&
      expanded.display === expanded.alternates.join('/');
    if (slashJoin) forms.push(...expanded.alternates);
    else forms.push(expanded.display, ...expanded.alternates);
  }
  return forms;
}

export type TargetToNativeMiss =
  | 'correct'
  | 'wrong_gender'
  | 'spelling'
  | 'try_again';

/**
 * First-attempt result for target-to-English. Correctness, then an exact
 * counterpart match, then the spelling hint.
 */
export function targetToNativeFirstMiss(
  userInput: string,
  item: VocabItem,
  language: 'de' | 'fr' | 'es',
  determinerType: DeterminerType | null,
  possessivePerson: PossessivePerson | null,
  canonicalAnswer: string,
  acceptedAnswers: string[],
  bankById: Map<string, VocabItem> = new Map(),
): TargetToNativeMiss {
  if (validateAnswer(userInput, canonicalAnswer, acceptedAnswers, 'target_to_native').correct) {
    return 'correct';
  }
  if (
    matchesCounterpartAcceptedEnglish(
      userInput,
      item,
      language,
      determinerType,
      possessivePerson,
      bankById,
    )
  ) {
    return 'wrong_gender';
  }
  if (shouldShowTypoHint(userInput, [canonicalAnswer, ...acceptedAnswers])) return 'spelling';
  return 'try_again';
}

/** Exact match, after the same normalization as a correct English answer. */
export function matchesCounterpartAcceptedEnglish(
  userInput: string,
  item: VocabItem,
  language: 'de' | 'fr' | 'es',
  determinerType: DeterminerType | null,
  possessivePerson: PossessivePerson | null,
  bankById: Map<string, VocabItem> = new Map(),
): boolean {
  const userKey = englishAnswerKey(userInput);
  if (!userKey) return false;
  return counterpartAcceptedEnglish(
    item,
    language,
    determinerType,
    possessivePerson,
    bankById,
  ).some(answer => englishAnswerKey(answer) === userKey);
}

/**
 * Whether the first wrong typed answer deserves the softer typo hint
 * ("Almost! Check your spelling") instead of "Not quite — try again".
 * Does not apply to gender tile selection — use shouldShowTypoHintForGermanNoun.
 * Call matchesCounterpartAcceptedEnglish first on target-to-English cards.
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

  // native_to_target: exact after shared normalisation. Capitals and accents stay required.
  const matched = allAccepted.find(a => answersMatch(normalized, normalizeInput(a)));
  if (matched) {
    const matchedKey = normalizeInput(matched);
    const others = allAccepted
      .filter(a => normalizeInput(a) !== matchedKey)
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
  const counterpart = resolveGenderedCounterpart(item, bankById);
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
    // ma/ta/sa are the feminine spelling. Before a vowel or mute h they are
    // the wrong word, not the other gender. Before an aspirated h they are
    // the right article. mon/ton/son before a vowel or mute h do not count
    // as masculine. Before an aspirated h they do.
    if (a === pair.feminine) return 'feminine';
    if (a === pair.masculine) {
      if (frenchElides(storedNoun)) return null;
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
