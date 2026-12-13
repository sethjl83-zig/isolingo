/** Gap between the card and the safe area, and between the card and the keyboard. */
export const OVERLAY_EDGE = 16

export type OverlayPlacementInput = {
  screenHeight: number
  /** Current window height. On Android with resize this is already shorter than the screen. */
  windowHeight: number
  insetTop: number
  insetBottom: number
  /** Keyboard overlap from the bottom of the screen. 0 when the keyboard is closed. */
  keyboardHeight: number
  cardHeight: number
}

/**
 * How much of the keyboard still covers the window.
 * A resized Android window is already shorter by about the keyboard, so that
 * part is not subtracted again. iOS keeps the full window, so the whole
 * keyboard still covers it.
 */
export function keyboardOverlapInWindow(
  screenHeight: number,
  windowHeight: number,
  keyboardHeight: number,
): number {
  if (keyboardHeight <= 0) return 0
  const alreadyGone = Math.max(0, screenHeight - windowHeight)
  return Math.max(0, keyboardHeight - alreadyGone)
}

/** Top and bottom of the band the card is centered in, in window coordinates. */
export function overlayBand(input: Omit<OverlayPlacementInput, 'cardHeight'>): {
  top: number
  bottom: number
} {
  const overlap = keyboardOverlapInWindow(
    input.screenHeight,
    input.windowHeight,
    input.keyboardHeight,
  )
  const bottomOcclusion = overlap > 0 ? overlap : input.insetBottom
  return {
    top: input.insetTop + OVERLAY_EDGE,
    bottom: input.windowHeight - bottomOcclusion - OVERLAY_EDGE,
  }
}

/**
 * Screen Y of the top of the card.
 * A card taller than the band starts at the top of the band; the overlay
 * then scrolls the rest inside the card.
 */
export function overlayCardTop(input: OverlayPlacementInput): number {
  const { top, bottom } = overlayBand(input)
  const bandHeight = Math.max(0, bottom - top)
  const visible = Math.min(Math.max(0, input.cardHeight), bandHeight)
  return top + (bandHeight - visible) / 2
}

export type PopupPlacementInput = OverlayPlacementInput & {
  /** This popup closes the keyboard, so the card uses the keyboard-down center. */
  closesKeyboard: boolean
  /**
   * Window height last seen with the keyboard down.
   * Android resize makes the live window short until the keyboard finishes closing.
   */
  restingWindowHeight: number
}

/**
 * Window and keyboard values for one frame.
 * A popup that closes the keyboard ignores the keyboard and, when Android has
 * already shrunk the window, uses the full window it will have once that closes.
 */
export function overlayFrameForPopup(input: PopupPlacementInput): {
  screenHeight: number
  windowHeight: number
  keyboardHeight: number
} {
  if (!input.closesKeyboard) {
    return {
      screenHeight: input.screenHeight,
      windowHeight: input.windowHeight,
      keyboardHeight: input.keyboardHeight,
    }
  }
  const remembered = Math.max(input.windowHeight, input.restingWindowHeight)
  const androidStillShrunk =
    input.keyboardHeight > 0 &&
    input.screenHeight > input.windowHeight &&
    input.screenHeight > remembered
  const full = androidStillShrunk ? input.screenHeight : remembered
  return { screenHeight: full, windowHeight: full, keyboardHeight: 0 }
}

/** Card top for this frame. Closing the keyboard matches the keyboard-down top. */
export function overlayCardTopForPopup(input: PopupPlacementInput): number {
  const frame = overlayFrameForPopup(input)
  return overlayCardTop({
    screenHeight: frame.screenHeight,
    windowHeight: frame.windowHeight,
    insetTop: input.insetTop,
    insetBottom: input.insetBottom,
    keyboardHeight: frame.keyboardHeight,
    cardHeight: input.cardHeight,
  })
}
