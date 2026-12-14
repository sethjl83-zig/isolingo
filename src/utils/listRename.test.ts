import assert from 'node:assert/strict'
import { listDeckKey } from '../storage/listDecks.ts'
import {
  LIST_NAME_MAX_LENGTH,
  checkListRename,
  renameAttachment,
  showsRenamePencil,
  type ListAttachment,
  type ListRenameResult,
} from './listRename.ts'

const OTHERS = ['Animals', 'Food', 'My Trip']

type Row = {
  case: string
  draft: string
  current: string
  others: readonly string[]
  createdVia: string
  result: ListRenameResult['kind']
  savedName?: string
  pencil: boolean
}

const rows: Row[] = [
  {
    case: 'rename success',
    draft: 'Holiday',
    current: 'My Trip',
    others: OTHERS.filter(name => name !== 'My Trip'),
    createdVia: 'custom',
    result: 'rename',
    savedName: 'Holiday',
    pencil: true,
  },
  {
    case: 'empty name blocked',
    draft: '',
    current: 'My Trip',
    others: OTHERS,
    createdVia: 'custom',
    result: 'empty',
    pencil: true,
  },
  {
    case: 'spaces only blocked',
    draft: '   ',
    current: 'My Trip',
    others: OTHERS,
    createdVia: 'custom',
    result: 'empty',
    pencil: true,
  },
  {
    case: 'duplicate name blocked',
    draft: 'Animals',
    current: 'My Trip',
    others: OTHERS,
    createdVia: 'custom',
    result: 'duplicate',
    pencil: true,
  },
  {
    case: 'duplicate different case',
    draft: 'aNiMaLs',
    current: 'My Trip',
    others: OTHERS,
    createdVia: 'custom',
    result: 'duplicate',
    pencil: true,
  },
  {
    case: 'duplicate extra spaces',
    draft: '  animals  ',
    current: 'My Trip',
    others: OTHERS,
    createdVia: 'custom',
    result: 'duplicate',
    pencil: true,
  },
  {
    case: 'same name closes',
    draft: 'My Trip',
    current: 'My Trip',
    others: OTHERS,
    createdVia: 'custom',
    result: 'unchanged',
    pencil: true,
  },
  {
    case: 'same name with extra spaces closes',
    draft: '  My Trip  ',
    current: 'My Trip',
    others: OTHERS,
    createdVia: 'custom',
    result: 'unchanged',
    pencil: true,
  },
  {
    case: 'own name different case is a rename',
    draft: 'my trip',
    current: 'My Trip',
    others: ['Animals'],
    createdVia: 'custom',
    result: 'rename',
    savedName: 'my trip',
    pencil: true,
  },
  {
    case: 'ends trimmed, spaces inside kept',
    draft: '  My  Trip  ',
    current: 'My Trip',
    others: ['Animals'],
    createdVia: 'custom',
    result: 'rename',
    savedName: 'My  Trip',
    pencil: true,
  },
  {
    case: 'over the creation max length blocked',
    draft: 'x'.repeat(LIST_NAME_MAX_LENGTH + 1),
    current: 'My Trip',
    others: [],
    createdVia: 'custom',
    result: 'tooLong',
    pencil: true,
  },
  {
    case: 'curated list shows no pencil',
    draft: 'Holiday',
    current: 'Animals',
    others: [],
    createdVia: 'curated',
    result: 'rename',
    savedName: 'Holiday',
    pencil: false,
  },
]

assert.equal(LIST_NAME_MAX_LENGTH, 60)

const table = rows.map(row => {
  const check = checkListRename(row.draft, row.current, row.others)
  assert.equal(check.kind, row.result, row.case)
  assert.equal(showsRenamePencil(row.createdVia), row.pencil, `${row.case} pencil`)
  if (check.ok && check.kind === 'rename') {
    assert.equal(check.name, row.savedName, `${row.case} saved name`)
  }
  if (check.kind === 'unchanged' || check.kind === 'duplicate' || check.kind === 'empty') {
    assert.notEqual(check.kind, 'rename')
  }
  const saveEnabled = check.ok
  return {
    case: row.case,
    draft: row.draft.length > 24 ? `${row.draft.slice(0, 12)}…(${row.draft.length})` : JSON.stringify(row.draft),
    result: check.kind,
    saveEnabled: saveEnabled ? 'yes' : 'no',
    message: check.kind === 'duplicate' ? 'You already have a list with that name.' : '',
    pencil: row.pencil ? 'shown' : 'hidden',
    savedName: check.ok && check.kind === 'rename' ? check.name : check.kind === 'unchanged' ? '(close, no write)' : '',
  }
})

const before: ListAttachment = {
  id: 'pool_custom_1',
  name: 'My Trip',
  wordIds: ['de_hund', 'de_katze'],
  topicKey: null,
  pausedWordIds: ['de_katze'],
  createdVia: 'custom',
  deckKey: listDeckKey('de', 'general_vocab', 'pool_custom_1'),
  statsKey: '@isolingo/stats_de',
}

const renamed = renameAttachment(before, 'Holiday')
assert.equal(renamed.id, before.id)
assert.equal(renamed.name, 'Holiday')
assert.deepEqual(renamed.wordIds, before.wordIds)
assert.equal(renamed.topicKey, before.topicKey)
assert.deepEqual(renamed.pausedWordIds, before.pausedWordIds)
assert.equal(renamed.createdVia, before.createdVia)
assert.equal(renamed.deckKey, before.deckKey)
assert.equal(renamed.statsKey, before.statsKey)
assert.equal(renamed.deckKey.includes(before.id), true)
assert.equal(renamed.deckKey.includes('Holiday'), false)
assert.equal(renamed.deckKey.includes('My Trip'), false)
assert.equal(renamed.deckKey, 'de:pool_custom_1:general_vocab')
assert.equal(listDeckKey('de', 'gender', before.id), 'de:pool_custom_1:gender')

table.push({
  case: 'stats and saved deck stay on the id',
  draft: 'Holiday',
  result: 'rename',
  saveEnabled: 'yes',
  message: '',
  pencil: 'shown',
  savedName: `deck ${renamed.deckKey}; stats ${renamed.statsKey}; words ${renamed.wordIds.join(',')}`,
})

console.table(table)
console.log(`list rename cases: ${table.length}`)
