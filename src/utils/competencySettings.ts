/**
 * Per-competency deck size, per-competency-and-language direction,
 * and which list the Start screen opens on.
 * The older shared deckSize and directionMode fields stay on the saved data.
 */
import type { Pool } from '../types/pool';
import type { DirectionMode, DirectionModes, LastStudiedListIds, StudyType } from '../types/state';
import type { Language } from '../types/vocab';

export const STUDY_TYPES: readonly StudyType[] = ['general_vocab', 'gender'];
export const STUDY_LANGUAGES: readonly Language[] = ['de', 'fr', 'es'];

export const EMPTY_DIRECTION_MODES: DirectionModes = {
  general_vocab: {},
  gender: {},
};

export const EMPTY_LAST_STUDIED: LastStudiedListIds = {
  general_vocab: {},
  gender: {},
};

export interface DeckSizeSlot {
  deckSize: number;
  deckSizeChosen?: boolean;
}

/** Fill only the competency slots that are missing. An existing slot is left alone. */
export function ensureDeckSizes(pool: Pool): Pool {
  const general = pool.deckSizes?.general_vocab;
  const gender = pool.deckSizes?.gender;
  if (general && gender) return pool;
  const fallback: DeckSizeSlot = {
    deckSize: pool.deckSize,
    deckSizeChosen: pool.deckSizeChosen,
  };
  return {
    ...pool,
    deckSizes: {
      general_vocab: general ?? { ...fallback },
      gender: gender ?? { ...fallback },
    },
  };
}

export function readDeckSize(pool: Pool, studyType: StudyType): DeckSizeSlot {
  const slot = pool.deckSizes?.[studyType];
  // A competency slot is this list's own saved size. The older shared
  // pool.deckSize is used only when that slot is missing, so it cannot
  // replace a list that already saved a size for this competency.
  if (slot) {
    return { deckSize: slot.deckSize, deckSizeChosen: slot.deckSizeChosen };
  }
  return { deckSize: pool.deckSize, deckSizeChosen: pool.deckSizeChosen };
}

/** Both competencies start from the same size. The older fields stay set too. */
export function sharedDeckFields(deckSize: number, chosen: boolean): Pick<Pool, 'deckSize' | 'deckSizeChosen' | 'deckSizes'> {
  const slot: DeckSizeSlot = { deckSize, deckSizeChosen: chosen };
  return {
    deckSize,
    deckSizeChosen: chosen,
    deckSizes: {
      general_vocab: { ...slot },
      gender: { ...slot },
    },
  };
}

/**
 * Save a size for one competency. The other competency's slot is kept.
 * The older deckSize fields are left as they are.
 */
export function deckSizePatch(
  pool: Pool,
  studyType: StudyType,
  deckSize: number,
  chosen: boolean,
): Pick<Pool, 'deckSizes'> {
  const ready = ensureDeckSizes(pool);
  return {
    deckSizes: {
      general_vocab: ready.deckSizes?.general_vocab,
      gender: ready.deckSizes?.gender,
      [studyType]: { deckSize, deckSizeChosen: chosen },
    },
  };
}

/** Fill any missing language and competency from the older global direction, once. */
export function ensureDirectionModes(
  globalMode: DirectionMode,
  existing?: DirectionModes | null,
): DirectionModes {
  const next: DirectionModes = {
    general_vocab: { ...(existing?.general_vocab ?? {}) },
    gender: { ...(existing?.gender ?? {}) },
  };
  for (const studyType of STUDY_TYPES) {
    for (const language of STUDY_LANGUAGES) {
      if (!next[studyType][language]) next[studyType][language] = globalMode;
    }
  }
  return next;
}

export function directionForStudy(
  modes: DirectionModes | undefined,
  studyType: StudyType,
  language: Language | null,
  fallback: DirectionMode,
): DirectionMode {
  if (!language) return fallback;
  return modes?.[studyType]?.[language] ?? fallback;
}

export function writeDirectionMode(
  modes: DirectionModes | undefined,
  studyType: StudyType,
  language: Language,
  mode: DirectionMode,
): DirectionModes {
  return {
    general_vocab: { ...(modes?.general_vocab ?? {}) },
    gender: { ...(modes?.gender ?? {}) },
    [studyType]: {
      ...(modes?.[studyType] ?? {}),
      [language]: mode,
    },
  };
}

export function writeLastStudiedList(
  current: LastStudiedListIds | undefined,
  studyType: StudyType,
  language: Language,
  poolId: string,
): LastStudiedListIds {
  return {
    general_vocab: { ...(current?.general_vocab ?? {}) },
    gender: { ...(current?.gender ?? {}) },
    [studyType]: {
      ...(current?.[studyType] ?? {}),
      [language]: poolId,
    },
  };
}

export interface StartListCandidate {
  id: string;
  eligible: boolean;
}

/**
 * Default list, then the last list studied, then the first eligible list.
 * A missing or ineligible stored id is skipped.
 */
/**
 * An eligible list passed in the route comes first.
 * Otherwise the default, the last list studied, then the first eligible list.
 */
export function resolveStartListId(input: {
  initialId: string | null;
  initialEligible: boolean;
  pools: readonly StartListCandidate[];
  defaultIds: readonly string[];
  lastStudiedId: string | null;
}): string | null {
  if (input.initialId && input.initialEligible) return input.initialId;
  return pickStartList(input.pools, input.defaultIds, input.lastStudiedId);
}

export function pickStartList(
  pools: readonly StartListCandidate[],
  defaultIds: readonly string[],
  lastStudiedId: string | null,
): string | null {
  const byId = new Map(pools.map(pool => [pool.id, pool]));
  for (const id of defaultIds) {
    const pool = byId.get(id);
    if (pool?.eligible) return pool.id;
  }
  if (lastStudiedId) {
    const last = byId.get(lastStudiedId);
    if (last?.eligible) return last.id;
  }
  return pools.find(pool => pool.eligible)?.id ?? null;
}

export function studyListRowAction(options: {
  disabled: boolean;
}): 'disabled' | 'pick' {
  if (options.disabled) return 'disabled';
  return 'pick';
}

export function sessionLaunchParams(poolId: string, deckIds: readonly string[]) {
  return {
    poolIds: JSON.stringify([poolId]),
    deckSize: String(deckIds.length),
    deckIds: JSON.stringify(deckIds),
  };
}

/** The session opens on the saved direction. The in-session slider does not write it back. */
export function directionAfterSessionSlider(
  saved: DirectionMode,
  slider: DirectionMode,
): { saved: DirectionMode; session: DirectionMode } {
  return { saved, session: slider };
}

let pickedListId: string | null = null;

export function rememberStartListPick(listId: string) {
  pickedListId = listId;
}

export function takeStartListPick(): string | null {
  const id = pickedListId;
  pickedListId = null;
  return id;
}
