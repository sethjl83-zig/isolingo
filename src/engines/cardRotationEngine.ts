import type { CardType } from '../types/cards';
import type { StudyType, DirectionMode } from '../types/state';
import type { Language } from '../types/vocab';
import { mixWeightsForStudy } from '../storage/cardFrequency';

/** Equal shares may repeat this many times. The next card cannot repeat the type. */
const EQUAL_SHARE_CAP = 5;
/** The smaller share cannot appear this many times in a row. */
const SMALLER_SHARE_CAP = 2;
// If Noun Production hasn't appeared in the last N cards, and its share is
// strictly larger than the other type, prioritise it.
const PRODUCTION_PRIORITY_WINDOW = 3;

// ── Eligible types by direction + study type ──────────────────────────────────

export function getEligibleCardTypes(
  directionMode: DirectionMode,
  studyType?: StudyType,
  language?: Language,
): CardType[] {
  // CARD_1001 tests gender recognition — it is only eligible in gender mode.
  // In general vocab mode it is always excluded, regardless of direction.
  const isGenderMode = studyType === 'gender';

  if (directionMode === 'mixed') {
    // Relationship Judgment is General Vocab only. In Gender mode its share
    // is left out of the draw, and the types that remain split that share.
    return isGenderMode
      ? ['CARD_1006', 'CARD_1001']
      : ['CARD_1006', 'CARD_1002'];
  }
  // Pure directional modes: only CARD_1006 is eligible
  return ['CARD_1006'];
}

/**
 * How many times this type may appear in a row. Null means no cap.
 * The larger share is never capped. The smaller share cannot appear 3 times
 * in a row. Equal shares keep the cap of 5. A type at 100% is never capped.
 */
export function consecutiveCapFor(
  type: CardType,
  dist: Record<CardType, number>,
  eligible: CardType[],
): number | null {
  const active = eligible.filter(cardType => dist[cardType] > 0);
  if (active.length <= 1) return null;
  const share = dist[type] ?? 0;
  if (share <= 0 || share >= 100) return null;
  const shares = active.map(cardType => dist[cardType]);
  const largest = Math.max(...shares);
  const smallest = Math.min(...shares);
  if (largest === smallest) return EQUAL_SHARE_CAP;
  if (share === largest) return null;
  return SMALLER_SHARE_CAP;
}

// ── Main selection ────────────────────────────────────────────────────────────

/**
 * recentTypes: most-recent card types first (index 0 = last card played)
 */
export function selectCardType(
  studyType: StudyType,
  directionMode: DirectionMode,
  recentTypes: CardType[],
  language?: Language,
  card1002Available = true,
): CardType {
  let eligible = getEligibleCardTypes(directionMode, studyType, language);
  if (!card1002Available) {
    eligible = eligible.filter(t => t !== 'CARD_1002');
  }
  const dist = mixWeightsForStudy(studyType);

  const productionIsDominant =
    dist.CARD_1006 > 0 &&
    dist.CARD_1006 > dist.CARD_1001 &&
    dist.CARD_1006 > dist.CARD_1002;

  // Prioritise CARD_1006 if it hasn't appeared recently and the user still wants it most.
  const recentWindow = recentTypes.slice(0, PRODUCTION_PRIORITY_WINDOW);
  if (
    productionIsDominant &&
    eligible.includes('CARD_1006') &&
    !recentWindow.includes('CARD_1006') &&
    recentWindow.length >= PRODUCTION_PRIORITY_WINDOW
  ) {
    return 'CARD_1006';
  }

  // Cap only the type that just ran, and only when that type has a cap.
  const lastType = recentTypes[0];
  const cap = lastType ? consecutiveCapFor(lastType, dist, eligible) : null;
  const consecutiveCount = lastType && cap != null
    ? recentTypes.filter((t, i) => i < cap && t === lastType).length
    : 0;
  const blocked: CardType | null =
    cap != null && consecutiveCount >= cap ? lastType : null;

  const candidates = eligible.filter(t => t !== blocked && dist[t] > 0);
  if (candidates.length === 0) {
    const fallback = eligible.filter(t => t !== blocked);
    if (fallback.length === 0) return eligible[0] ?? 'CARD_1006';
    return fallback[Math.floor(Math.random() * fallback.length)];
  }

  const totalWeight = candidates.reduce((sum, t) => sum + dist[t], 0);
  let rand = Math.random() * totalWeight;

  for (const type of candidates) {
    rand -= dist[type];
    if (rand <= 0) return type;
  }

  return candidates[candidates.length - 1];
}
