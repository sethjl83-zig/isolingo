/**
 * Shared size of the Target/English chips and the Add Missing Word button
 * on that same row. Height includes the chip's vertical padding and border
 * (border box), so the button and the chips stay equal.
 */
export const LANGUAGE_TOGGLE_FONT_SIZE = 14;
export const LANGUAGE_TOGGLE_LINE_HEIGHT = 20;
export const LANGUAGE_TOGGLE_BORDER_WIDTH = 1;
export const LANGUAGE_TOGGLE_PADDING_VERTICAL = 8;
export const LANGUAGE_TOGGLE_CHIP_PADDING_H = 6;
export const LANGUAGE_TOGGLE_CHIP_PADDING_H_MIN = 2;
export const LANGUAGE_TOGGLE_CHIP_GAP = 6;
export const LANGUAGE_TOGGLE_CHIP_GAP_MIN = 2;
export const ADD_MISSING_WORD_PADDING_H = 14;

export function languageToggleRowHeight(fontScale: number): number {
  const scale = fontScale > 0 ? fontScale : 1;
  return (
    LANGUAGE_TOGGLE_LINE_HEIGHT * scale +
    LANGUAGE_TOGGLE_PADDING_VERTICAL * 2 +
    LANGUAGE_TOGGLE_BORDER_WIDTH * 2
  );
}

/**
 * Side padding and gap for the two chips, given the width left beside the
 * button. Padding tightens first, then the gap. The button is not an input.
 */
export function fitLanguageToggleChips(
  slotWidth: number,
  firstLabelWidth: number,
  secondLabelWidth: number,
): { paddingHorizontal: number; gap: number; fits: boolean } {
  const borders = LANGUAGE_TOGGLE_BORDER_WIDTH * 2 * 2;
  const labels = firstLabelWidth + secondLabelWidth;
  const widthFor = (pad: number, gap: number) => labels + pad * 4 + borders + gap;
  const fits = (pad: number, gap: number) => widthFor(pad, gap) <= slotWidth + 0.01;
  let pad = LANGUAGE_TOGGLE_CHIP_PADDING_H;
  let gap = LANGUAGE_TOGGLE_CHIP_GAP;
  if (slotWidth <= 0 || labels <= 0) {
    return { paddingHorizontal: pad, gap, fits: true };
  }
  if (fits(pad, gap)) return { paddingHorizontal: pad, gap, fits: true };
  while (pad > LANGUAGE_TOGGLE_CHIP_PADDING_H_MIN && !fits(pad, gap)) pad -= 1;
  if (fits(pad, gap)) return { paddingHorizontal: pad, gap, fits: true };
  while (gap > LANGUAGE_TOGGLE_CHIP_GAP_MIN && !fits(pad, gap)) gap -= 1;
  return { paddingHorizontal: pad, gap, fits: fits(pad, gap) };
}
