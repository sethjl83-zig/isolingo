import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  LIST_ICON_GLYPH,
  LIST_ICON_WELL,
  LIST_TOPIC_KEYS,
  listIconScale,
  listNameColumnWidth,
  listRowTopicKey,
} from './listTopicIcon.ts';

assert.equal(listRowTopicKey({ createdVia: 'curated', topicKey: 'people' }), 'people');
assert.equal(listRowTopicKey({ createdVia: 'curated', topicKey: 'body' }), 'body');
assert.equal(listRowTopicKey({ createdVia: 'curated', topicKey: '__basic_words__' }), '__basic_words__');
assert.equal(listRowTopicKey({ createdVia: 'curated' }), '');
assert.equal(listRowTopicKey({ createdVia: 'curated', topicKey: 'not-a-topic' }), '');
assert.equal(listRowTopicKey({ createdVia: 'custom', topicKey: 'people' }), '');
assert.equal(listRowTopicKey({ createdVia: 'custom' }), '');
assert.equal(listRowTopicKey({}), '');

assert.equal(listIconScale(LIST_ICON_WELL.topic), 1);
assert.equal(listIconScale(LIST_ICON_WELL.row), 1);
assert.equal(listIconScale(LIST_ICON_WELL.checklist), LIST_ICON_WELL.checklist / LIST_ICON_WELL.row);
assert.equal(LIST_ICON_GLYPH.body * listIconScale(LIST_ICON_WELL.row), 36);
assert.ok(LIST_ICON_GLYPH.body * listIconScale(LIST_ICON_WELL.checklist) < LIST_ICON_WELL.checklist);

const topicIcon = fs.readFileSync(new URL('./TopicIcon.tsx', import.meta.url), 'utf8');
for (const key of LIST_TOPIC_KEYS) {
  if (key === '__basic_words__') {
    assert.match(topicIcon, /BASIC_WORDS_KEY/);
  } else {
    assert.match(topicIcon, new RegExp(`${key}:`));
  }
}
assert.match(topicIcon, /listIconScale/);
assert.match(topicIcon, /Ionicons/);
assert.match(topicIcon, /set: 'ionicons'/);
assert.match(topicIcon, /name: 'body'/);

const choose = fs.readFileSync(new URL('../../../app/select-study-list.tsx', import.meta.url), 'utf8');
const addWord = fs.readFileSync(new URL('../../../app/add-word.tsx', import.meta.url), 'utf8');
const myLists = fs.readFileSync(new URL('../../../app/my-lists.tsx', import.meta.url), 'utf8');
const curated = fs.readFileSync(new URL('../../../app/curated-list.tsx', import.meta.url), 'utf8');
assert.match(choose, /TopicIcon/);
assert.match(choose, /LIST_ICON_WELL\.row/);
assert.match(addWord, /TopicIcon/);
assert.match(addWord, /LIST_ICON_WELL\.checklist/);
assert.match(myLists, /LIST_ICON_WELL\.row/);
assert.match(curated, /LIST_ICON_WELL\.topic/);

const layout = fs.readFileSync(new URL('../../../app/_layout.tsx', import.meta.url), 'utf8');
assert.match(layout, /Ionicons\.font/);
assert.match(layout, /MaterialCommunityIcons\.font/);

function nameFits(width: number) {
  assert.ok(width >= 48, `name column ${width} is too narrow for one line beside the icon`);
}

for (const fontScale of [1, 1.15, 1.3]) {
  nameFits(listNameColumnWidth({
    screenWidth: 320,
    outerPadding: 32,
    rowPadding: 32,
    well: LIST_ICON_WELL.row,
    gap: 14,
    fontSize: 18,
    fontScale,
  }));
  nameFits(listNameColumnWidth({
    screenWidth: 320,
    outerPadding: 32,
    rowPadding: 30,
    well: LIST_ICON_WELL.checklist,
    gap: 14 * 3,
    extras: 21,
    fontSize: 14.8,
    fontScale,
    trailingText: '999 words',
    trailingFontSize: 13,
  }));
}

console.log('list topic icon ok');
