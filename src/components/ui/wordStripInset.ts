/**
 * Space between the word-row buttons and the keyboard.
 * The keyboard hides the home-indicator pad, so this padding is the gap.
 * It is paid for by the space that used to sit between Flip/Submit and this
 * row (4 points above the word buttons, 4 under Flip). Two of those points
 * stay under Flip. The scroll area does not lose height.
 */
export const WORD_STRIP_KEYBOARD_GAP = 6

/** Padding above the word buttons while the keyboard is open. Was 4. */
export const WORD_STRIP_PAD_TOP_KEYBOARD = 0

/** Padding under Flip/Submit while the keyboard is open. Was 4. */
export const ACTION_PAD_BOTTOM_KEYBOARD = 2

/** Top + bottom word-row pad, plus the Flip pad. Stays 8, the same as before the gap. */
export const KEYBOARD_OPEN_ROW_PAD =
  WORD_STRIP_PAD_TOP_KEYBOARD + WORD_STRIP_KEYBOARD_GAP + ACTION_PAD_BOTTOM_KEYBOARD
