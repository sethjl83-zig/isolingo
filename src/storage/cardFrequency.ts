/**
 * Card frequency is two independent mixes, one per study type.
 * General Vocab Mixed: Word Relationships + Production.
 * Gender Mixed: Gender Matching + Production.
 * Percents are integers. Each mix totals 100.
 *
 * Stored at @isolingo/card_frequency:
 * { version: 2, general_vocab: { CARD_1002, CARD_1006 }, gender: { CARD_1001, CARD_1006 } }
 *
 * An older single triple is migrated once: each mix keeps its two relevant
 * values and renormalizes to 100. If both kept values are zero, that mix
 * uses its defaults.
 */
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { CardType } from '../types/cards';
import type { StudyType } from '../types/state';

export const CARD_FREQUENCY_KEY = '@isolingo/card_frequency';

export type GeneralMix = { CARD_1002: number; CARD_1006: number };
export type GenderMix = { CARD_1001: number; CARD_1006: number };

export type CardFrequencyStore = {
  version: 2;
  general_vocab: GeneralMix;
  gender: GenderMix;
};

export const DEFAULT_GENERAL_MIX: GeneralMix = { CARD_1002: 20, CARD_1006: 80 };
export const DEFAULT_GENDER_MIX: GenderMix = { CARD_1001: 15, CARD_1006: 85 };

export const DEFAULT_CARD_FREQUENCY: CardFrequencyStore = {
  version: 2,
  general_vocab: { ...DEFAULT_GENERAL_MIX },
  gender: { ...DEFAULT_GENDER_MIX },
};

let cached: CardFrequencyStore | null = null;

function clampPercent(value: unknown): number {
  const n = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(100, Math.round(n)));
}

function renormalizePair(
  first: number,
  second: number,
  fallbackFirst: number,
  fallbackSecond: number,
): [number, number] {
  const a = clampPercent(first);
  const b = clampPercent(second);
  const sum = a + b;
  if (sum <= 0) return [fallbackFirst, fallbackSecond];
  if (sum === 100) return [a, b];
  const rawFirst = (a / sum) * 100;
  const floored = Math.floor(rawFirst);
  const leftover = 100 - floored - Math.floor((b / sum) * 100);
  const firstShare = leftover > 0 && rawFirst - floored >= ((b / sum) * 100) - Math.floor((b / sum) * 100)
    ? floored + leftover
    : floored;
  return [firstShare, 100 - firstShare];
}

function isVersion2(raw: Record<string, unknown>): boolean {
  return raw.version === 2
    && !!raw.general_vocab && typeof raw.general_vocab === 'object'
    && !!raw.gender && typeof raw.gender === 'object';
}

function readPair(
  raw: unknown,
  firstKey: string,
  secondKey: string,
  fallbackFirst: number,
  fallbackSecond: number,
): [number, number] {
  if (!raw || typeof raw !== 'object') return [fallbackFirst, fallbackSecond];
  const record = raw as Record<string, unknown>;
  return renormalizePair(
    clampPercent(record[firstKey]),
    clampPercent(record[secondKey]),
    fallbackFirst,
    fallbackSecond,
  );
}

/** Old triple, or a missing value, becomes the two mixes. */
export function migrateCardFrequency(raw: unknown): CardFrequencyStore {
  if (!raw || typeof raw !== 'object') {
    return {
      version: 2,
      general_vocab: { ...DEFAULT_GENERAL_MIX },
      gender: { ...DEFAULT_GENDER_MIX },
    };
  }
  const record = raw as Record<string, unknown>;
  if (isVersion2(record)) {
    const general = readPair(record.general_vocab, 'CARD_1002', 'CARD_1006', 20, 80);
    const gender = readPair(record.gender, 'CARD_1001', 'CARD_1006', 15, 85);
    return {
      version: 2,
      general_vocab: { CARD_1002: general[0], CARD_1006: general[1] },
      gender: { CARD_1001: gender[0], CARD_1006: gender[1] },
    };
  }
  const general = renormalizePair(
    clampPercent(record.CARD_1002),
    clampPercent(record.CARD_1006),
    20,
    80,
  );
  const gender = renormalizePair(
    clampPercent(record.CARD_1001),
    clampPercent(record.CARD_1006),
    15,
    85,
  );
  return {
    version: 2,
    general_vocab: { CARD_1002: general[0], CARD_1006: general[1] },
    gender: { CARD_1001: gender[0], CARD_1006: gender[1] },
  };
}

export function getCardFrequencySync(): CardFrequencyStore {
  const store = cached ?? DEFAULT_CARD_FREQUENCY;
  return {
    version: 2,
    general_vocab: { ...store.general_vocab },
    gender: { ...store.gender },
  };
}

/** Weights the dealer uses for this study type. Missing types are 0. */
export function mixWeightsForStudy(studyType: StudyType): Record<CardType, number> {
  const store = getCardFrequencySync();
  if (studyType === 'gender') {
    return {
      CARD_1001: store.gender.CARD_1001,
      CARD_1002: 0,
      CARD_1006: store.gender.CARD_1006,
    };
  }
  return {
    CARD_1001: 0,
    CARD_1002: store.general_vocab.CARD_1002,
    CARD_1006: store.general_vocab.CARD_1006,
  };
}

export function primeCardFrequency(store: CardFrequencyStore) {
  cached = migrateCardFrequency(store);
}

export async function loadCardFrequency(): Promise<CardFrequencyStore> {
  try {
    const raw = await AsyncStorage.getItem(CARD_FREQUENCY_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : null;
    cached = migrateCardFrequency(parsed);
    if (raw && parsed && typeof parsed === 'object' && (parsed as { version?: unknown }).version !== 2) {
      await AsyncStorage.setItem(CARD_FREQUENCY_KEY, JSON.stringify(cached));
    }
  } catch {
    cached = migrateCardFrequency(null);
  }
  return getCardFrequencySync();
}

export async function saveCardFrequency(store: CardFrequencyStore): Promise<void> {
  const normalized = migrateCardFrequency(store);
  cached = normalized;
  try {
    await AsyncStorage.setItem(CARD_FREQUENCY_KEY, JSON.stringify(normalized));
  } catch {
    // Best-effort.
  }
}

export async function clearCardFrequency(): Promise<void> {
  cached = null;
  try {
    await AsyncStorage.removeItem(CARD_FREQUENCY_KEY);
  } catch {
    // Best-effort.
  }
}
