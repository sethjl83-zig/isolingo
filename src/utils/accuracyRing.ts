/**
 * Rotation and visibility for the Dashboard accuracy ring.
 * The arc starts at 12 o'clock and grows clockwise.
 * Right half: top and right borders, -135deg at 0% to 45deg at 50%.
 * Left half: bottom and left borders, hidden through 50%, then -135deg to 45deg at 100%.
 */

export type AccuracyRingArc = {
  hasData: boolean;
  clamped: number;
  label: string;
  rightDeg: number;
  leftDeg: number;
  showLeft: boolean;
};

export function accuracyRingArc(pct: number): AccuracyRingArc {
  const hasData = pct >= 0;
  const clamped = hasData ? Math.max(0, Math.min(100, pct)) : 0;
  const rightDeg = (Math.min(clamped, 50) / 50) * 180 - 135;
  const showLeft = clamped > 50;
  const leftDeg = showLeft ? ((clamped - 50) / 50) * 180 - 135 : -135;
  return {
    hasData,
    clamped,
    label: hasData ? `${clamped}%` : '—',
    rightDeg,
    leftDeg,
    showLeft,
  };
}
