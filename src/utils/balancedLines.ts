/**
 * Balanced popup lines. The wording stays the same. A wrap prefers even line
 * lengths, and the last two words stay together so a short leftover is not
 * left alone on the last line.
 */

export function keepLastWordsTogether(text: string): string {
  const trimmed = text.trim();
  const split = trimmed.lastIndexOf(' ');
  if (split <= 0) return text;
  return `${trimmed.slice(0, split)}\u00A0${trimmed.slice(split + 1)}`;
}

function lineLength(words: readonly string[]): number {
  if (words.length === 0) return 0;
  return words.reduce((sum, word) => sum + word.length, 0) + words.length - 1;
}

function wrapAt(words: readonly string[], width: number): string[] {
  const lines: string[] = [];
  let current: string[] = [];
  for (const word of words) {
    const next = current.length === 0 ? [word] : [...current, word];
    if (current.length > 0 && lineLength(next) > width) {
      lines.push(current.join(' '));
      current = [word];
    } else {
      current = next;
    }
  }
  if (current.length > 0) lines.push(current.join(' '));
  return lines;
}

/** Break text into the given number of lines with lengths as even as the words allow. */
export function balancedLines(text: string, lineCount: number): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [''];
  if (lineCount <= 1 || words.length === 1) return [words.join(' ')];
  const targetLines = Math.min(lineCount, words.length);
  const longest = Math.max(...words.map(word => word.length));
  const total = lineLength(words);
  let low = longest;
  let high = total;
  let best = wrapAt(words, total);
  while (low <= high) {
    const mid = Math.floor((low + high) / 2);
    const lines = wrapAt(words, mid);
    if (lines.length <= targetLines) {
      best = lines;
      high = mid - 1;
    } else {
      low = mid + 1;
    }
  }
  return best;
}

export function balancedPopupText(text: string, lineCount: number): string {
  if (!text) return text;
  if (lineCount <= 1) return keepLastWordsTogether(text);
  return balancedLines(text, lineCount).join('\n');
}
