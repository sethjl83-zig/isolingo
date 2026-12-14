import assert from 'node:assert/strict'
import { fieldToFocus, keyboardTabKind, type KeyboardTabInput } from './keyboardTab.ts'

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
    case: 'screen transitioning, keyboard down',
    patch: { transitioning: true },
    lastFocusedId: null,
    fieldList: fields,
    tab: 'hidden',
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
