/**
 * One default list per language, shared by General Vocab and Gender.
 * The older per-competency defaultPoolIds stay on disk and are not used to decide.
 */
import type { DefaultPoolIds } from '../types/pool';
import type { Language } from '../types/vocab';

export type DefaultPoolIdByLanguage = Partial<Record<Language, string>>;

const LANGUAGES: readonly Language[] = ['de', 'fr', 'es'];

/** A side counts only when it stores exactly one id and that list still exists. */
function singleLiveId(
  ids: readonly string[] | undefined,
  liveIds: ReadonlySet<string>,
): string | null {
  if (!ids || ids.length !== 1) return null;
  return liveIds.has(ids[0]) ? ids[0] : null;
}

/**
 * One language, from the old per-competency defaults.
 * Same list on both sides is kept. One live side is kept.
 * Two different lists: General Vocab wins. More than one stored id is ignored.
 * A missing list is dropped. Nothing left means no default.
 */
export function migrateLanguageDefault(
  generalIds: readonly string[] | undefined,
  genderIds: readonly string[] | undefined,
  liveIds: ReadonlySet<string>,
): string | null {
  const general = singleLiveId(generalIds, liveIds);
  const gender = singleLiveId(genderIds, liveIds);
  if (general) return general;
  if (gender) return gender;
  return null;
}

/**
 * Fill defaults only when the new field has never been saved.
 * A later load keeps whatever is already stored, including "no default".
 */
export function ensureLanguageDefaults(
  fieldPresent: boolean,
  stored: DefaultPoolIdByLanguage | undefined,
  oldDefaults: DefaultPoolIds | undefined,
  liveIdsByLanguage: Partial<Record<Language, readonly string[]>>,
): DefaultPoolIdByLanguage {
  if (fieldPresent) return { ...(stored ?? {}) };
  const general = oldDefaults?.general_vocab ?? {};
  const gender = oldDefaults?.gender ?? {};
  const next: DefaultPoolIdByLanguage = {};
  for (const language of LANGUAGES) {
    const id = migrateLanguageDefault(
      general[language],
      gender[language],
      new Set(liveIdsByLanguage[language] ?? []),
    );
    if (id) next[language] = id;
  }
  return next;
}

/** The stored id when that list still exists. A missing list is ignored. */
export function visibleDefaultId(
  stored: DefaultPoolIdByLanguage | undefined,
  language: Language,
  liveIds: ReadonlySet<string>,
): string | null {
  const id = stored?.[language];
  if (!id || !liveIds.has(id)) return null;
  return id;
}

/** Setting a default replaces only that language. */
export function withLanguageDefault(
  current: DefaultPoolIdByLanguage | undefined,
  language: Language,
  poolId: string | null,
): DefaultPoolIdByLanguage {
  const next: DefaultPoolIdByLanguage = { ...(current ?? {}) };
  if (poolId) next[language] = poolId;
  else delete next[language];
  return next;
}

/** Deleting the default list clears it. Deleting another list leaves it. */
export function defaultAfterDelete(
  current: DefaultPoolIdByLanguage | undefined,
  language: Language,
  deletedId: string,
): DefaultPoolIdByLanguage {
  if (current?.[language] !== deletedId) return { ...(current ?? {}) };
  return withLanguageDefault(current, language, null);
}
