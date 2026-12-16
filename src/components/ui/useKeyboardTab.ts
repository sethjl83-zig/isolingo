import { useCallback, useRef, useSyncExternalStore } from 'react'
import { useIsFocused } from '@react-navigation/native'
import { getKeyboardInset, subscribeKeyboardInset } from './keyboardInsets'
import {
  fieldToFocus,
  keyboardTabKind,
  type KeyboardTabKind,
} from './keyboardTab'

export function useKeyboardTab(input: {
  restoreEnabled: boolean
  popupOpen: boolean
  hasVisibleField: boolean
}): KeyboardTabKind {
  const keyboard = useSyncExternalStore(subscribeKeyboardInset, getKeyboardInset, getKeyboardInset)
  const screenFocused = useIsFocused()
  return keyboardTabKind({
    restoreEnabled: input.restoreEnabled,
    keyboardVisible: keyboard.visible,
    popupOpen: input.popupOpen,
    transitioning: false,
    screenFocused,
    hasVisibleField: input.hasVisibleField,
  })
}

type RestorableField = {
  id: string
  visible: boolean
  focus: () => void
}

/** Remembers the last focused field on this screen and focuses it again. */
export function useFieldRestore(fields: RestorableField[]) {
  const lastFocusedId = useRef<string | null>(null)
  const fieldsRef = useRef(fields)
  fieldsRef.current = fields

  const note = useCallback((id: string) => {
    lastFocusedId.current = id
  }, [])

  const show = useCallback(() => {
    const current = fieldsRef.current
    const id = fieldToFocus(
      lastFocusedId.current,
      current.map(field => ({ id: field.id, visible: field.visible })),
    )
    if (id == null) return
    current.find(field => field.id === id)?.focus()
  }, [])

  return { note, show }
}
