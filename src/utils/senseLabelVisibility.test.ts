import assert from 'node:assert/strict';
import { getMasterDataset } from '../data/index.ts';
import type { VocabItem } from '../types/vocab.ts';
import {
  sharesEnglishPromptWithAnother,
  sharesLemmaWithAnother,
  sharesSenseWithAnother,
} from './senseLabelVisibility.ts';

const NON_SENSE_LABELS = new Set([
  'noun', 'verb', 'adjective', 'adverb', 'pronoun', 'preposition', 'conjunction', 'article',
  'masculine', 'feminine', 'neuter',
]);

function usableSenseLabel(value: string | null | undefined): string | null {
  const trimmed = value?.trim() ?? '';
  if (!trimmed || NON_SENSE_LABELS.has(trimmed.toLowerCase())) return null;
  return trimmed;
}

function targetLabel(item: VocabItem, language: string, shared: boolean): string | null {
  return shared ? usableSenseLabel(item.senseLabel) : null;
}

function find(language: 'de' | 'fr' | 'es', id: string): VocabItem {
  const item = getMasterDataset(language).find(entry => entry.id === id);
  if (!item) throw new Error(`missing ${id}`);
  return item;
}

const laken = find('de', 'de_laken');
const blattPlant = find('de', 'de_blatt');
const blattPaper = find('de', 'de_blatt_papier');

assert.equal(targetLabel(laken, 'de', sharesLemmaWithAnother(laken, 'de')), null);
assert.equal(sharesSenseWithAnother(laken, 'de'), true);
assert.equal(targetLabel(blattPlant, 'de', sharesLemmaWithAnother(blattPlant, 'de')), 'plant');
assert.equal(targetLabel(blattPaper, 'de', sharesLemmaWithAnother(blattPaper, 'de')), 'paper');

function sharedLemmaExample(language: 'fr' | 'es'): { lemma: string; labels: string[] } {
  const items = getMasterDataset(language);
  const groups = new Map<string, VocabItem[]>();
  for (const item of items) {
    const key = item.lemma.trim().toLowerCase();
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  for (const group of groups.values()) {
    if (group.length < 2) continue;
    const labels = group.map(item => usableSenseLabel(item.senseLabel)).filter((label): label is string => !!label);
    if (labels.length >= 2 && new Set(labels).size >= 2) {
      return { lemma: group[0].lemma, labels };
    }
  }
  throw new Error(`no shared lemma with two labels in ${language}`);
}

function uniqueLemmaGlossClash(language: 'fr' | 'es'): VocabItem {
  const items = getMasterDataset(language);
  const found = items.find(item =>
    !sharesLemmaWithAnother(item, language) &&
    sharesSenseWithAnother(item, language) &&
    usableSenseLabel(item.senseLabel),
  );
  if (!found) throw new Error(`no unique lemma with a gloss clash in ${language}`);
  return found;
}

const frenchShared = sharedLemmaExample('fr');
const spanishShared = sharedLemmaExample('es');
const frenchUnique = uniqueLemmaGlossClash('fr');
const spanishUnique = uniqueLemmaGlossClash('es');

assert.ok(frenchShared.labels.length >= 2);
assert.ok(spanishShared.labels.length >= 2);
assert.equal(targetLabel(frenchUnique, 'fr', sharesLemmaWithAnother(frenchUnique, 'fr')), null);
assert.equal(targetLabel(spanishUnique, 'es', sharesLemmaWithAnother(spanishUnique, 'es')), null);
assert.equal(sharesSenseWithAnother(frenchUnique, 'fr'), true);
assert.equal(sharesSenseWithAnother(spanishUnique, 'es'), true);

const languages = ['de', 'fr', 'es'] as const;
const changedLemmas: Record<string, string[]> = {};
const counts: Record<string, { before: number; after: number; changed: number }> = {};
const englishCounts: Record<string, { before: number; after: number }> = {};

for (const language of languages) {
  const items = getMasterDataset(language);
  let before = 0;
  let after = 0;
  let english = 0;
  const lemmas: string[] = [];
  for (const item of items) {
    const oldShown = targetLabel(item, language, sharesSenseWithAnother(item, language));
    const newShown = targetLabel(item, language, sharesLemmaWithAnother(item, language));
    if (oldShown) before += 1;
    if (newShown) after += 1;
    if (oldShown && !newShown) lemmas.push(item.lemma);
    if (sharesEnglishPromptWithAnother(item, language) && usableSenseLabel(item.senseLabel)) {
      english += 1;
    }
  }
  changedLemmas[language] = lemmas;
  counts[language] = { before, after, changed: lemmas.length };
  englishCounts[language] = { before: english, after: english };
  assert.equal(englishCounts[language].before, englishCounts[language].after);
  assert.equal(before - after, lemmas.length);
}

console.log('language | target-to-English labels before | after | hidden');
for (const language of languages) {
  const row = counts[language];
  console.log(`${language} | ${row.before} | ${row.after} | ${row.changed}`);
  console.log(`  lemmas: ${changedLemmas[language].slice(0, 30).join(', ')}`);
}
console.log('language | English-to-target labels before | after');
for (const language of languages) {
  const row = englishCounts[language];
  console.log(`${language} | ${row.before} | ${row.after}`);
}
console.log(`French shared lemma: ${frenchShared.lemma} (${frenchShared.labels.join(', ')})`);
console.log(`Spanish shared lemma: ${spanishShared.lemma} (${spanishShared.labels.join(', ')})`);
console.log(`French unique gloss clash: ${frenchUnique.lemma} (${frenchUnique.senseLabel}) english "${frenchUnique.english}"`);
console.log(`Spanish unique gloss clash: ${spanishUnique.lemma} (${spanishUnique.senseLabel}) english "${spanishUnique.english}"`);
console.log('sense label visibility ok');
