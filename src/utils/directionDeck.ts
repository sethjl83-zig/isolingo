/**
 * Deck shown on Direction Select for the list in the route.
 * The summary list and these ids are the same list.
 * A reused screen, including after a cancelled iOS swipe-back, calls
 * nextDirectionDeck when poolIds or deckIds change.
 */

export interface DirectionDeckView {
  listId: string;
  deckIds: string[];
}

export function idsInList(ids: readonly string[], poolWordIds: ReadonlySet<string>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const id of ids) {
    if (!poolWordIds.has(id) || seen.has(id)) continue;
    seen.add(id);
    out.push(id);
  }
  return out;
}

export function directionDeckForRoute(
  listId: string,
  routeDeckIds: readonly string[],
  poolWordIds: ReadonlySet<string>,
): DirectionDeckView {
  if (!listId) return { listId: '', deckIds: [] };
  return { listId, deckIds: idsInList(routeDeckIds, poolWordIds) };
}

/**
 * Apply a saved-deck reload.
 * Null means this list has no saved deck: keep only ids that belong to it.
 * An empty array is a deck the user emptied and stays empty.
 */
export function directionDeckAfterReload(
  current: DirectionDeckView,
  savedDeck: readonly string[] | null,
  poolWordIds: ReadonlySet<string>,
): DirectionDeckView {
  if (savedDeck !== null) {
    return { listId: current.listId, deckIds: idsInList(savedDeck, poolWordIds) };
  }
  return { listId: current.listId, deckIds: idsInList(current.deckIds, poolWordIds) };
}

export function nextDirectionDeck(
  previous: { key: string; deck: DirectionDeckView } | null,
  routeKey: string,
  listId: string,
  routeDeckIds: readonly string[],
  poolWordIds: ReadonlySet<string>,
): { key: string; deck: DirectionDeckView; changed: boolean } {
  if (previous && previous.key === routeKey) {
    return { key: routeKey, deck: previous.deck, changed: false };
  }
  return {
    key: routeKey,
    deck: directionDeckForRoute(listId, routeDeckIds, poolWordIds),
    changed: true,
  };
}

/**
 * Deck ids the session keeps for an explicit deck.
 * An id is kept only when it is in one of the selected lists and not paused.
 */
export function sessionBankIds(
  pools: readonly { id: string; pausedWordIds?: readonly string[]; words: readonly { item?: { id?: string } }[] }[],
  poolIds: readonly string[],
  deckIds: readonly string[],
): string[] {
  const selected = new Set(poolIds);
  const inLists = new Set<string>();
  for (const pool of pools) {
    if (!selected.has(pool.id)) continue;
    const paused = new Set(pool.pausedWordIds ?? []);
    for (const word of pool.words) {
      const id = word?.item?.id;
      if (!id || paused.has(id)) continue;
      inLists.add(id);
    }
  }
  return deckIds.filter(id => inLists.has(id));
}
