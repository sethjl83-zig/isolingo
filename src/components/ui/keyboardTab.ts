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
  transitioning: boolean
  /** The screen is the focused one in the stack. */
  screenFocused: boolean
  hasVisibleField: boolean
}

export function keyboardTabKind(input: KeyboardTabInput): KeyboardTabKind {
  if (input.keyboardVisible) return 'collapse'
  if (!input.restoreEnabled) return 'hidden'
  if (!input.screenFocused || input.transitioning || input.popupOpen || !input.hasVisibleField) {
    return 'hidden'
  }
  return 'raise'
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
