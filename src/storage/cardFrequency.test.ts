import '../utils/asyncStorageTestSetup.ts';
import assert from 'node:assert/strict';
import {
  DEFAULT_CARD_FREQUENCY,
  migrateCardFrequency,
} from './cardFrequency.ts';

const rows: string[] = [];
function check(name: string, ok: boolean, detail: string) {
  rows.push(`${ok ? 'pass' : 'FAIL'} | ${name} | ${detail}`);
  assert.equal(ok, true, `${name}: ${detail}`);
}

const missing = migrateCardFrequency(null);
check(
  'missing storage uses the two defaults',
  missing.version === 2
    && missing.general_vocab.CARD_1002 === 20
    && missing.general_vocab.CARD_1006 === 80
    && missing.gender.CARD_1001 === 15
    && missing.gender.CARD_1006 === 85,
  JSON.stringify(missing),
);

const old = migrateCardFrequency({ CARD_1001: 10, CARD_1002: 20, CARD_1006: 70 });
check(
  'the old recommended triple keeps each mix and renormalizes',
  old.general_vocab.CARD_1002 === 22
    && old.general_vocab.CARD_1006 === 78
    && old.gender.CARD_1001 === 13
    && old.gender.CARD_1006 === 87,
  JSON.stringify(old),
);

const zeros = migrateCardFrequency({ CARD_1001: 0, CARD_1002: 0, CARD_1006: 0 });
check(
  'both kept values at zero use that mix default',
  zeros.general_vocab.CARD_1002 === 20
    && zeros.general_vocab.CARD_1006 === 80
    && zeros.gender.CARD_1001 === 15
    && zeros.gender.CARD_1006 === 85,
  JSON.stringify(zeros),
);

const oneZero = migrateCardFrequency({ CARD_1001: 0, CARD_1002: 40, CARD_1006: 60 });
check(
  'a zero on one side of a mix still renormalizes the pair',
  oneZero.general_vocab.CARD_1002 === 40
    && oneZero.general_vocab.CARD_1006 === 60
    && oneZero.gender.CARD_1001 === 0
    && oneZero.gender.CARD_1006 === 100,
  JSON.stringify(oneZero),
);

const already = migrateCardFrequency(DEFAULT_CARD_FREQUENCY);
check(
  'a version 2 store is kept',
  already.general_vocab.CARD_1002 === 20 && already.gender.CARD_1001 === 15,
  JSON.stringify(already),
);

console.log(rows.join('\n'));
console.log(`card frequency migration ok (${rows.length} cases)`);
