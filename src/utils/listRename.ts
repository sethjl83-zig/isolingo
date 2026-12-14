/**
 * Rename rules for a list the user built.
 * Creation trims the ends and caps the field at 60 characters. This uses those
 * same rules. A duplicate is another of this user's lists, compared after trim,
 * case-insensitive, excluding the list being renamed.
 */

export const LIST_NAME_MAX_LENGTH = 60

export type ListRenameResult =
  | { ok: true; kind: 'unchanged' }
  | { ok: true; kind: 'rename'; name: string }
  | { ok: false; kind: 'empty' }
  | { ok: false; kind: 'tooLong' }
  | { ok: false; kind: 'duplicate' }

/** Curated lists are built in. Only a list the user built shows the pencil. */
export function showsRenamePencil(createdVia: string): boolean {
  return createdVia === 'custom'
}

export function checkListRename(
  draft: string,
  currentName: string,
  otherNames: readonly string[],
): ListRenameResult {
  const trimmed = draft.trim()
  if (trimmed.length === 0) return { ok: false, kind: 'empty' }
  if (trimmed.length > LIST_NAME_MAX_LENGTH) return { ok: false, kind: 'tooLong' }
  if (trimmed === currentName) return { ok: true, kind: 'unchanged' }
  const key = trimmed.toLowerCase()
  const taken = otherNames.some(name => name.trim().toLowerCase() === key)
  if (taken) return { ok: false, kind: 'duplicate' }
  return { ok: true, kind: 'rename', name: trimmed }
}

export type ListAttachment = {
  id: string
  name: string
  wordIds: readonly string[]
  topicKey: string | null
  pausedWordIds: readonly string[]
  createdVia: string
  deckKey: string
  statsKey: string
}

/** A new name leaves the id, words, topic, decks, and stats keys where they were. */
export function renameAttachment(list: ListAttachment, name: string): ListAttachment {
  return { ...list, name }
}
