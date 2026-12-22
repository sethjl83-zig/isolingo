import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  IOS_TEXT_FIELD_HEIGHT,
  SINGLE_LINE_FIELD_LINE_HEIGHT,
  iosBoxedTextFieldFix,
  iosTextFieldFix,
  singleLineFieldLineHeight,
} from './iosTextFieldFix';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');

assert.equal(IOS_TEXT_FIELD_HEIGHT, 46);
assert.equal(SINGLE_LINE_FIELD_LINE_HEIGHT, 24);

const iosRow = iosTextFieldFix('ios');
assert.equal('lineHeight' in iosRow, false);
assert.equal(iosRow.height, 46);
assert.equal(iosRow.paddingVertical, 0);
assert.deepEqual(iosTextFieldFix('android'), {});
assert.deepEqual(singleLineFieldLineHeight('ios'), {});
assert.deepEqual(singleLineFieldLineHeight('android'), { lineHeight: 24 });

const iosBox = iosBoxedTextFieldFix('ios');
assert.equal('lineHeight' in iosBox, false);
assert.equal('height' in iosBox, false);
assert.equal(iosBox.paddingVertical, 0);
assert.deepEqual(iosBoxedTextFieldFix('android'), {});

const wired = [
  ['app/add-word.tsx', 'iosTextFieldFix'],
  ['app/welcome.tsx', 'iosTextFieldFix'],
  ['app/build-your-own.tsx', 'iosBoxedTextFieldFix'],
  ['app/vocab-bank.tsx', 'iosBoxedTextFieldFix'],
] as const;

for (const [file, helper] of wired) {
  const source = fs.readFileSync(path.join(root, file), 'utf8');
  assert.match(source, new RegExp(helper));
  assert.match(source, /singleLineFieldLineHeight\(Platform\.OS\)/);
}

console.log('ios text field fix checks passed');
