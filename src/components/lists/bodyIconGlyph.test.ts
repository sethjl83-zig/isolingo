import assert from 'node:assert/strict';
import fs from 'node:fs';

const root = new URL(
  '../../../node_modules/@expo/vector-icons/build/vendor/react-native-vector-icons/',
  import.meta.url,
);
const ion = JSON.parse(fs.readFileSync(new URL('glyphmaps/Ionicons.json', root), 'utf8'));
assert.equal(ion.body, 61855);
assert.equal(ion['body-outline'], 61856);

const buf = fs.readFileSync(new URL('Fonts/Ionicons.ttf', root));
const u8 = new Uint8Array(buf);
const u16 = (o: number) => (u8[o] << 8) | u8[o + 1];
const u32 = (o: number) => ((u8[o] << 24) | (u8[o + 1] << 16) | (u8[o + 2] << 8) | u8[o + 3]) >>> 0;
const i16 = (o: number) => {
  const v = u16(o);
  return v > 0x7fff ? v - 0x10000 : v;
};
const numTables = u16(4);
const tables: Record<string, number> = {};
for (let i = 0; i < numTables; i++) {
  const o = 12 + i * 16;
  tables[String.fromCharCode(u8[o], u8[o + 1], u8[o + 2], u8[o + 3])] = u32(o + 8);
}
const units = u16(tables.head + 18);
const asc = i16(tables.hhea + 4);
const desc = i16(tables.hhea + 6);
const glyf = tables.glyf;
const loca = tables.loca;
const at = u32(loca + 163 * 4);
const n = i16(glyf + at);
let p = glyf + at + 10;
const ends: number[] = [];
for (let i = 0; i < n; i++) {
  ends.push(u16(p));
  p += 2;
}
const instrLen = u16(p);
p += 2 + instrLen;
const flags: number[] = [];
const nPts = ends[ends.length - 1] + 1;
while (flags.length < nPts) {
  const flag = u8[p++];
  flags.push(flag);
  if (flag & 8) {
    const repeat = u8[p++];
    for (let i = 0; i < repeat; i++) flags.push(flag);
  }
}
let x = 0;
const xs: number[] = [];
for (const flag of flags) {
  if (flag & 2) {
    const d = u8[p++];
    x += flag & 16 ? d : -d;
  } else if (!(flag & 16)) {
    x += i16(p);
    p += 2;
  }
  xs.push(x);
}
let y = 0;
const ys: number[] = [];
for (const flag of flags) {
  if (flag & 4) {
    const d = u8[p++];
    y += flag & 32 ? d : -d;
  } else if (!(flag & 32)) {
    y += i16(p);
    p += 2;
  }
  ys.push(y);
}

const xMin = Math.min(...xs);
const xMax = Math.max(...xs);
const yMin = Math.min(...ys);
const yMax = Math.max(...ys);
const fontSize = 36;
const scale = fontSize / units;
const inkH = (yMax - yMin) * scale;
const inkW = (xMax - xMin) * scale;
const inkMidY = (yMin + yMax) / 2;
const typeMidY = (asc + desc) / 2;
const cx = (xMin + xMax) / 2;
let maxR = 0;
for (let i = 0; i < xs.length; i++) {
  maxR = Math.max(maxR, Math.hypot((xs[i] - cx) * scale, (ys[i] - inkMidY) * scale));
}

assert.ok(inkH > 35.5 && inkH < 36.5, `ink height ${inkH}`);
assert.equal(cx, units / 2);
assert.ok(Math.abs(inkMidY - typeMidY) <= 3, `vertical offset ${inkMidY - typeMidY}`);
assert.ok(maxR < 22, `44-pt well radius exceeded by ${maxR}`);
assert.ok(maxR < 28, `56-pt well radius exceeded by ${maxR}`);
assert.ok(inkW < 44);
assert.ok(37 >= (asc - desc) * scale);

const topicIcon = fs.readFileSync(new URL('./TopicIcon.tsx', import.meta.url), 'utf8');
const layout = fs.readFileSync(new URL('../../../app/_layout.tsx', import.meta.url), 'utf8');
assert.match(topicIcon, /name="body"/);
assert.doesNotMatch(topicIcon, /name="man"/);
assert.doesNotMatch(topicIcon, /body-outline/);
assert.match(topicIcon, /#FF6F91/);
assert.match(topicIcon, /#FFEEF2/);
assert.match(layout, /Ionicons\.font/);
assert.equal(layout.split('Ionicons.font').length - 1, 1);

console.log(
  `Ionicons body ink ${inkW.toFixed(2)}x${inkH.toFixed(2)} at ${fontSize}pt, farthest point ${maxR.toFixed(2)}pt from center`,
);
console.log('body icon glyph ok');
