import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { useIsFocused, useNavigation } from '@react-navigation/native'
import { getKeyboardInset, subscribeKeyboardInset } from './keyboardInsets'
import {
  fieldToFocus,
  keyboardTabKind,
  type KeyboardTabKind,
} from './keyboardTab'

type TransitionEvent = { data?: { closing?: boolean } }

type StackTransition = {
  addListener(
    type: 'transitionStart' | 'transitionEnd',
    callback: (event: TransitionEvent) => void,
  ): () => void
}

/**
 * True on the first paint and while a stack transition is running.
 * If the open transition already finished before this effect subscribed,
 * the next frame clears it. There is no timer.
 */
export function useScreenTransitioning(): boolean {
  const navigation = useNavigation() as StackTransition
  const [transitioning, setTransitioning] = useState(true)

  useEffect(() => {
    let sawMotion = false
    const start = navigation.addListener('transitionStart', () => {
      sawMotion = true
      setTransitioning(true)
    })
    const end = navigation.addListener('transitionEnd', event => {
      sawMotion = true
      setTransitioning(Boolean(event?.data?.closing))
    })
    const frame = requestAnimationFrame(() => {
      if (sawMotion) return
      setTransitioning(false)
    })
    return () => {
      start()
      end()
      cancelAnimationFrame(frame)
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
