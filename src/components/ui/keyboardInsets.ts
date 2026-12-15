import {
  AppState,
  Dimensions,
  Keyboard,
  Platform,
  TextInput,
  type KeyboardEvent,
} from 'react-native'
import { keyboardMotionStep, type KeyboardMotionEvent } from './keyboardTab'

/**
 * Taller of the two iPhone keyboards this app meets (with the suggestion bar).
 * Used only when a field is focused, or the keyboard is reported visible, and
 * no measured height is available yet. 336 keeps buttons above both 291 and 336.
 */
export const FALLBACK_KEYBOARD_HEIGHT = 336

type Snapshot = { height: number; visible: boolean; measured: boolean }

let snapshot: Snapshot = { height: 0, visible: false, measured: false }
let lastMeasured = 0
/** Tallest window height seen while the keyboard was down. */
let restingWindowHeight = 0

export function noteRestingWindowHeight(height: number) {
  if (height > restingWindowHeight) restingWindowHeight = height
}

export function getRestingWindowHeight(): number {
  return restingWindowHeight
}
const listeners = new Set<() => void>()
let started = false

function publish(next: Snapshot) {
  if (
    next.height === snapshot.height &&
    next.visible === snapshot.visible &&
    next.measured === snapshot.measured
  ) {
    return
  }
  snapshot = next
  listeners.forEach(listener => listener())
}

export function getKeyboardInset(): Snapshot {
  return snapshot
}

export function subscribeKeyboardInset(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

function inputIsFocused(): boolean {
  try {
    return TextInput.State.currentlyFocusedInput() != null
  } catch {
    return false
  }
}

/** Points of the screen the keyboard covers, from its top to the bottom of the screen. */
export function keyboardHeightFromFrame(
  frame: { height: number; screenY: number } | null | undefined,
  screenHeight: number,
): number {
  if (!frame) return 0
  if (frame.screenY > 0) {
    const overlap = screenHeight - frame.screenY
    if (overlap <= 0) return 0
    return Math.round(overlap)
  }
  return frame.height > 0 ? Math.round(frame.height) : 0
}

/**
 * Read Keyboard.metrics() and Keyboard.isVisible() (React Native 0.81) and
 * publish that height. A focused field with no metrics keeps the last measured
 * height, or 336 if nothing has been measured yet.
 */
export function syncKeyboardInset() {
  const screenHeight = Dimensions.get('screen').height
  const metrics = Keyboard.metrics()
  const reportedVisible = Keyboard.isVisible()
  const focused = inputIsFocused()
  const measured = keyboardHeightFromFrame(metrics, screenHeight)
  if (measured > 0) {
    lastMeasured = measured
    publish({ height: measured, visible: true, measured: true })
    return
  }
  if (reportedVisible || focused) {
    publish({
      height: lastMeasured > 0 ? lastMeasured : FALLBACK_KEYBOARD_HEIGHT,
      visible: true,
      measured: lastMeasured > 0,
    })
    return
  }
  noteRestingWindowHeight(Dimensions.get('window').height)
  publish({ height: 0, visible: false, measured: lastMeasured > 0 })
}

function motionEvent(kind: 'show' | 'hide' | 'change', settle: boolean): KeyboardMotionEvent {
  if (kind === 'show') return settle ? 'didShow' : 'willShow'
  if (kind === 'hide') return settle ? 'didHide' : 'willHide'
  return 'change'
}

function onFrame(event: KeyboardEvent, kind: 'show' | 'hide' | 'change', settle: boolean) {
  const frameHeight = keyboardHeightFromFrame(event.endCoordinates, Dimensions.get('screen').height)
  const next = keyboardMotionStep({
    platform: Platform.OS === 'ios' ? 'ios' : 'android',
    event: motionEvent(kind, settle),
    settle,
    frameHeight,
    current: { height: snapshot.height, visible: snapshot.visible },
  })
  if (next.height > 0) lastMeasured = next.height
  if (next.height === 0 && snapshot.height > 0) {
    noteRestingWindowHeight(Dimensions.get('window').height)
  }
  publish({
    height: next.height,
    visible: next.visible,
    measured: next.height > 0 || lastMeasured > 0,
  })
}

/** Attach keyboard listeners once, as soon as this module is imported at app launch. */
export function startKeyboardInsetTracking() {
  const flag = globalThis as { __akuityKeyboardInset?: boolean }
  if (started || flag.__akuityKeyboardInset || Platform.OS === 'web') return
  started = true
  flag.__akuityKeyboardInset = true
  const names = [
    'keyboardWillShow',
    'keyboardDidShow',
    'keyboardWillHide',
    'keyboardDidHide',
    'keyboardWillChangeFrame',
    'keyboardDidChangeFrame',
  ] as const
  const kindOf = (name: (typeof names)[number]): 'show' | 'hide' | 'change' => {
    if (name === 'keyboardWillShow' || name === 'keyboardDidShow') return 'show'
    if (name === 'keyboardWillHide' || name === 'keyboardDidHide') return 'hide'
    return 'change'
  }
  for (const name of names) {
    const settle = name.startsWith('keyboardDid')
    const kind = kindOf(name)
    Keyboard.addListener(name, event => onFrame(event, kind, settle))
  }
  AppState.addEventListener('change', state => {
    if (state === 'active') syncKeyboardInset()
  })
  syncKeyboardInset()
}

startKeyboardInsetTracking()
