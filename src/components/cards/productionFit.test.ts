import assert from 'node:assert/strict'

import { KEYBOARD_OPEN_ROW_PAD, WORD_STRIP_KEYBOARD_GAP } from '@/src/components/ui/wordStripInset'

import {
  PROMPT_SCALE_MIN,
  SENSE_LABEL_LINE_HEIGHT,
  TILE_GAP,
  TILE_GAP_MIN,
  TILE_HEIGHT,
  TILE_HEIGHT_MIN,
  productionBlockHeight,
  productionBottomHeight,
  productionHeaderHeight,
  germanTileRowMargin,
  resolveProductionFit,
  senseLabelLineHeight,
  type ProductionFitInput,
} from './productionFit'

const scales = [1, 1.15, 1.3]

function near(actual: number, expected: number) {
  assert.ok(Math.abs(actual - expected) < 0.02, `${actual} vs ${expected}`)
}

assert.equal(WORD_STRIP_KEYBOARD_GAP, 6)
assert.equal(KEYBOARD_OPEN_ROW_PAD, 14)
assert.equal(productionBottomHeight(1), 181)

assert.equal(SENSE_LABEL_LINE_HEIGHT, 24)
assert.equal(senseLabelLineHeight(1), 24)
near(senseLabelLineHeight(1.15), 27.6)
near(senseLabelLineHeight(1.3), 31.2)

function phone(
  partial: Omit<ProductionFitInput, 'fontScale' | 'hasTiles'> & { fontScale?: number; hasTiles?: boolean },
): ProductionFitInput {
  return { fontScale: 1, hasTiles: true, ...partial }
}

const iphone16 = { screenHeight: 852, windowHeight: 852, insetTop: 59, keyboardHeight: 291 }
const se = { screenHeight: 667, windowHeight: 667, insetTop: 20 }
const androidKeyboard = 240
const android = {
  screenHeight: 640,
  windowHeight: 640 - androidKeyboard,
  insetTop: 24,
  keyboardHeight: androidKeyboard,
}

for (const fontScale of scales) {
  const fit = resolveProductionFit(phone({ ...iphone16, fontScale }))
  assert.deepEqual(fit.steps, [], `iPhone 16 text ${fontScale} should not tighten`)
  assert.equal(fit.tileGap, TILE_GAP)
  assert.equal(fit.tileHeight, TILE_HEIGHT)
  assert.equal(fit.promptScale, 1)
  assert.equal(fit.fits, true)
  assert.equal(fit.actionPad, 8)
  assert.equal(germanTileRowMargin(fit.tileGap), undefined)
  assert.equal(fit.senseLabelLine, senseLabelLineHeight(fontScale))
}

const closed = resolveProductionFit(phone({ ...se, keyboardHeight: 0, fontScale: 1.3 }))
assert.deepEqual(closed.steps, [])
assert.equal(closed.promptScale, 1)
assert.equal(closed.tileHeight, TILE_HEIGHT)

const roomy = resolveProductionFit(
  phone({ screenHeight: 1200, windowHeight: 1200, insetTop: 59, keyboardHeight: 336, fontScale: 1.3 }),
)
assert.deepEqual(roomy.steps, [])
assert.equal(roomy.fits, true)

for (const fontScale of scales) {
  const without = resolveProductionFit(phone({ ...se, keyboardHeight: 216, fontScale, hasTiles: false }))
  assert.equal(without.tileHeight, TILE_HEIGHT)
  assert.equal(without.tileGap, TILE_GAP)
  assert.ok(!without.steps.includes('tiles') && !without.steps.includes('gap'))
  if (fontScale < 1.3) {
    assert.equal(without.fits, true, `no tiles, SE 216, text ${fontScale}`)
    assert.deepEqual(without.steps, [])
    assert.equal(without.actionPad, 8)
  } else {
    assert.equal(without.fits, true, 'no tiles, SE 216, text 1.3 uses the 2-point pad')
    assert.equal(without.actionPad, 2)
    assert.ok(without.steps.includes('prompt'))
  }
}

const full = productionBlockHeight(1, 1, TILE_HEIGHT)

function withViewport(viewport: number, fontScale: number, hasTiles: boolean) {
  const available = viewport + productionHeaderHeight(fontScale) + productionBottomHeight(fontScale)
  const insetTop = 20
  const keyboardHeight = 100
  const windowHeight = available + insetTop + keyboardHeight
  return resolveProductionFit({
    screenHeight: windowHeight,
    windowHeight,
    insetTop,
    keyboardHeight,
    fontScale,
    hasTiles,
  })
}

const barely = withViewport(full - 10, 1, true)
near(barely.viewport, full - 4)
assert.equal(barely.actionPad, 2)
assert.deepEqual(barely.steps, ['gap', 'tiles'])
near(barely.tileGap, 16)
near(barely.tileHeight, 50)
assert.equal(barely.promptScale, 1)
assert.equal(barely.fits, true)

const se216 = resolveProductionFit(phone({ ...se, keyboardHeight: 216 }))
assert.equal(se216.fits, true)
assert.equal(se216.actionPad, 2)
assert.equal(se216.tileGap, TILE_GAP_MIN)
assert.equal(germanTileRowMargin(se216.tileGap), TILE_GAP_MIN)
assert.equal(se216.tileHeight, TILE_HEIGHT_MIN)
near(se216.promptScale, PROMPT_SCALE_MIN)
assert.deepEqual(se216.steps, ['gap', 'tiles', 'prompt'])

const se260 = resolveProductionFit(phone({ ...se, keyboardHeight: 260, fontScale: 1.3 }))
assert.equal(se260.fits, false)
assert.equal(se260.tileHeight, TILE_HEIGHT_MIN)

const androidShort = resolveProductionFit(phone(android))
assert.equal(androidShort.fits, false)
assert.equal(androidShort.tileHeight, TILE_HEIGHT_MIN)

const hard = withViewport(full - 30, 1, true)
assert.equal(hard.tileGap, TILE_GAP_MIN)
assert.equal(hard.tileHeight, TILE_HEIGHT_MIN)
assert.ok(hard.promptScale >= PROMPT_SCALE_MIN - 0.0001)
assert.ok(hard.promptScale < 1)
assert.equal(hard.fits, false)
assert.deepEqual(hard.steps, ['gap', 'tiles', 'prompt'])

const androidFull = resolveProductionFit(
  phone({ screenHeight: 640, windowHeight: 640, insetTop: 24, keyboardHeight: androidKeyboard }),
)
const androidResized = resolveProductionFit(phone(android))
assert.ok(Math.abs(androidFull.viewport - androidResized.viewport) < 0.01)
assert.deepEqual(androidFull.steps, androidResized.steps)

type Row = {
  name: string
  keyboard: number
  fontScale: number
  hasTiles: boolean
  input: ProductionFitInput
}

const rows: Row[] = []
for (const fontScale of scales) {
  rows.push({
    name: 'iPhone 16',
    keyboard: 291,
    fontScale,
    hasTiles: true,
    input: phone({ ...iphone16, fontScale }),
  })
  for (const keyboard of [216, 260]) {
    rows.push({
      name: 'iPhone SE',
      keyboard,
      fontScale,
      hasTiles: true,
      input: phone({ ...se, keyboardHeight: keyboard, fontScale }),
    })
  }
  rows.push({
    name: 'Android 320x640',
    keyboard: androidKeyboard,
    fontScale,
    hasTiles: true,
    input: phone({ ...android, fontScale }),
  })
  rows.push({
    name: 'iPhone SE no tiles',
    keyboard: 216,
    fontScale,
    hasTiles: false,
    input: phone({ ...se, keyboardHeight: 216, fontScale, hasTiles: false }),
  })
}

for (const row of rows) {
  const fit = resolveProductionFit(row.input)
  assert.ok(fit.tileHeight >= TILE_HEIGHT_MIN)
  assert.ok(fit.tileGap >= TILE_GAP_MIN)
  assert.ok(fit.promptScale >= PROMPT_SCALE_MIN - 0.0001)
  assert.ok(fit.promptScale <= 1)
  const line = [
    row.name,
    `kb ${row.keyboard}`,
    `text ${row.fontScale}`,
    row.hasTiles ? 'tiles' : 'no tiles',
    fit.steps.length ? fit.steps.join('+') : 'none',
    `gap ${fit.tileGap.toFixed(1)}`,
    `tile ${fit.tileHeight.toFixed(1)}`,
    `prompt ${(fit.promptScale * 100).toFixed(1)}%`,
    fit.fits ? 'fits' : 'scrolls',
    `view ${fit.viewport.toFixed(1)}`,
    `block ${fit.blockHeight.toFixed(1)}`,
  ]
  console.log(line.join(' | '))
}

console.log('production fit ok')
