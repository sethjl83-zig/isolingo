import assert from 'node:assert/strict'
import {
  TOPIC_ADDED_MESSAGE,
  TOPIC_ADDED_PAUSE_MS,
  topicAddFollowUp,
  topicsStillToAdd,
} from './availableTopics.ts'

const topics = [
  { key: '__basic_words__' },
  { key: 'people' },
  { key: 'food' },
  { key: 'animals' },
]

const rows: {
  language: 'de' | 'fr' | 'es'
  pools: { language: string; createdVia: string; topicKey?: string | null; name?: string }[]
  keep?: string | null
  keys: string[]
}[] = [
  {
    language: 'de',
    pools: [{ language: 'de', createdVia: 'curated', topicKey: 'people', name: 'Renamed people' }],
    keys: ['__basic_words__', 'food', 'animals'],
  },
  {
    language: 'fr',
    pools: [{ language: 'de', createdVia: 'curated', topicKey: 'people' }],
    keys: ['__basic_words__', 'people', 'food', 'animals'],
  },
  {
    language: 'es',
    pools: [
      { language: 'es', createdVia: 'curated', topicKey: '__basic_words__' },
      { language: 'es', createdVia: 'curated', topicKey: 'food' },
    ],
    keys: ['people', 'animals'],
  },
  {
    language: 'de',
    pools: [{ language: 'de', createdVia: 'custom', topicKey: 'people', name: 'people' }],
    keys: ['__basic_words__', 'people', 'food', 'animals'],
  },
  {
    language: 'fr',
    pools: [{ language: 'fr', createdVia: 'curated', topicKey: null, name: 'People' }],
    keys: ['__basic_words__', 'people', 'food', 'animals'],
  },
  {
    language: 'es',
    pools: [],
    keys: ['__basic_words__', 'people', 'food', 'animals'],
  },
  {
    language: 'de',
    pools: topics.map(topic => ({ language: 'de', createdVia: 'curated' as const, topicKey: topic.key })),
    keys: [],
  },
  {
    language: 'de',
    pools: [{ language: 'de', createdVia: 'curated', topicKey: 'food' }],
    keep: 'food',
    keys: ['__basic_words__', 'people', 'food', 'animals'],
  },
]

console.log('language | added keys | still shown')
for (const row of rows) {
  const shown = topicsStillToAdd(topics, row.pools, row.language, row.keep)
  assert.deepEqual(shown.map(topic => topic.key), row.keys)
  console.log(`${row.language} | ${row.pools.map(pool => pool.topicKey ?? '(none)').join(', ') || '(none)'} | ${row.keys.join(', ') || '(every topic added)'}`)
}

const removed = topicsStillToAdd(
  topics,
  [{ language: 'de', createdVia: 'curated', topicKey: 'animals' }],
  'de',
)
assert.equal(removed.some(topic => topic.key === 'people'), true)

assert.equal(TOPIC_ADDED_PAUSE_MS, 800)
assert.equal(TOPIC_ADDED_MESSAGE, 'Topic added.')
assert.equal(topicAddFollowUp({ saved: true, backDuringPause: false }), 'banner-then-leave')
assert.equal(topicAddFollowUp({ saved: true, backDuringPause: true }), 'leave-now')
assert.equal(topicAddFollowUp({ saved: false, backDuringPause: false }), 'stay')
assert.equal(topicAddFollowUp({ saved: false, backDuringPause: true }), 'stay')

console.log('topic add: saved waits, back leaves, failure stays')
