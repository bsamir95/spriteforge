import { Engine } from '../core/index.js'
import { subjects, styles } from '../core/illustration.js'
import { buildPack, compose } from '../core/studio.js'
import { bitmap, blit, resize, png, decode } from '../core/raster.js'
import { zip, jsonFile } from '../core/pack.js'
import { Resvg } from '@resvg/resvg-js'
import { mkdirSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'

const save = process.argv.includes('--save')
const engine = new Engine(save ? undefined : ':memory:')
let projectId = 'woodland'
const run = (tool, args = {}) => {
  const r = engine.call(tool, { ...args, projectId }, 'showcase')
  if (!r.ok) throw Error(r.error.message)
  return r.result
}
const out = 'output/release'
mkdirSync(out, { recursive: true })
const order = [
  'cottage',
  'oak',
  'potion',
  'mushroom',
  'tower',
  'pine',
  'cherry',
  'lantern',
  'gem',
  'palm',
  'chest',
  'bush',
  'rock',
  'fence',
  'cloud',
  'grass',
  'flower',
  'cactus',
]
const seeds = [59, 57, 62, 61, 60, 58, 138, 136, 137, 214, 135, 215, 140, 217, 139, 216, 213, 218]
const gallery = order.flatMap((kind, i) =>
  Object.keys(styles).map((style) => ({
    kind,
    style,
    name: subjects[kind][0] + ' · ' + styles[style],
    width: style === 'pixel' ? 96 : 256,
    height: style === 'pixel' ? 96 : 256,
    resolution: 96,
    seed: seeds[i],
    season: kind === 'pine' ? 'winter' : kind === 'oak' ? 'autumn' : 'summer',
  })),
)
assert.equal(new Set(order).size, Object.keys(subjects).length)
function background(w, h, markup) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#16171e"/><g font-family="Segoe UI" font-size="17" fill="#e6e5eb">${markup}</g></svg>`
  return decode(new Resvg(svg).render().asPng())
}
function board(kinds) {
  const cell = 180
  let markup =
    '<text x="24" y="42" font-size="23" font-weight="bold">Spriteforge</text><text x="160" y="42" fill="#b59bff">Style Atlas</text><text x="1136" y="41" fill="#b6b8c9" font-size="15" text-anchor="end">v0.3   /   Local render</text>'
  Object.entries(styles).forEach(([id, name], i) => {
    markup += `<text x="${115 + i * 184}" y="85" text-anchor="middle">${name.replace('&', '&amp;')}</text>`
    for (let n = 0; n < kinds.length; n++)
      markup += `<rect x="${25 + i * 184}" y="${100 + n * 184}" width="180" height="180" rx="8" fill="${['#323345', '#e4eee7', '#ffefdc', '#f8f4ea', '#efe9dd', '#211c3b'][i]}"/>`
  })
  const b = background(1150, 120 + kinds.length * 184, markup)
  for (let [row, kind] of kinds.entries())
    for (let [col, style] of Object.keys(styles).entries()) {
      const recipe = gallery.find((r) => r.kind === kind && r.style === style)
      const size = col === 0 ? 80 : 160
      const image = compose({ ...recipe, width: size, height: size }).image
      blit(b, resize(image, 160, 160), 35 + col * 184, 110 + row * 184)
    }
  return png(b)
}
const cards = board(order.slice(0, 4))
const full = board(order)
writeFileSync(out + '/Styles.png', cards)
writeFileSync(out + '/All-108.png', full)
const files = { 'Styles.png': cards, 'All-108.png': full }
const verified = []
for (const style of Object.keys(styles)) {
  const arts = gallery.filter((r) => r.style === style).map((r) => compose(r))
  const packed = buildPack(arts)
  for (const [name, bytes] of Object.entries(packed.files)) files[style + '/' + name] = bytes
  for (const art of arts) {
    assert.ok(art.validation.bounds)
    verified.push({ kind: art.config.kind, style, hash: art.validation.sha256 })
  }
}
files['recipes.json'] = jsonFile(gallery)
writeFileSync(out + '/Spriteforge-108.zip', zip(files))
assert.equal(new Set(verified.map((a) => a.hash)).size, 108)
console.log('Rendered', verified.length, 'distinct assets')
if (save) {
  projectId = run('project.create', { name: 'Style Atlas 0.3' }).id
  const records = []
  for (let i = 0; i < gallery.length; i += 18) {
    const items = gallery.slice(i, i + 18)
    const result = run('generator.variants', { items })
    result.assets.forEach(({ assetId, validation }, j) => {
      const { kind, style } = items[j]
      const sample = verified.find((v) => v.kind === kind && v.style === style)
      assert.equal(sample.hash, validation.sha256)
      assert.notEqual(validation.status, 'Failed')
      records.push({ assetId, kind, style, validation })
    })
  }
  const asset = records.find((r) => r.kind === 'cottage' && r.style === 'watercolor').assetId
  writeFileSync(out + '/validation.json', JSON.stringify({ projectId, asset, records }, null, 2))
  console.log({
    projectId,
    asset,
    total: records.length,
    warnings: records.filter((r) => r.validation.status === 'Warning').length,
  })
}
engine.store.db.close()
