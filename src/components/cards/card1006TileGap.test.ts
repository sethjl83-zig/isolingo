import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  TILE_GAP,
  TILE_GAP_MIN,
  TILE_HEIGHT,
  TILE_HEIGHT_MIN,
  PROMPT_SCALE_MIN,
  germanTileRowMargin,
  resolveProductionFit,
} from './productionFit'

/**
 * Card1006 pulls in React Native, so this evaluates the tile-row style helper
 * and checks the card source for an unbound TILE_GAP. The helper is what the
 * German English-to-target row uses. French and Spanish never render that row.
 */

const card = fs.readFileSync(
  path.join(path.dirname(fileURLToPath(import.meta.url)), 'Card1006.tsx'),
  'utf8',
)
const imported = card.match(/import\s*\{([^}]+)\}\s*from\s*'\.\/productionFit'/)
assert.ok(imported, 'Card1006 imports from productionFit')
if (/\bTILE_GAP\b/.test(card)) {
  assert.match(imported[1], /\bTILE_GAP\b/, 'TILE_GAP is used in Card1006 but not imported')
}
assert.match(card, /germanTileRowMargin\(fit\.tileGap\)/)
assert.match(card, /tilesRow:\s*\{[^}]*marginBottom:\s*20/)
assert.equal(TILE_GAP, 20)
assert.equal(TILE_GAP_MIN, 8)
assert.equal(TILE_HEIGHT, 54)
assert.equal(TILE_HEIGHT_MIN, 44)

const iphone16 = resolveProductionFit({
  screenHeight: 852,
  windowHeight: 852,
  insetTop: 59,
  keyboardHeight: 291,
  fontScale: 1,
  hasTiles: true,
})
assert.deepEqual(iphone16.steps, [])
assert.equal(iphone16.tileGap, TILE_GAP)
assert.equal(iphone16.tileHeight, TILE_HEIGHT)
assert.equal(iphone16.promptScale, 1)
assert.equal(germanTileRowMargin(iphone16.tileGap), undefined)

const tightened = resolveProductionFit({
  screenHeight: 667,
  windowHeight: 667,
  insetTop: 20,
  keyboardHeight: 216,
  fontScale: 1,
  hasTiles: true,
})
assert.equal(tightened.tileGap, TILE_GAP_MIN)
assert.equal(tightened.tileHeight, TILE_HEIGHT_MIN)
assert.equal(tightened.promptScale, PROMPT_SCALE_MIN)
assert.equal(germanTileRowMargin(tightened.tileGap), TILE_GAP_MIN)

const french = resolveProductionFit({
  screenHeight: 852,
  windowHeight: 852,
  insetTop: 59,
  keyboardHeight: 291,
  fontScale: 1,
  hasTiles: false,
})
assert.equal(french.tileGap, TILE_GAP)
assert.equal(germanTileRowMargin(french.tileGap), undefined)
assert.equal(card.includes('showGenderTiles &&'), true)

console.log('german tile gap: normal keeps 20, tightened uses 8')
