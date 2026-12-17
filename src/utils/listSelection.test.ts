import './asyncStorageTestSetup.ts';
import assert from 'node:assert/strict';
import { getMasterDataset } from '../data/index.ts';
import { getListDeck, saveListDeck } from '../storage/listDecks.ts';
import {
  addableStudyWords,
  deckSizePills,
  sessionBankIds,
} from './listDeckLaunch.ts';

type Item = { id: string; category: string[]; partOfSpeech: string; gender: string | null };

function topicWords(topic: string): Item[] {
  return (getMasterDataset('es') as Item[]).filter(word =>
    word.category.some(category => category.toLowerCase() === topic),
  );
}

function makePool(name: string, words: Item[], id: string) {
  return {
    id,
    name,
    language: 'es' as const,
    words: words.map(item => ({ item, frequency: 'normal' as const })),
    deckSize: words.length <= 10 ? words.length : 25,
    deckSizeChosen: true,
    createdVia: 'custom' as const,
    pausedWordIds: [] as string[],
  };
}

async function main() {
  const animals = makePool('Animals', topicWords('animals').slice(0, 4), 'pool_animals');
  const paused = animals.words[0].item.id;
  const withPause = { ...animals, pausedWordIds: [paused] };
  const ids = animals.words.map(word => word.item.id);
  assert.deepEqual(sessionBankIds([withPause], [animals.id], ids), ids.filter(id => id !== paused));
  assert.deepEqual(sessionBankIds([animals], ['other'], ids), []);

  const sample = makePool('Animals', topicWords('animals').slice(0, 12), 'pool_add');
  const inDeck = new Set(sample.words.slice(0, 10).map(word => word.item.id));
  const removed = new Set([sample.words[10].item.id]);
  const addable = addableStudyWords(sample, 'general_vocab', inDeck, removed);
  assert.equal(addable.some(word => inDeck.has(word.id)), false);
  assert.equal(addable.some(word => removed.has(word.id)), false);
  assert.equal(addable.length, 1);
  assert.deepEqual(deckSizePills(10, 0), [10]);
  assert.deepEqual(deckSizePills(10, 5), [10, 15]);
  assert.deepEqual(deckSizePills(15, 0).filter(size => size > 15), []);

  await saveListDeck('es', 'general_vocab', 'pool_race', ['first-deck']);
  const pending = saveListDeck('es', 'general_vocab', 'pool_race', ['second-deck']);
  const during = await getListDeck('es', 'general_vocab', 'pool_race');
  await pending;
  assert.deepEqual(during, ['second-deck']);

  console.log('list selection ok');
}

void main();
