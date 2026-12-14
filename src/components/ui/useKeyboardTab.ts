import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useIsFocused, useNavigation } from '@react-navigation/native'
import { getKeyboardInset, subscribeKeyboardInset } from './keyboardInsets'
import {
  fieldToFocus,
  keyboardTabKind,
  type KeyboardTabKind,
} from './keyboardTab'

type StackTransition = {
  addListener(type: 'transitionStart' | 'transitionEnd', callback: () => void): () => void
}

/** True from the first paint until the stack transition ends, and again while leaving. */
export function useScreenTransitioning(): boolean {
  const navigation = useNavigation() as StackTransition
  const [transitioning, setTransitioning] = useState(true)

  useEffect(() => {
    let pending = true
    const start = navigation.addListener('transitionStart', () => {
      pending = false
      setTransitioning(true)
    })
    const end = navigation.addListener('transitionEnd', () => {
      pending = false
      setTransitioning(false)
    })
    const fallback = setTimeout(() => {
      if (pending) setTransitioning(false)
    }, 700)
    return () => {
      start()
      end()
      clearTimeout(fallback)
    }
  }, [navigation])

  return transitioning
}

export function useKeyboardTab(input: {
  restoreEnabled: boolean
  popupOpen: boolean
  hasVisibleField: boolean
}): KeyboardTabKind {
  const keyboard = useSyncExternalStore(subscribeKeyboardInset, getKeyboardInset, getKeyboardInset)
  const screenFocused = useIsFocused()
  const transitioning = useScreenTransitioning()
  return keyboardTabKind({
    restoreEnabled: input.restoreEnabled,
    keyboardVisible: keyboard.visible,
    popupOpen: input.popupOpen,
    transitioning,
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
