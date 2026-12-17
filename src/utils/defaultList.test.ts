/**
 * One default list per language: migration, set, clear, delete, and Start's pre-select.
 */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  defaultAfterDelete,
  ensureLanguageDefaults,
  migrateLanguageDefault,
  visibleDefaultId,
  withLanguageDefault,
} from './defaultList.ts';
import { pickStartList } from './competencySettings.ts';
import type { DefaultPoolIds } from '../types/pool.ts';

const rows: string[] = [];
function check(name: string, ok: boolean, detail: string) {
  rows.push(`${ok ? 'pass' : 'FAIL'} | ${name} | ${detail}`);
  assert.equal(ok, true, `${name}: ${detail}`);
}

const live = new Set(['same', 'general', 'gender', 'only-g', 'only-d', 'keep']);

check(
  'both sides the same id is kept',
  migrateLanguageDefault(['same'], ['same'], live) === 'same',
  'same',
);
check(
  'only General set is kept',
  migrateLanguageDefault(['only-g'], [], live) === 'only-g',
  'only-g',
);
check(
  'only Gender set is kept',
  migrateLanguageDefault([], ['only-d'], live) === 'only-d',
  'only-d',
);
check(
  'different ids keep the General list',
  migrateLanguageDefault(['general'], ['gender'], live) === 'general',
  'general',
);
check(
  'a side with more than one id is ignored',
  migrateLanguageDefault(['general', 'gender'], ['only-d'], live) === 'only-d'
    && migrateLanguageDefault(['general', 'gender'], ['only-d', 'same'], live) === null,
  'gender side kept, both sides ignored',
);
check(
  'a stale id is dropped',
  migrateLanguageDefault(['gone'], ['only-d'], live) === 'only-d'
    && migrateLanguageDefault(['gone'], ['also-gone'], live) === null,
  'only-d',
);
check(
  'both empty is no default',
  migrateLanguageDefault([], [], live) === null
    && migrateLanguageDefault(undefined, undefined, live) === null,
  'none',
);

const old: DefaultPoolIds = {
  general_vocab: { de: ['general'], fr: ['only-g'], es: ['same'] },
  gender: { de: ['gender'], fr: [], es: ['same'] },
};
const first = ensureLanguageDefaults(false, undefined, old, {
  de: ['general', 'gender'],
  fr: ['only-g'],
  es: ['same'],
});
check(
  'the three languages migrate independently',
  first.de === 'general' && first.fr === 'only-g' && first.es === 'same',
  `${first.de} / ${first.fr} / ${first.es}`,
);
const later = ensureLanguageDefaults(true, { de: 'keep' }, old, {
  de: ['keep', 'general', 'gender'],
  fr: ['only-g'],
  es: ['same'],
});
check(
  'a language already migrated is not changed by a later load',
  later.de === 'keep' && later.fr === undefined && later.es === undefined,
  later.de ?? 'none',
);

const set = withLanguageDefault({ de: 'a', fr: 'b' }, 'de', 'c');
check(
  'setting a default replaces this language and leaves the others',
  set.de === 'c' && set.fr === 'b',
  `${set.de} / ${set.fr}`,
);
const cleared = withLanguageDefault(set, 'de', null);
check(
  'clearing works',
  cleared.de === undefined && cleared.fr === 'b',
  cleared.fr ?? 'none',
);
const deleted = defaultAfterDelete({ de: 'a', fr: 'b' }, 'de', 'a');
const otherDeleted = defaultAfterDelete({ de: 'a', fr: 'b' }, 'de', 'z');
check(
  'deleting the default list clears it',
  deleted.de === undefined && deleted.fr === 'b' && otherDeleted.de === 'a',
  deleted.fr ?? 'none',
);
check(
  'renaming keeps the default because the id does not change',
  visibleDefaultId({ de: 'a' }, 'de', new Set(['a'])) === 'a',
  'a',
);
check(
  'a default whose list is gone is ignored',
  visibleDefaultId({ de: 'gone' }, 'de', new Set(['a'])) === null,
  'none',
);

const pools = [
  { id: 'def', eligible: true },
  { id: 'last', eligible: true },
  { id: 'other', eligible: true },
];
check(
  'Start pre-selects the new default',
  pickStartList(pools, ['def'], 'last') === 'def',
  'def',
);
const genderPools = [
  { id: 'def', eligible: false },
  { id: 'last', eligible: true },
];
const generalPools = [
  { id: 'def', eligible: true },
  { id: 'last', eligible: true },
];
check(
  'an ineligible Gender default is skipped and still used for General',
  pickStartList(genderPools, ['def'], null) === 'last'
    && pickStartList(generalPools, ['def'], null) === 'def',
  'last / def',
);

const lists = fs.readFileSync(new URL('../../app/my-lists.tsx', import.meta.url), 'utf8');
check(
  'My Lists shows one badge and the matching button',
  lists.includes('label="Default"')
    && lists.includes("'Remove Default'")
    && lists.includes("'Set as Default'")
    && lists.includes("'Default set.'")
    && lists.includes("'Default removed.'")
    && !lists.includes('General Vocab Default')
    && !lists.includes('Gender Default'),
  'one badge',
);
check(
  'no screen offers the General, Gender, or Both choice',
  !lists.includes('Which study mode')
    && !lists.includes("text: 'Both'")
    && !lists.includes('setDefaultPool'),
  'no choice',
);
const start = fs.readFileSync(new URL('../../app/start.tsx', import.meta.url), 'utf8');
check(
  'Start reads the per-language default and does not clear it',
  start.includes('defaultPoolIdByLanguage')
    && !start.includes('defaultPoolIds')
    && !start.includes('setLanguageDefault'),
  'per language',
);

console.log(rows.join('\n'));
console.log(`${rows.length} checks`);
