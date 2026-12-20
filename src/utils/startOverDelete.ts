/**
 * Start Over keeps added words unless the confirmation checkbox is shown and checked.
 * A failed or empty read hides the row, and the wipe leaves the store alone.
 */

export function startOverShowsAddedWordsRow(read: { ok: boolean; wordCount: number }): boolean {
  return read.ok && read.wordCount > 0;
}

export function startOverShouldClearAddedWords(showRow: boolean, checked: boolean): boolean {
  return showRow && checked;
}
