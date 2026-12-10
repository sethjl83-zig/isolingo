import type { VocabItem, Gender, Language } from '../types/vocab';
import type { DeterminerType, PossessivePerson } from '../types/cards';
import { getMasterDataset } from '../data';
import { expandTargetToNativeDeterminerAnswer } from './articleHelper';

const ENGLISH_GENDER_PREFIX_RE = /^(male|female)\s+/i;

/** Case-insensitive key for target-to-native English deduplication. */
function englishAnswerKey(answer: string): string {
  return answer.replace(/^to\s+/i, '').trim().toLowerCase();
}

/** Strip a leading gender modifier from a stored English gloss (target-to-native only). */
export function stripEnglishGenderPrefix(gloss: string): string {
  return gloss.trim().replace(ENGLISH_GENDER_PREFIX_RE, '');
}

/**
 * Expands one gloss into target-to-native answer forms for the card's own word.
 * The plain gloss (without a leading "male "/"female " prefix) is preferred; the
 * word's own prefixed form is kept as an alternate when it differs.
 */
function expandTargetToNativeGloss(gloss: string): string[] {
  const trimmed = gloss.trim();
  const stripped = stripEnglishGenderPrefix(trimmed);
  if (englishAnswerKey(stripped) !== englishAnswerKey(trimmed)) {
    return [stripped, trimmed];
  }
  return [trimmed];
}

function dedupeEnglishAnswers(answers: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const answer of answers) {
    const key = englishAnswerKey(answer);
    if (!seen.has(key)) {
      seen.add(key);
      result.push(answer);
    }
  }
  return result;
}

/**
 * This entry's own "male X" or "female X" when the pair splits a plain gloss
 * from a gendered one: masculine "friend" beside feminine "female friend",
 * or feminine "turkey" beside masculine "male turkey".
 * The counterpart's other gloss is not added.
 */
function asymmetricOwnGenderedForm(
  item: VocabItem,
  counterpart: VocabItem | null,
): string | null {
  if (!item.genderedCounterpart || !counterpart) return null;
  const primary = getPrimaryEnglish(item);
  const otherPrimary = getPrimaryEnglish(counterpart);
  if (!primary || !otherPrimary) return null;
  const otherKey = otherPrimary.toLowerCase();
  if (item.gender === 'masculine' && otherKey === `female ${primary}`.toLowerCase()) {
    return `male ${primary}`;
  }
  if (item.gender === 'feminine' && otherKey === `male ${primary}`.toLowerCase()) {
    return `female ${primary}`;
  }
  return null;
}

/**
 * All English glosses accepted for a target-to-native card from the item itself.
 * Gender prefixes in stored glosses are stripped so "male player" accepts "player".
 * For ambiguous gendered pairs (same plain gloss on both entries), also includes
 * the word's own derived gender-prefixed form (e.g. "female doctor" for Ärztin).
 * When the primaries differ by only a male/female prefix on the counterpart,
 * this entry's own prefixed form is included too (e.g. "male friend" for amigo).
 */
export function collectTargetToNativeEnglishGlosses(
  item: VocabItem,
  counterpart: VocabItem | null = null,
): string[] {
  const raw = [
    ...getEnglishGlosses(item),
    ...(item.secondaryGlosses ?? []).map(g => g.trim()).filter(Boolean),
  ];
  let answers = dedupeEnglishAnswers(raw.flatMap(expandTargetToNativeGloss));

  if (
    item.genderedCounterpart &&
    counterpart &&
    isAmbiguousEnglishPair(item, counterpart) &&
    (item.gender === 'masculine' || item.gender === 'feminine')
  ) {
    const derived = dedupeEnglishAnswers(
      raw
        .map(stripEnglishGenderPrefix)
        .map(plain => `${genderModifier(item.gender!)} ${plain}`),
    );
    answers = dedupeEnglishAnswers([...answers, ...derived]);
  }

  const asymmetric = asymmetricOwnGenderedForm(item, counterpart);
  if (asymmetric) {
    answers = dedupeEnglishAnswers([...answers, asymmetric]);
  }

  return answers;
}

/** First comma-separated English gloss, with optional leading "to " stripped. */
export function getPrimaryEnglish(item: VocabItem): string {
  return item.english.split(',')[0].trim().replace(/^to\s+/i, '');
}

/** All comma-separated English glosses on an item. */
export function getEnglishGlosses(item: VocabItem): string[] {
  return item.english.split(',').map(s => s.trim()).filter(Boolean);
}

export function findGenderedCounterpart(
  item: VocabItem,
  bankById: Map<string, VocabItem>,
): VocabItem | null {
  if (!item.genderedCounterpart) return null;
  return bankById.get(item.genderedCounterpart) ?? null;
}

function masterWord(language: string, id: string): VocabItem | undefined {
  return getMasterDataset(language).find(word => word.id === id);
}

/**
 * The current vocabulary entry for this id. A saved list or deck copy can be
 * missing genderedCounterpart or glosses from a later vocab update. Study
 * progress stays on the id and is not part of this object.
 * User-added words that are not in the vocabulary file are returned unchanged.
 */
export function currentVocabItem(item: VocabItem): VocabItem {
  const fresh = masterWord(item.targetLanguage, item.id);
  if (!fresh) return item;
  return item.user_added === 'y' ? { ...fresh, user_added: 'y' } : fresh;
}

/**
 * The linked word for item.genderedCounterpart.
 * Read from the current vocabulary by id, so the link works when that other
 * word is not in the list or deck being studied. Falls back to the session
 * bank for a user-added word that exists only there.
 */
export function resolveGenderedCounterpart(
  item: VocabItem,
  bankById: Map<string, VocabItem> = new Map(),
): VocabItem | null {
  if (!item.genderedCounterpart) return null;
  const fresh = masterWord(item.targetLanguage, item.genderedCounterpart);
  if (fresh) return fresh;
  return bankById.get(item.genderedCounterpart) ?? null;
}

/**
 * True when the primary English gloss is identical on both paired entries,
 * making a native-to-target prompt ambiguous without disambiguation.
 */
export function isAmbiguousEnglishPair(
  item: VocabItem,
  counterpart: VocabItem,
): boolean {
  return (
    getPrimaryEnglish(item).toLowerCase() ===
    getPrimaryEnglish(counterpart).toLowerCase()
  );
}

function genderModifier(gender: Gender): string {
  if (gender === 'masculine') return 'male';
  if (gender === 'feminine') return 'female';
  return 'neuter';
}

/**
 * Builds a disambiguated English prompt for native-to-target cards when the
 * primary gloss is shared with a gendered counterpart (e.g. "doctor (male)").
 * Prefers senseLabel when it is explicitly "male" or "female".
 */
export function buildDisambiguatedEnglishPrompt(item: VocabItem): string {
  const base = getPrimaryEnglish(item);
  const label = item.senseLabel?.trim().toLowerCase();
  if (label === 'male' || label === 'female') {
    return `${base} (${label})`;
  }
  if (item.gender) {
    return `${base} (${genderModifier(item.gender)})`;
  }
  return base;
}

/** "female teacher" is shown as "teacher (female)". "doctor (male)" is left alone. */
function englishNounWithGenderParen(gloss: string): string {
  const trimmed = gloss.trim();
  const stripped = stripEnglishGenderPrefix(trimmed);
  if (stripped === trimmed) return trimmed;
  const genderWord = trimmed.match(/^(male|female)\b/i)?.[1].toLowerCase();
  if (!genderWord) return trimmed;
  return `${stripped} (${genderWord})`;
}

/**
 * English cue on an English-to-target card, before a French or Spanish determiner.
 * A gendered pair that shares one gloss is already "doctor (male)" / "doctor (female)".
 * A gloss stored as "female friend" is already "friend (female)".
 */
export function nativeToTargetEnglishCue(
  item: VocabItem,
  counterpart: VocabItem | null,
): string {
  if (counterpart && isAmbiguousEnglishPair(item, counterpart)) {
    return buildDisambiguatedEnglishPrompt(item);
  }
  return englishNounWithGenderParen(getPrimaryEnglish(item));
}

function mapEnglishGlosses(
  glosses: string[],
  usedDeterminer: DeterminerType | null,
  possessivePerson: PossessivePerson | null = null,
  language?: Language,
): string[] {
  if (!usedDeterminer) return glosses;
  return glosses.flatMap(g => {
    const expanded = expandTargetToNativeDeterminerAnswer(
      g,
      usedDeterminer,
      possessivePerson ?? 'first',
      language,
    );
    const slashJoin =
      expanded.alternates.length > 1 &&
      expanded.display === expanded.alternates.join('/');
    return slashJoin ? expanded.alternates : [expanded.display, ...expanded.alternates];
  });
}

/**
 * Plain English answers contributed by a gendered counterpart on target-to-native
 * cards. Only stripped glosses are included — the counterpart's own gender-prefixed
 * forms (e.g. "male player" on Spieler) must never be accepted for the other entry.
 */
export function collectCounterpartEnglishAnswers(
  counterpart: VocabItem,
  usedDeterminer: DeterminerType | null,
  possessivePerson: PossessivePerson | null = null,
  language?: Language,
): string[] {
  const glosses = dedupeEnglishAnswers([
    ...getEnglishGlosses(counterpart),
    ...(counterpart.secondaryGlosses ?? []).map(g => g.trim()).filter(Boolean),
  ].map(stripEnglishGenderPrefix));
  return mapEnglishGlosses(glosses, usedDeterminer, possessivePerson, language);
}

/**
 * Merges counterpart English glosses into target-to-native accepted answers,
 * skipping any form already covered by the canonical or existing accepted list.
 */
export function mergeCounterpartEnglishAccepted(
  canonicalAnswer: string,
  acceptedAnswers: string[],
  counterpart: VocabItem,
  usedDeterminer: DeterminerType | null,
  possessivePerson: PossessivePerson | null = null,
  language?: Language,
): string[] {
  const seen = new Set(
    [canonicalAnswer, ...acceptedAnswers].map(englishAnswerKey),
  );
  const merged = [...acceptedAnswers];
  for (const answer of collectCounterpartEnglishAnswers(
    counterpart,
    usedDeterminer,
    possessivePerson,
    language,
  )) {
    const key = englishAnswerKey(answer);
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(answer);
    }
  }
  return merged;
}
