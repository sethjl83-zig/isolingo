/**
 * Space between the word-row buttons and the keyboard.
 * The keyboard hides the home-indicator pad, so this padding is that gap.
 * Flip and Submit keep 8 points under them, 6 more than the old 2, so the
 * top of the word row sits about 10 points below those buttons. The top border
 * is transparent and still takes 1 point of space. The 6-point keyboard gap
 * is separate and is counted in the Production fit.
 */
export const WORD_STRIP_KEYBOARD_GAP = 6

/** Padding above the word buttons while the keyboard is open. Was 4. */
export const WORD_STRIP_PAD_TOP_KEYBOARD = 0

/** Padding under Flip/Submit while the keyboard is open, when the card is not tightening. Was 2. */
export const ACTION_PAD_BOTTOM_KEYBOARD = 8

/** Padding under Flip/Submit when the raised gap would force a tightening step. */
export const ACTION_PAD_BOTTOM_KEYBOARD_TIGHT = 2

/** Word-row pads plus the space under Flip/Submit. The keyboard gap stays 6. */
export const KEYBOARD_OPEN_ROW_PAD =
  WORD_STRIP_PAD_TOP_KEYBOARD + WORD_STRIP_KEYBOARD_GAP + ACTION_PAD_BOTTOM_KEYBOARD
