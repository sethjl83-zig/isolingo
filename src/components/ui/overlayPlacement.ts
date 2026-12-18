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

export type FrozenPopupInput = {
  openScreenHeight: number
  openWindowHeight: number
  openKeyboardHeight: number
  openInsetTop: number
  openInsetBottom: number
  cardHeight: number
  /** Live window. Used only to keep a frozen card on screen. */
  windowHeight: number
  insetTop: number
  insetBottom: number
}

/**
 * Top of a popup that leaves the keyboard open.
 * The center is taken from the keyboard height and window at open.
 * A later keyboard height is not an input. If the live window is shorter,
 * the top moves up only far enough for the card to stay inside it.
 */
export function keepKeyboardPopupTop(input: FrozenPopupInput): number {
  const open = {
    screenHeight: input.openScreenHeight,
    windowHeight: input.openWindowHeight,
    insetTop: input.openInsetTop,
    insetBottom: input.openInsetBottom,
    keyboardHeight: input.openKeyboardHeight,
  }
  const openBand = overlayBand(open)
  const openRoom = Math.max(0, openBand.bottom - openBand.top)
  const placedHeight = Math.min(Math.max(0, input.cardHeight), openRoom)
  const placed = overlayCardTop({ ...open, cardHeight: placedHeight })
  const minTop = input.insetTop + OVERLAY_EDGE
  const maxBottom = input.windowHeight - input.insetBottom - OVERLAY_EDGE
  const room = Math.max(0, maxBottom - minTop)
  const visible = Math.min(placedHeight, room)
  const maxTop = minTop + Math.max(0, room - visible)
  return Math.min(Math.max(placed, minTop), maxTop)
}

/** Fade used once a sheet's position and size are known. Same length as the keyboard tab. */
export const POPUP_FADE_MS = 150

/**
 * How long a sheet waits for a keyboard report before it reveals on the full window.
 * A report that arrives first still places the sheet above the keyboard.
 */
export const POPUP_KEYBOARD_WAIT_MS = 500

export type PopupSnapshot = {
  closesKeyboard: boolean
  screenHeight: number
  windowHeight: number
  restingWindowHeight: number
  keyboardHeight: number
  /** False until a keyboard event or a sync has reported. Height 0 alone is not enough. */
  keyboardKnown: boolean
  /**
   * The sheet has waited and still has no keyboard report.
   * It then uses the full-window center. A report that is already known wins.
   */
  keyboardWaitExpired?: boolean
  insetTop: number
  insetBottom: number
  insetsKnown: boolean
  cardHeight: number
  /** False until the card's height has settled for a frame. */
  cardKnown: boolean
  frameY: number
  frameKnown: boolean
  /**
   * The window height has stayed still for a frame.
   * Close-keyboard sheets use this when the window is still short.
   */
  windowSettled: boolean
}

export type PopupLock = {
  snapshot: PopupSnapshot
  locked: boolean
  /** Window coordinate of the card top. 0 until locked. */
  top: number
  /** Top from the moment the sheet locked. Clamp always starts from this. */
  originTop: number
  /** Visible card height. Taller content scrolls inside this. */
  cardHeight: number
  /** Window the card was placed in. */
  placedWindowHeight: number
}

export type PopupEvent =
  | { type: 'keyboard'; height: number }
  | { type: 'insets'; top: number; bottom: number }
  | { type: 'card'; height: number; settled: boolean }
  | { type: 'frame'; y: number }
  | { type: 'window'; height: number; restingWindowHeight?: number; settled: boolean }

function closeKeyboardFrame(snapshot: PopupSnapshot) {
  return overlayFrameForPopup({
    closesKeyboard: true,
    screenHeight: snapshot.screenHeight,
    windowHeight: snapshot.windowHeight,
    restingWindowHeight: snapshot.restingWindowHeight,
    keyboardHeight: snapshot.keyboardHeight,
    insetTop: snapshot.insetTop,
    insetBottom: snapshot.insetBottom,
    cardHeight: snapshot.cardHeight,
  })
}

/**
 * A sheet that closes the keyboard is ready when its full-screen target will
 * not grow. A target that is already the screen is ready immediately. A window
 * that is still short waits until the keyboard is down and the window has
 * stopped changing, so a resize in progress is not treated as the full screen.
 */
export function closeKeyboardWindowKnown(snapshot: PopupSnapshot): boolean {
  const frame = closeKeyboardFrame(snapshot)
  if (frame.windowHeight >= snapshot.screenHeight - 1) return true
  return snapshot.windowSettled && snapshot.keyboardKnown && snapshot.keyboardHeight <= 0
}

/**
 * Full-window placement. A sheet that closes the keyboard always uses it.
 * A keep-open sheet uses it only after the wait, and only when no keyboard
 * report has arrived. A known keyboard keeps the space above the keyboard.
 */
export function placesOnFullWindow(snapshot: PopupSnapshot): boolean {
  if (snapshot.closesKeyboard) return true
  return snapshot.keyboardWaitExpired === true && !snapshot.keyboardKnown
}

/** False while a measurement the card needs has not arrived. */
export function popupReady(snapshot: PopupSnapshot): boolean {
  if (!snapshot.cardKnown || snapshot.cardHeight <= 0) return false
  if (!snapshot.insetsKnown || !snapshot.frameKnown) return false
  if (!placesOnFullWindow(snapshot)) return snapshot.keyboardKnown
  return closeKeyboardWindowKnown({ ...snapshot, closesKeyboard: true })
}

export type PlacedPopup = {
  top: number
  cardHeight: number
  windowHeight: number
}

/** Top and visible height from one settled snapshot. */
export function placePopup(snapshot: PopupSnapshot): PlacedPopup {
  if (placesOnFullWindow(snapshot)) {
    const frame = closeKeyboardFrame(snapshot)
    const band = overlayBand({
      screenHeight: frame.screenHeight,
      windowHeight: frame.windowHeight,
      insetTop: snapshot.insetTop,
      insetBottom: snapshot.insetBottom,
      keyboardHeight: 0,
    })
    const room = Math.max(0, band.bottom - band.top)
    const cardHeight = Math.min(snapshot.cardHeight, room)
    return {
      top: overlayCardTop({
        screenHeight: frame.screenHeight,
        windowHeight: frame.windowHeight,
        insetTop: snapshot.insetTop,
        insetBottom: snapshot.insetBottom,
        keyboardHeight: 0,
        cardHeight,
      }),
      cardHeight,
      windowHeight: frame.windowHeight,
    }
  }
  const band = overlayBand({
    screenHeight: snapshot.screenHeight,
    windowHeight: snapshot.windowHeight,
    insetTop: snapshot.insetTop,
    insetBottom: snapshot.insetBottom,
    keyboardHeight: snapshot.keyboardHeight,
  })
  const room = Math.max(0, band.bottom - band.top)
  const cardHeight = Math.min(snapshot.cardHeight, room)
  return {
    top: keepKeyboardPopupTop({
      openScreenHeight: snapshot.screenHeight,
      openWindowHeight: snapshot.windowHeight,
      openKeyboardHeight: snapshot.keyboardHeight,
      openInsetTop: snapshot.insetTop,
      openInsetBottom: snapshot.insetBottom,
      cardHeight,
      windowHeight: snapshot.windowHeight,
      insetTop: snapshot.insetTop,
      insetBottom: snapshot.insetBottom,
    }),
    cardHeight,
    windowHeight: snapshot.windowHeight,
  }
}

/**
 * Shift a locked top only as far as a shorter window requires.
 * A taller window leaves the top where it was.
 */
export function clampLockedPopupTop(input: {
  top: number
  cardHeight: number
  windowHeight: number
  insetTop: number
  insetBottom: number
}): number {
  const minTop = input.insetTop + OVERLAY_EDGE
  const maxBottom = input.windowHeight - input.insetBottom - OVERLAY_EDGE
  const room = Math.max(0, maxBottom - minTop)
  const visible = Math.min(Math.max(0, input.cardHeight), room)
  const maxTop = minTop + Math.max(0, room - visible)
  return Math.min(Math.max(input.top, minTop), maxTop)
}

function applyPopupEvent(snapshot: PopupSnapshot, event: PopupEvent): PopupSnapshot {
  if (event.type === 'keyboard') {
    return { ...snapshot, keyboardHeight: event.height, keyboardKnown: true }
  }
  if (event.type === 'insets') {
    return { ...snapshot, insetTop: event.top, insetBottom: event.bottom, insetsKnown: true }
  }
  if (event.type === 'card') {
    return {
      ...snapshot,
      cardHeight: event.height,
      cardKnown: event.settled && event.height > 0,
    }
  }
  if (event.type === 'frame') {
    return { ...snapshot, frameY: event.y, frameKnown: true }
  }
  return {
    ...snapshot,
    windowHeight: event.height,
    restingWindowHeight: event.restingWindowHeight ?? snapshot.restingWindowHeight,
    windowSettled: event.settled,
  }
}

function lockPopup(snapshot: PopupSnapshot): PopupLock {
  if (!popupReady(snapshot)) {
    return { snapshot, locked: false, top: 0, originTop: 0, cardHeight: 0, placedWindowHeight: 0 }
  }
  const placed = placePopup(snapshot)
  return {
    snapshot,
    locked: true,
    top: placed.top,
    originTop: placed.top,
    cardHeight: placed.cardHeight,
    placedWindowHeight: placed.windowHeight,
  }
}

export function beginPopup(snapshot: PopupSnapshot): PopupLock {
  return lockPopup(snapshot)
}

/**
 * One measurement or a later change.
 * Before the sheet is locked, the new value is part of the position.
 * After it is locked, keyboard, inset, card, and frame events do nothing.
 * A window event only clamps the locked top.
 */
export function stepPopup(state: PopupLock, event: PopupEvent): PopupLock {
  if (state.locked) {
    if (event.type !== 'window') return state
    const snapshot = applyPopupEvent(state.snapshot, event)
    return {
      ...state,
      snapshot,
      top: clampLockedPopupTop({
        top: state.originTop,
        cardHeight: state.cardHeight,
        windowHeight: event.height,
        insetTop: state.snapshot.insetTop,
        insetBottom: state.snapshot.insetBottom,
      }),
    }
  }
  return lockPopup(applyPopupEvent(state.snapshot, event))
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
