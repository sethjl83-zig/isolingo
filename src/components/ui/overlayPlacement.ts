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
