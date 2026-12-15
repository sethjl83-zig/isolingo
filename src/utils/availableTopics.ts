/**
 * Study a Topic offers a topic only when this language has no curated list
 * stored under that topic key. Names are not compared.
 */

export type TopicListEntry = { key: string }

export type TopicPoolRef = {
  language: string
  createdVia: string
  topicKey?: string | null
}

export function topicsStillToAdd<T extends TopicListEntry>(
  entries: readonly T[],
  pools: readonly TopicPoolRef[],
  language: string,
  keepKey?: string | null,
): T[] {
  const added = new Set<string>()
  for (const pool of pools) {
    if (pool.language !== language) continue
    if (pool.createdVia !== 'curated') continue
    if (!pool.topicKey || pool.topicKey === keepKey) continue
    added.add(pool.topicKey)
  }
  return entries.filter(entry => !added.has(entry.key))
}

/** How long Study a Topic stays up after a topic is saved, so the banner can be read. */
export const TOPIC_ADDED_PAUSE_MS = 800

export const TOPIC_ADDED_MESSAGE = 'Topic added.'

export type TopicAddFollowUp = 'banner-then-leave' | 'leave-now' | 'stay'

/**
 * A saved topic shows the banner, then leaves after the pause.
 * Back during that pause leaves immediately. The list is already saved, and
 * the delayed leave is cancelled so it cannot run again.
 * A failed add stays on the screen with no banner.
 */
export function topicAddFollowUp(input: { saved: boolean; backDuringPause: boolean }): TopicAddFollowUp {
  if (!input.saved) return 'stay'
  if (input.backDuringPause) return 'leave-now'
  return 'banner-then-leave'
}
