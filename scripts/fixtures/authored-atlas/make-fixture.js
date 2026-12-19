import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { bitmap, png, set, get, region } from '../../../core/raster.js'
import { layout, validateTiles } from '../../../core/terrain.js'

// Original fixture artwork. Only layout/order and the QA routine are shared
// with the product; no Spriteforge terrain/tileset art generator is called.
const info = { ...layout('blob47'), tileSize: 32 }
const { masks, columns, tileSize: size } = info
const maskVariant = 127
const atlas = bitmap(256, 224)
const grass = ['#394d37', '#445b3d', '#526b45', '#718053', '#303e31']
const clay = ['#5b3d30', '#784c36', '#8e5c40', '#a46c4b', '#c38957', '#653d2e']
const rgb = (hex) => [...Buffer.from(hex.slice(1), 'hex'), 255]
const G = grass.map(rgb), C = clay.map(rgb)
const speck = (x, y, salt = 0) => {
  let n = Math.imul(x + 65539 + salt, 0x45d9f3b) ^ Math.imul(y + 7937, 0x27d4eb2d)
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
  return (n ^ (n >>> 16)) >>> 0
}
function grassPixel(x, y) {
  x %= 31
  y %= 31
  const pat = speck(x >> 2, y >> 2, 23) % 16
  const fleck = speck(x, y, 174) % 33
  if (fleck === 0 && pat >= 11) return G[3]
  if (fleck === 1) return G[4]
  return pat > 12 ? G[2] : pat < 3 ? G[0] : G[1]
}
function clayPixel(x, y) {
  x %= 31
  y %= 31
  const pat = speck(x >> 2, y >> 3, 292) % 13
  const fleck = speck(x, y, 58) % 24
  if (fleck < 2) return C[fleck ? 4 : 5]
  return pat === 12 ? C[3] : pat < 5 ? C[1] : C[2]
}
function shape(mask, x, y) {
  const distance = [y, 31 - x, 31 - y, x]
  const sharp = 6
  let land = 32
  for (let k = 0; k < 4; k++) {
    const adjacent = (k + 1) % 4
    const hasSide = (mask & (1 << k)) !== 0
    const hasNext = (mask & (1 << adjacent)) !== 0
    const a = distance[k], b = distance[adjacent]
    if (!hasSide) land = Math.min(land, a - sharp)
    if (!hasSide && !hasNext) land = Math.min(land, a + b - (2 * sharp + 4))
    if (hasSide && hasNext && !(mask & (16 << k))) land = Math.min(land, a + b - sharp)
  }
  return land
}
function paint(mask, x, y) {
  const land = shape(mask, x, y)
  if (land < 0) return grassPixel(x, y)
  if (land === 0) return C[0]
  if (land === 1 && speck(x % 31, y % 31, 91) % 6 < 4) return C[1]
  return clayPixel(x, y)
}
function accentedStone(base, x, y) {
  const accent = [[15, 15, 5, 3], [22, 19, 3, 2], [16, 22, 3, 2]]
  for (const [cx, cy, rx, ry] of accent) {
    const d = Math.abs(x - cx) / rx + Math.abs(y - cy) / ry
    if (d <= 1) {
      if (y > cy || d > .91) return C[0]
      return y < cy ? C[4] : C[3]
    }
  }
  return base
}
function fill(slot, pixel) {
  const offsetX = (slot % columns) * size, offsetY = Math.floor(slot / columns) * size
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) set(atlas, offsetX + x, offsetY + y, pixel(x, y))
}
masks.forEach((mask, i) => fill(i, (x, y) => paint(mask, x, y)))
fill(48, grassPixel)
fill(49, (x, y) => accentedStone(paint(maskVariant, x, y), x, y))
assert.ok(masks.includes(maskVariant))
assert.equal(validateTiles(region(atlas, 0, 0, 256, 192), info).status, 'Passed')
const canonical = masks.indexOf(maskVariant)
const tile = (slot, x, y) => get(atlas, slot % columns * size + x, Math.floor(slot / columns) * size + y)
for (let i = 0; i < size; i++) {
  assert.deepEqual(tile(48, i, 0), tile(48, i, 31))
  assert.deepEqual(tile(48, 0, i), tile(48, 31, i))
  for (const [x,y] of [[i,0],[0,i],[31,i],[i,31]]) assert.deepEqual(tile(canonical,x,y), tile(49,x,y))
}
assert.notDeepEqual(tile(canonical, 15, 15), tile(49, 15, 15))
const output = resolve(process.argv[2] || 'output/authored-atlas/source-atlas.png')
mkdirSync(dirname(output), { recursive: true })
writeFileSync(output, png(atlas))
console.log('Authored atlas: ' + output + ' (mask ' + maskVariant + ' canonical slot ' + canonical + ', variant slot 49, background slot 48)')
