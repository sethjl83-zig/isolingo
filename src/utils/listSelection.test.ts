import './asyncStorageTestSetup.ts';
import assert from 'node:assert/strict';
import { getMasterDataset } from '../data/index.ts';
import { getListDeck, saveListDeck } from '../storage/listDecks.ts';
import {
  addableStudyWords,
  deckSizePills,
  resolveSingleListLaunch,
} from './listDeckLaunch.ts';
import {
  directionDeckAfterReload,
  nextDirectionDeck,
  sessionBankIds,
  type DirectionDeckView,
} from './directionDeck.ts';

type Language = 'de' | 'fr' | 'es';
type StudyType = 'general_vocab' | 'gender';
type Item = { id: string; category: string[]; partOfSpeech: string; gender: string | null };

const LANGUAGES: Language[] = ['de', 'fr', 'es'];
const MODES: StudyType[] = ['general_vocab', 'gender'];

function topicWords(language: Language, topic: string): Item[] {
  return (getMasterDataset(language) as Item[]).filter(word =>
    word.category.some(category => category.toLowerCase() === topic),
  );
}

function makePool(language: Language, name: string, words: Item[], id: string) {
  return {
    id,
    name,
    language,
    words: words.map(item => ({ item, frequency: 'normal' as const })),
    deckSize: words.length <= 10 ? words.length : 25,
    deckSizeChosen: true,
    createdVia: name === 'List 1' ? 'custom' as const : 'curated' as const,
    topicKey: name === 'List 1' ? undefined : name.toLowerCase(),
    pausedWordIds: [] as string[],
  };
}

function wordIds(pool: { words: { item: { id: string } }[] }): Set<string> {
  return new Set(pool.words.map(word => word.item.id));
}

type Screen = { key: string; deck: DirectionDeckView } | null;

function showList(
  screen: Screen,
  listId: string,
  routeDeckIds: string[],
  poolWordIds: Set<string>,
): { key: string; deck: DirectionDeckView } {
  const routeKey = `${listId}\0${JSON.stringify(routeDeckIds)}\0${listId}\0${poolWordIds.size}`;
  const next = nextDirectionDeck(screen, routeKey, listId, routeDeckIds, poolWordIds);
  assert.equal(next.deck.listId, listId);
  for (const id of next.deck.deckIds) {
    assert.equal(poolWordIds.has(id), true, `${id} is not in ${listId}`);
  }
  return { key: next.key, deck: next.deck };
}

async function main() {
  await saveListDeck('es', 'general_vocab', 'pool_race', ['first-deck']);
  const pending = saveListDeck('es', 'general_vocab', 'pool_race', ['second-deck']);
  const during = await getListDeck('es', 'general_vocab', 'pool_race');
  await pending;
  assert.deepEqual(during, ['second-deck']);

  const problems: string[] = [];

  for (const language of LANGUAGES) {
    for (const mode of MODES) {
      const animals = makePool(language, 'Animals', topicWords(language, 'animals'), `pool_${language}_animals`);
      const body = makePool(language, 'Body', topicWords(language, 'body'), `pool_${language}_body`);
      const custom = makePool(language, 'List 1', [
        ...topicWords(language, 'animals').slice(0, 8),
        ...topicWords(language, 'body').slice(0, 8),
      ], `pool_${language}_custom`);
      const pools = [animals, body, custom];
      const order = [animals, body, custom, animals];
      const names = ['Animals', 'Body', 'List 1', 'Animals again'];
      let screen: Screen = null;

      for (let i = 0; i < order.length; i++) {
        const pool = order[i];
        const launch = await resolveSingleListLaunch(pool, language, mode);
        if (launch.screen !== 'direction') {
          problems.push(`${language} ${mode} ${names[i]} opened ${launch.screen}`);
          continue;
        }
        const listId = (JSON.parse(launch.poolIds) as string[])[0];
        const routeDeck = JSON.parse(launch.deckIds) as string[];
        const allowed = wordIds(pool);
        screen = showList(screen, listId, routeDeck, allowed);
        const saved = await getListDeck(language, mode, pool.id);
        const reloaded = directionDeckAfterReload(screen.deck, saved, allowed);
        screen = { key: screen.key, deck: reloaded };
        assert.equal(reloaded.listId, pool.id);
        for (const id of reloaded.deckIds) {
          if (!allowed.has(id)) problems.push(`${language} ${mode} ${names[i]} deck has ${id}`);
        }
        const bank = sessionBankIds(pools, [pool.id], reloaded.deckIds);
        assert.deepEqual(bank, reloaded.deckIds);
        const foreign = reloaded.deckIds.filter(id => !allowed.has(id));
        if (foreign.length > 0) problems.push(`${language} ${mode} ${names[i]} foreign ${foreign.join(',')}`);
      }

      const animalIds = wordIds(animals);
      const bodyIds = wordIds(body);
      const reused = showList(
        { key: 'old', deck: { listId: body.id, deckIds: [...bodyIds].slice(0, 5) } },
        animals.id,
        [...animalIds].slice(0, 5),
        animalIds,
      );
      const kept = directionDeckAfterReload(reused.deck, null, animalIds);
      assert.equal(kept.listId, animals.id);
      for (const id of kept.deckIds) assert.equal(bodyIds.has(id) && !animalIds.has(id), false);
      const staleRoute = showList(
        { key: 'older', deck: { listId: body.id, deckIds: [...bodyIds].slice(0, 5) } },
        animals.id,
        [...bodyIds].slice(0, 5),
        animalIds,
      );
      const bodyOnly = [...bodyIds].slice(0, 5).filter(id => !animalIds.has(id));
      for (const id of bodyOnly) {
        assert.equal(staleRoute.deck.deckIds.includes(id), false);
      }
      assert.ok(bodyOnly.length > 0);
      assert.deepEqual(sessionBankIds(pools, [animals.id], staleRoute.deck.deckIds), staleRoute.deck.deckIds);
    }
  }

  assert.deepEqual(problems, []);

  const sample = makePool('es', 'Animals', topicWords('es', 'animals').slice(0, 12), 'pool_add');
  const inDeck = new Set(sample.words.slice(0, 10).map(word => word.item.id));
  const removed = new Set([sample.words[10].item.id]);
  const addable = addableStudyWords(sample, 'general_vocab', inDeck, removed);
  assert.equal(addable.some(word => inDeck.has(word.id)), false);
  assert.equal(addable.some(word => removed.has(word.id)), false);
  assert.equal(addable.length, 1);
  assert.deepEqual(deckSizePills(10, 0), [10]);
  assert.deepEqual(deckSizePills(10, 5), [10, 15]);
  assert.deepEqual(deckSizePills(15, 0).filter(size => size > 15), []);

  console.log('list selection ok');
}

void main();
