import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  TRANSITION_GATE_MOUNT,
  fieldToFocus,
  keyboardMotionStep,
  keyboardTabKind,
  reduceScreenTransition,
  type KeyboardMotionEvent,
  type KeyboardTabInput,
} from './keyboardTab.ts'

const settled: KeyboardTabInput = {
  restoreEnabled: true,
  keyboardVisible: false,
  popupOpen: false,
  transitioning: false,
  screenFocused: true,
  hasVisibleField: true,
}

const fields = [
  { id: 'lemma', visible: true },
  { id: 'english', visible: true },
  { id: 'plural', visible: true },
]

type Row = {
  case: string
  patch: Partial<KeyboardTabInput>
  lastFocusedId: string | null
  fieldList: { id: string; visible: boolean }[]
  tab: 'collapse' | 'raise' | 'hidden'
  chosen: string | null
}

const rows: Row[] = [
  {
    case: 'keyboard up',
    patch: { keyboardVisible: true },
    lastFocusedId: 'english',
    fieldList: fields,
    tab: 'collapse',
    chosen: 'english',
  },
  {
    case: 'keyboard down',
    patch: {},
    lastFocusedId: 'english',
    fieldList: fields,
    tab: 'raise',
    chosen: 'english',
  },
  {
    case: 'keyboard down, no field focused yet',
    patch: {},
    lastFocusedId: null,
    fieldList: fields,
    tab: 'raise',
    chosen: 'lemma',
  },
  {
    case: 'last-focused field chosen',
    patch: {},
    lastFocusedId: 'plural',
    fieldList: fields,
    tab: 'raise',
    chosen: 'plural',
  },
  {
    case: 'last-focused field hidden, first field used',
    patch: {},
    lastFocusedId: 'plural',
    fieldList: [
      { id: 'lemma', visible: true },
      { id: 'english', visible: true },
      { id: 'plural', visible: false },
    ],
    tab: 'raise',
    chosen: 'lemma',
  },
  {
    case: 'popup open, keyboard down',
    patch: { popupOpen: true },
    lastFocusedId: 'english',
    fieldList: fields,
    tab: 'hidden',
    chosen: 'english',
  },
  {
    case: 'popup open, keyboard up',
    patch: { popupOpen: true, keyboardVisible: true },
    lastFocusedId: 'english',
    fieldList: fields,
    tab: 'collapse',
    chosen: 'english',
  },
  {
    case: 'first open, keyboard store initial, no transition end, field not measured',
    patch: { keyboardVisible: false, transitioning: true, screenFocused: true, popupOpen: false, hasVisibleField: true },
    lastFocusedId: null,
    fieldList: fields,
    tab: 'raise',
    chosen: 'lemma',
  },
  {
    case: 'transition flag still set, keyboard down',
    patch: { transitioning: true },
    lastFocusedId: null,
    fieldList: fields,
    tab: 'raise',
    chosen: 'lemma',
  },
  {
    case: 'screen transitioning, keyboard up',
    patch: { transitioning: true, keyboardVisible: true },
    lastFocusedId: 'lemma',
    fieldList: fields,
    tab: 'collapse',
    chosen: 'lemma',
  },
  {
    case: 'screen not focused',
    patch: { screenFocused: false },
    lastFocusedId: 'english',
    fieldList: fields,
    tab: 'hidden',
    chosen: 'english',
  },
  {
    case: 'no text field visible',
    patch: { hasVisibleField: false },
    lastFocusedId: null,
    fieldList: fields.map(field => ({ ...field, visible: false })),
    tab: 'hidden',
    chosen: null,
  },
  {
    case: 'no text field visible, keyboard up',
    patch: { hasVisibleField: false, keyboardVisible: true },
    lastFocusedId: null,
    fieldList: [],
    tab: 'collapse',
    chosen: null,
  },
  {
    case: 'restore off, keyboard down',
    patch: { restoreEnabled: false },
    lastFocusedId: null,
    fieldList: fields,
    tab: 'hidden',
    chosen: 'lemma',
  },
  {
    case: 'restore off, keyboard up',
    patch: { restoreEnabled: false, keyboardVisible: true },
    lastFocusedId: 'search',
    fieldList: [{ id: 'search', visible: true }],
    tab: 'collapse',
    chosen: 'search',
  },
]

const table = rows.map(row => {
  const input = { ...settled, ...row.patch }
  const tab = keyboardTabKind(input)
  const chosen = fieldToFocus(row.lastFocusedId, row.fieldList)
  assert.equal(tab, row.tab, row.case)
  assert.equal(chosen, row.chosen, `${row.case} focus`)
  if (input.keyboardVisible) assert.notEqual(tab, 'raise', `${row.case} must not raise`)
  else assert.notEqual(tab, 'collapse', `${row.case} must not collapse`)
  assert.ok(tab === 'collapse' || tab === 'raise' || tab === 'hidden')
  const shown = [tab === 'collapse', tab === 'raise'].filter(Boolean).length
  assert.ok(shown <= 1, `${row.case} shows both chevrons`)
  return {
    case: row.case,
    keyboard: input.keyboardVisible ? 'up' : 'down',
    popup: input.popupOpen ? 'open' : 'closed',
    transitioning: input.transitioning ? 'yes' : 'no',
    screenFocused: input.screenFocused ? 'yes' : 'no',
    fieldVisible: input.hasVisibleField ? 'yes' : 'no',
    restore: input.restoreEnabled ? 'yes' : 'no',
    lastFocused: row.lastFocusedId ?? '(none)',
    tab,
    chosen: chosen ?? '(none)',
  }
})

console.table(table)
console.log(`keyboard tab cases: ${table.length}`)

const up = { height: 291, visible: true }
const down = { height: 0, visible: false }

type MotionRow = {
  platform: 'ios' | 'android'
  event: KeyboardMotionEvent
  settle: boolean
  frameHeight: number
  from: 'up' | 'down'
  height: number
  visible: boolean
  chevron: 'down' | 'up'
}

const motionRows: MotionRow[] = [
  { platform: 'ios', event: 'willShow', settle: false, frameHeight: 291, from: 'down', height: 291, visible: true, chevron: 'down' },
  { platform: 'ios', event: 'didShow', settle: true, frameHeight: 291, from: 'down', height: 291, visible: true, chevron: 'down' },
  { platform: 'ios', event: 'willHide', settle: false, frameHeight: 0, from: 'up', height: 291, visible: false, chevron: 'up' },
  { platform: 'ios', event: 'didHide', settle: true, frameHeight: 0, from: 'up', height: 0, visible: false, chevron: 'up' },
  { platform: 'android', event: 'willShow', settle: false, frameHeight: 240, from: 'down', height: 0, visible: false, chevron: 'up' },
  { platform: 'android', event: 'didShow', settle: true, frameHeight: 240, from: 'down', height: 240, visible: true, chevron: 'down' },
  { platform: 'android', event: 'willHide', settle: false, frameHeight: 0, from: 'up', height: 291, visible: true, chevron: 'down' },
  { platform: 'android', event: 'didHide', settle: true, frameHeight: 0, from: 'up', height: 0, visible: false, chevron: 'up' },
]

console.log('platform | event | height | chevron')
for (const row of motionRows) {
  const next = keyboardMotionStep({
    platform: row.platform,
    event: row.event,
    settle: row.settle,
    frameHeight: row.frameHeight,
    current: row.from === 'up' ? up : down,
  })
  assert.equal(next.height, row.height, `${row.platform} ${row.event} height`)
  assert.equal(next.visible, row.visible, `${row.platform} ${row.event} visible`)
  const chevron = next.visible ? 'down' : 'up'
  assert.equal(chevron, row.chevron, `${row.platform} ${row.event} chevron`)
  console.log(`${row.platform} | ${row.event} | ${next.height} | ${chevron}`)
}

let gate = TRANSITION_GATE_MOUNT
assert.equal(gate.transitioning, true)
gate = reduceScreenTransition(gate, 'frame')
assert.equal(gate.transitioning, false, 'a missed transition clears on the next frame')

gate = reduceScreenTransition(TRANSITION_GATE_MOUNT, 'start')
assert.equal(gate.transitioning, true)
gate = reduceScreenTransition(gate, 'frame')
assert.equal(gate.transitioning, true, 'a running slide stays hidden')
gate = reduceScreenTransition(gate, 'end', false)
assert.equal(gate.transitioning, false, 'open transition end shows the tab')

gate = reduceScreenTransition({ transitioning: false, sawMotion: true }, 'start')
gate = reduceScreenTransition(gate, 'end', true)
assert.equal(gate.transitioning, true, 'leaving keeps the tab hidden')

const here = path.dirname(fileURLToPath(import.meta.url))
const hookSource = fs.readFileSync(path.join(here, 'useKeyboardTab.ts'), 'utf8')
assert.equal(hookSource.includes('700'), false)
assert.equal(hookSource.includes('setTimeout'), false)
assert.equal(hookSource.includes('useScreenTransitioning'), false)
assert.equal(hookSource.includes('InteractionManager'), false)
assert.equal(hookSource.includes('onLayout'), false)
const insetSource = fs.readFileSync(path.join(here, 'keyboardInsets.ts'), 'utf8')
assert.equal(insetSource.includes('{ height: 0, visible: false, measured: false }'), true)

const appDir = path.join(here, '..', '..', '..', 'app')
for (const screen of ['build-your-own.tsx', 'add-word.tsx', 'vocab-bank.tsx']) {
  const source = fs.readFileSync(path.join(appDir, screen), 'utf8')
  assert.equal(source.includes('hasVisibleField: true'), true, screen)
}

const shownAfterOpen = keyboardTabKind({ ...settled, transitioning: false })
const shownWhileFlagSet = keyboardTabKind({ ...settled, transitioning: true })
const hiddenForPopup = keyboardTabKind({ ...settled, transitioning: false, popupOpen: true })
const hiddenUnfocused = keyboardTabKind({ ...settled, transitioning: false, screenFocused: false })
assert.equal(shownAfterOpen, 'raise')
assert.equal(shownWhileFlagSet, 'raise')
assert.equal(hiddenForPopup, 'hidden')
assert.equal(hiddenUnfocused, 'hidden')

console.log('up chevron: first open shows, popup hides, unfocused hides, transition flag ignored')
