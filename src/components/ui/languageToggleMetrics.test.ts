import assert from 'node:assert/strict';
import {
  ADD_MISSING_WORD_PADDING_H,
  fitLanguageToggleChips,
  languageToggleRowHeight,
} from './languageToggleMetrics.ts';

/** Advance widths from the app's Inter SemiBold and Plus Jakarta Medium files. */
const BUTTON = { 1: 115.84, 1.15: 133.22, 1.3: 150.6 };
const GERMAN = { 1: 53.89, 1.15: 61.97, 1.3: 70.05 };
const FRENCH = { 1: 46.34, 1.15: 53.29, 1.3: 60.24 };
const SPANISH = { 1: 53.17, 1.15: 61.15, 1.3: 69.12 };
const ENGLISH = { 1: 47.74, 1.15: 54.9, 1.3: 62.06 };

const ROW_MARGIN = 32;
const ROW_GAP = 8;

function place(screen: number, scale: 1 | 1.15 | 1.3, language: number) {
  const inner = screen - ROW_MARGIN;
  const button = BUTTON[scale] + ADD_MISSING_WORD_PADDING_H * 2;
  const slot = inner - button - ROW_GAP;
  const chips = fitLanguageToggleChips(slot, language, ENGLISH[scale]);
  const height = languageToggleRowHeight(scale);
  return { inner, button, slot, chips, height };
}

assert.equal(languageToggleRowHeight(1), 38);
assert.equal(languageToggleRowHeight(1.15), 41);
assert.equal(languageToggleRowHeight(1.3), 44);
assert.equal(ADD_MISSING_WORD_PADDING_H, 14);

const cases = [
  [320, 1, GERMAN[1], 'German'],
  [320, 1, FRENCH[1], 'French'],
  [320, 1, SPANISH[1], 'Spanish'],
  [320, 1.15, GERMAN[1.15], 'German'],
  [320, 1.15, FRENCH[1.15], 'French'],
  [320, 1.15, SPANISH[1.15], 'Spanish'],
  [320, 1.3, GERMAN[1.3], 'German'],
  [320, 1.3, FRENCH[1.3], 'French'],
  [320, 1.3, SPANISH[1.3], 'Spanish'],
  [375, 1, GERMAN[1], 'German'],
  [375, 1.15, GERMAN[1.15], 'German'],
  [375, 1.3, GERMAN[1.3], 'German'],
  [375, 1.3, FRENCH[1.3], 'French'],
  [375, 1.3, SPANISH[1.3], 'Spanish'],
  [393, 1.3, GERMAN[1.3], 'German'],
] as const;

for (const [screen, scale, language, name] of cases) {
  const row = place(screen, scale, language);
  console.log(
    `${name} ${screen} @ ${scale}: height ${row.height}, button ${row.button.toFixed(1)}, slot ${row.slot.toFixed(1)}, chip pad ${row.chips.paddingHorizontal}, gap ${row.chips.gap}, fits ${row.chips.fits}`,
  );
}

assert.equal(place(320, 1, GERMAN[1]).chips.fits, true);
assert.equal(place(320, 1, GERMAN[1]).chips.paddingHorizontal, 6);
assert.equal(place(320, 1.15, GERMAN[1.15]).chips.fits, false);
assert.equal(place(320, 1.3, GERMAN[1.3]).chips.fits, false);
assert.equal(place(320, 1.3, FRENCH[1.3]).chips.fits, false);
assert.equal(place(320, 1.3, SPANISH[1.3]).chips.fits, false);
assert.equal(place(375, 1, GERMAN[1]).chips.fits, true);
assert.equal(place(375, 1, GERMAN[1]).chips.paddingHorizontal, 6);
assert.equal(place(375, 1.15, GERMAN[1.15]).chips.fits, true);
assert.equal(place(375, 1.3, GERMAN[1.3]).chips.fits, true);
assert.equal(place(375, 1.3, GERMAN[1.3]).chips.paddingHorizontal, 3);
assert.equal(place(393, 1.3, GERMAN[1.3]).chips.fits, true);
assert.equal(place(393, 1.3, GERMAN[1.3]).chips.paddingHorizontal, 6);

console.log('language toggle metrics ok');
