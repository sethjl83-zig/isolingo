/**
 * iOS-only vertical alignment for the 48-point single-line fields that use
 * Plus Jakarta Sans Medium at 16 points.
 *
 * A lineHeight of 24 draws those glyphs and the caret low on iOS. Android
 * keeps that line height. These helpers return an empty style off iOS.
 *
 * Plus Jakarta Sans Medium at 16 points is about 26 points tall by its
 * Windows metrics, so a 24-point box can clip umlauts, descenders, and the
 * caret. A field inside a 48-point row uses the row's inner height instead:
 * 48 minus the 1-point border on each side. The row still centers that
 * input. A field that is itself the 48-point box keeps that height.
 */

export const SINGLE_LINE_FIELD_ROW_HEIGHT = 48;
export const SINGLE_LINE_FIELD_BORDER = 1;
export const IOS_TEXT_FIELD_HEIGHT =
  SINGLE_LINE_FIELD_ROW_HEIGHT - SINGLE_LINE_FIELD_BORDER * 2;
export const SINGLE_LINE_FIELD_LINE_HEIGHT = 24;

/** Android keeps the existing 24-point line. iOS omits it. */
export function singleLineFieldLineHeight(os: string): { lineHeight: number } | Record<string, never> {
  if (os === 'ios') return {};
  return { lineHeight: SINGLE_LINE_FIELD_LINE_HEIGHT };
}

/** TextInput sits in a 48-point row. iOS gives it the row's inner height. */
export function iosTextFieldFix(os: string): { height: number; paddingVertical: 0 } | Record<string, never> {
  if (os !== 'ios') return {};
  return { height: IOS_TEXT_FIELD_HEIGHT, paddingVertical: 0 };
}

/** TextInput is itself the 48-point box. Height stays on the field style. */
export function iosBoxedTextFieldFix(os: string): { paddingVertical: 0 } | Record<string, never> {
  if (os !== 'ios') return {};
  return { paddingVertical: 0 };
}
