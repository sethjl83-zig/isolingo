/**
 * Which keyboard tab to draw, and which text field a tap should focus.
 * One result only: the down chevron, the up chevron, or neither.
 */

export type KeyboardTabKind = 'collapse' | 'raise' | 'hidden'

export type KeyboardTabInput = {
  /** This screen opted into the up-chevron. Other screens leave it off. */
  restoreEnabled: boolean
  keyboardVisible: boolean
  popupOpen: boolean
  /**
   * Ignored for the up chevron. A stack appear event can land long after the
   * screen is already on screen, so this flag must not keep the tab hidden.
   */
  transitioning: boolean
  /** The screen is the focused one in the stack. */
  screenFocused: boolean
  hasVisibleField: boolean
}

export function keyboardTabKind(input: KeyboardTabInput): KeyboardTabKind {
  if (input.keyboardVisible) return 'collapse'
  if (!input.restoreEnabled) return 'hidden'
  if (!input.screenFocused || input.popupOpen || !input.hasVisibleField) return 'hidden'
  return 'raise'
}

export type KeyboardMotionEvent = 'willShow' | 'didShow' | 'willHide' | 'didHide' | 'change'

export type KeyboardMotionSnapshot = {
  height: number
  /** Drives the chevron. The height can still be up while this is already false. */
  visible: boolean
}

/**
 * Next keyboard snapshot.
 * iOS flips the chevron at willShow and willHide. The height stays through
 * willHide so the tab keeps riding the close, and drops on didHide.
 * Android does not emit will-events. A willHide is ignored. didShow and
 * didHide are the flips.
 */
export function keyboardMotionStep(input: {
  platform: 'ios' | 'android'
  event: KeyboardMotionEvent
  /** True for keyboardDid* . will* must not drop the height. */
  settle: boolean
  frameHeight: number
  current: KeyboardMotionSnapshot
}): KeyboardMotionSnapshot {
  const { platform, event, settle, frameHeight, current } = input
  if ((event === 'willShow' || event === 'willHide') && platform !== 'ios') return current
  if (frameHeight > 0 && event !== 'willHide' && event !== 'didHide') {
    return { height: frameHeight, visible: true }
  }
  if (event === 'willHide') {
    return { height: current.height, visible: false }
  }
  if (event === 'didHide' || (settle && frameHeight <= 0 && event === 'change')) {
    return { height: 0, visible: false }
  }
  return current
}

export type TransitionGate = {
  transitioning: boolean
  sawMotion: boolean
}

/** Hidden on the first paint, then cleared by the open-transition end or the next frame. */
export const TRANSITION_GATE_MOUNT: TransitionGate = { transitioning: true, sawMotion: false }

/**
 * The up-chevron gate. A frame with no transition event shows the tab.
 * There is no timer. A start, or an end while this screen is leaving, hides it.
 */
export function reduceScreenTransition(
  state: TransitionGate,
  event: 'frame' | 'start' | 'end',
  closing = false,
): TransitionGate {
  if (event === 'start') return { transitioning: true, sawMotion: true }
  if (event === 'end') return { transitioning: closing, sawMotion: true }
  if (state.sawMotion) return state
  return { transitioning: false, sawMotion: false }
}

export type FieldChoice = {
  id: string
  visible: boolean
}

/**
 * Last field that is still on screen, otherwise the first visible field.
 * Null when nothing is on screen. A null last id means nothing has been focused yet.
 */
export function fieldToFocus(lastFocusedId: string | null, fields: FieldChoice[]): string | null {
  const visible = fields.filter(field => field.visible)
  if (visible.length === 0) return null
  if (lastFocusedId != null && visible.some(field => field.id === lastFocusedId)) {
    return lastFocusedId
  }
  return visible[0].id
}
