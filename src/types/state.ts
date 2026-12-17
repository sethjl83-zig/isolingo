import type { Language } from './vocab';
import type { Pool, DefaultPoolIds } from './pool';

export type { Pool, DefaultPoolIds };

export type StudyType = 'general_vocab' | 'gender';
export type DirectionMode = 'target_to_native' | 'native_to_target' | 'mixed';

/** Direction remembered separately for each competency and each language. */
export interface DirectionModes {
  general_vocab: Partial<Record<Language, DirectionMode>>;
  gender: Partial<Record<Language, DirectionMode>>;
}

/** Last list a Start session used, per competency and language. */
export interface LastStudiedListIds {
  general_vocab: Partial<Record<Language, string>>;
  gender: Partial<Record<Language, string>>;
}
export type WordStatus = 'NEW' | 'ACTIVE' | 'REINFORCEMENT';

/** User-controlled study frequency for a word in the bank. */
export type WordFrequencySetting = 'low' | 'normal' | 'high';

export interface WordStats {
  vocabId: string;
  exposureCount: number;
  errorCount: number;
  frequencyWeight: number;
  lastSeenIndex: number;
  status: WordStatus;
}

export interface AppState {
  languageSelected: Language | null;
  studyTypeSelected: StudyType | null;
  directionMode: DirectionMode;
  /** Per competency and language. The older directionMode field stays as a readable copy of the latest write. */
  directionModes: DirectionModes;
  /** Last list started from the Start screen, per competency and language. */
  lastStudiedListIds: LastStudiedListIds;
  wordStats: Record<string, WordStats>;
  sessionCardIndex: number;
  /** All pools for every language. */
  languagePools: Partial<Record<Language, Pool[]>>;
  /** Which pool ID(s) are the session default per study type + language. Kept readable. Decisions use defaultPoolIdByLanguage. */
  defaultPoolIds: DefaultPoolIds;
  /** One default list per language, shared by General Vocab and Gender. */
  defaultPoolIdByLanguage: Partial<Record<Language, string>>;
}

export interface PersistedAppData {
  selectedLanguage: Language;
  directionMode: DirectionMode;
  /** Per competency and language. Missing entries are filled from directionMode on load. */
  directionModes?: DirectionModes;
  /** Last list started from the Start screen. */
  lastStudiedListIds?: LastStudiedListIds;
  /** Written only after the user explicitly picks a language. Absent in stale/legacy data. */
  onboardingComplete?: boolean;
  /** All pools for every language. */
  languagePools?: Partial<Record<Language, Pool[]>>;
  /** Default pool selections per study type + language. Kept for one release. Not used to decide. */
  defaultPoolIds?: DefaultPoolIds;
  /** One default list per language. Absent until the first migration. */
  defaultPoolIdByLanguage?: Partial<Record<Language, string>>;
}

export const MIN_BANK_SIZE = 10;
export const MAX_BANK_SIZE = 25;

export const FREQUENCY_ORDER: WordFrequencySetting[] = ['low', 'normal', 'high'];

export const FREQUENCY_LABELS: Record<WordFrequencySetting, string> = {
  low: 'Low',
  normal: 'Medium',
  high: 'High',
};

export const FREQUENCY_INDICATOR_COLORS: Record<WordFrequencySetting, string> = {
  low: '#FF6B77',
  normal: '#FFB200',
  high: '#38A19A',
};

/** Unfilled track behind the frequency thumb. High uses Figma's gray track. */
export const FREQUENCY_TRACK_COLORS: Record<WordFrequencySetting, string> = {
  low: 'rgba(255,107,119,0.12)',
  normal: 'rgba(255,178,0,0.12)',
  high: '#EAF0F1',
};

export const FREQUENCY_MULTIPLIER: Record<WordFrequencySetting, number> = {
  low: 0.25,
  normal: 1,
  high: 2,
};

/** Map legacy persisted values to the current frequency model. */
export function normalizeFrequencySetting(value: string | undefined): WordFrequencySetting {
  switch (value) {
    case 'low':
    case 'reduced':
      return 'low';
    case 'high':
      return 'high';
    case 'normal':
    case 'marked_for_removal':
    default:
      return 'normal';
  }
}
