import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Resvg } from '@resvg/resvg-js'
import { PNG } from 'pngjs'
import { studio } from '../sdk.js'
import { itemKitCamera, itemKitSubjects } from '../core/item-kit.js'
import { blit, bounds, decode, get, resize } from '../core/raster.js'
import { digest } from '../core/store.js'

const dir = process.argv[2] || 'output/item-kit-projection'
mkdirSync(dir, { recursive: true })
const makePng = (b) =>
  PNG.sync.write({ width: b.w, height: b.h, data: b.data }, { deflateLevel: 9, deflateStrategy: 0 })
const palette = [
  '#302334',
  '#716071',
  '#572f36',
  '#87513d',
  '#ac7148',
  '#ce9662',
  '#ecc47f',
  '#f7df9a',
  '#294e49',
  '#4e7556',
  '#79a161',
  '#b7c977',
  '#384c66',
  '#4e7982',
  '#81a7a1',
  '#c0d2b4',
  '#7c4550',
  '#ae6259',
  '#db8c73',
]
const seeds = [12, 48, 81, 139, 267, 512]
const app = studio({ database: ':memory:' })
const run = async (tool, args) => (await app.call(tool, args)).result
const render = async (kind, seed, size, mode, shadow = false) => {
  const r = await run('generator.preview', {
    kind,
    seed,
    style: 'pixel',
    width: size,
    height: size,
    resolution: 32,
    light: 'left',
    shadow,
    ...(mode === 'kit' ? { projection: 'item-kit' } : {}),
  })
  return decode(Buffer.from(r.data, 'base64'))
}
const row = ({ text, x, y, fill = '#d7e4ea', size = 13, weight = 400 }) =>
  '<text x="' +
  x +
  '" y="' +
  y +
  '" fill="' +
  fill +
  '" font-size="' +
  size +
  '" font-weight="' +
  weight +
  '">' +
  text +
  '</text>'
const rect = (x, y, w, h, fill, rx = 0) =>
  '<rect x="' +
  x +
  '" y="' +
  y +
  '" width="' +
  w +
  '" height="' +
  h +
  '" rx="' +
  rx +
  '" fill="' +
  fill +
  '"/>'
const board = (width, height, body) =>
  decode(
    Buffer.from(
      new Resvg(
        '<svg xmlns="http://www.w3.org/2000/svg" width="' +
          width +
          '" height="' +
          height +
          '" font-family="DejaVu Sans,sans-serif">' +
          body.join('') +
          '</svg>',
      )
        .render()
        .asPng(),
    ),
  )
const baseline = [],
  v2 = [],
  stats = [],
  hashes = new Set()
const allowed = palette.map((s) => parseInt(s.slice(1), 16))
const logicalColors = (b) => Array.from({ length: b.w * b.h }, (_, i) => b.data.readUInt32BE(i * 4))
try {
  await run('style.update', {
    patch: { renderer: 'pixel', palette, locked: true, outlineColor: palette[0], lighting: 'Upper left' },
  })
  for (const kind of itemKitSubjects) {
    const former = [],
      newer = []
    for (const seed of seeds) {
      const old = await render(kind, seed, 32, 'classic')
      former.push(old)
      const a = await render(kind, seed, 32, 'kit'),
        b = await render(kind, seed, 64, 'kit')
      assert.deepEqual(b.data, resize(a, 64, 64).data, kind + ' logical blocks agree at both sizes')
      assert.deepEqual((await render(kind, seed, 32, 'kit')).data, a.data, kind + ' seeded pixels repeat')
      assert.notDeepEqual(a.data, old.data, kind + ' new projection differs from Legacy')
      newer.push(a)
      for (const image of [a, b]) {
        const bbox = bounds(image),
          step = image.w / 32
        assert.ok(
          bbox &&
            bbox.x >= step &&
            bbox.y >= step &&
            bbox.x + bbox.w <= image.w - step &&
            bbox.y + bbox.h <= image.h - step,
        )
        let opaque = 0
        for (let i = 0; i < image.data.length; i += 4) {
          const alpha = image.data[i + 3]
          assert.ok(alpha === 0 || alpha === 255)
          if (alpha === 0) assert.equal(image.data.readUInt32BE(i), 0)
          else {
            opaque++
            assert.ok(allowed.includes(image.data.readUIntBE(i, 3)))
          }
        }
        assert.ok(opaque > 0 && opaque < image.w * image.h)
        const tag = kind + '-' + seed + '-' + image.w
        writeFileSync(join(dir, tag + '.png'), makePng(image))
        hashes.add(image.w + ':' + digest(image.data))
        stats.push({ kind, seed, size: image.w, bounds: bbox, opaque, sha256Rgba: digest(image.data) })
      }
    }
    const sizes = newer.map(logicalColors)
    let min = Infinity
    for (let i = 0; i < sizes.length; i++)
      for (const b of sizes.slice(i + 1))
        min = Math.min(
          min,
          b.reduce((n, p, j) => n + Number(p !== sizes[i][j]), 0),
        )
    assert.ok(min >= 3, kind + ' unique visible seed variation: ' + min)
    const withShadow = await render(kind, seeds[0], 32, 'kit', true)
    assert.notDeepEqual(withShadow.data, newer[0].data, kind + ' optional shadow visible')
    baseline.push(former)
    v2.push(newer)
    console.log(kind + ': smallest seed delta ' + min + ' logical pixels')
  }
  assert.equal(hashes.size, 72)
  const spec = {
    kind: 'lantern',
    seed: 139,
    style: 'pixel',
    width: 32,
    height: 32,
    resolution: 32,
    shadow: true,
    projection: 'item-kit',
  }
  const { assetId } = await run('generator.create', spec)
  const artifact = await run('export.reusable_asset', { assetId })
  assert.deepEqual(artifact.metadata.camera, itemKitCamera)
  assert.deepEqual(artifact.metadata.pivot, [16, 25])
  assert.equal(artifact.metadata.pixelGrid.aligned, true)
  assert.equal(artifact.metadata.generatorPixelsChanged, false)
  const { unzipSync } = await import('fflate')
  const files = unzipSync(Buffer.from(artifact.data, 'base64'))
  const lantern = join(dir, 'godot-lantern')
  mkdirSync(lantern, { recursive: true })
  for (const [file, data] of Object.entries(files)) writeFileSync(join(lantern, file), data)
} finally {
  app.close()
}

const W = 914,
  H = 620,
  left = 134,
  cell = 62
const sheet = board(W, H, [
  rect(0, 0, W, H, '#131c2a', 13),
  row({
    text: 'Spriteforge   /   A common item camera',
    x: 24,
    y: 39,
    size: 25,
    weight: 700,
    fill: '#e8ecf3',
  }),
  row({
    text: 'Same subjects, same seeds, same palette. Left = legacy. Right = Item Kit 3/4. Both shown at 1.5x.',
    x: 24,
    y: 63,
    fill: '#b3c5d4',
  }),
  ...seeds.map((n, i) =>
    row({ text: 'Seed ' + n, x: left + i * 124 + 33, y: 100, fill: '#dbcaa2', weight: 700 }),
  ),
  ...itemKitSubjects.flatMap((name, r) => [
    row({
      text: name[0].toUpperCase() + name.slice(1),
      x: 24,
      y: 145 + r * 76,
      fill: '#eef1f6',
      weight: 700,
    }),
    ...Array.from({ length: 12 }, (_, i) => rect(left + i * cell, 115 + r * 76, 58, 65, '#273344', 5)),
  ]),
  row({
    text: 'Shared orthographic camera: 26° yaw / 32° elevation. 64 px outputs preserve the 32 px drawing as exact 2× blocks.',
    x: 24,
    y: 595,
    size: 12,
    fill: '#b3c5d4',
  }),
])
for (let r = 0; r < 6; r++)
  for (let c = 0; c < 6; c++)
    for (const [mode, all] of [
      [0, baseline],
      [1, v2],
    ]) {
      const image = all[r][c],
        scale = 48
      blit(sheet, resize(image, scale, scale), left + c * 124 + mode * cell + 5, 124 + r * 76)
    }
writeFileSync(join(dir, 'before-after.png'), makePng(sheet))
writeFileSync(
  join(dir, 'manifest.json'),
  JSON.stringify(
    {
      camera: itemKitCamera,
      seeds,
      lockedPalette: palette,
      checks: {
        unique: hashes.size,
        deterministic: true,
        exact2x: true,
        usableMargins: true,
        lockedPalette: true,
        binaryAlpha: true,
        opaqueShadowStippleTested: true,
      },
      assets: stats,
    },
    null,
    2,
  ) + '\n',
)
console.log(
  'PASS 72 native exports: seeded differences, margins, alpha, palette and exact 2× palette-locked pixel blocks.',
)
