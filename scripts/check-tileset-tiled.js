import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { resolve, join } from 'node:path'
import { unzipSync } from 'fflate'
import { bitmap, blit, decode, region } from '../core/raster.js'
import { tilesetTiledFiles } from '../core/tileset-tiled.js'

const pack = resolve(process.argv[2] ?? 'output/tileset-pilot/grass-water-godot.zip')
const files = unzipSync(await readFile(pack))
const parse = (data) => JSON.parse(Buffer.from(data).toString('utf8'))
const tileset = parse(files['tileset.json']), map = parse(files['map.json'])
const tmj = tilesetTiledFiles(tileset, map)['tiled.tmj']
if (files['tiled.tmj']) {
  const actual = parse(files['tiled.tmj']), expected = parse(tmj)
  // Legacy exports had a native placed map without editor brush metadata.
  if (!actual.tilesets[0].wangsets) {
    delete expected.tilesets[0].wangsets
    for (const tile of expected.tilesets[0].tiles)
      tile.properties = tile.properties.filter(({ name }) => name !== 'manualIsolatedStamp')
  }
  assert.deepEqual(actual, expected)
}
const tiled = parse(tmj)
const [{ data }] = tiled.layers
const [atlasInfo] = tiled.tilesets
assert.equal(tiled.layers.length, 1)
assert.equal(atlasInfo.firstgid, 1)
assert.equal(atlasInfo.image, 'atlas.png')
assert.equal(atlasInfo.wangsets?.length, 1)
assert.deepEqual(data, map.cells.map((id) => id + 1))
assert.deepEqual(atlasInfo.tiles.map(({ id }) => id), tileset.tiles.map(({ id }) => id))
assert.deepEqual(atlasInfo.tiles.find(({ id }) => id === (tileset.backgroundTileId ?? tileset.waterTileId)).properties,
  [{ name: 'material', type: 'string', value: tileset.recipe.background }])
const atlas = decode(Buffer.from(files['atlas.png']))
const expected = decode(Buffer.from(files['preview.png']))
const size = tiled.tilewidth
assert.deepEqual([atlasInfo.imagewidth, atlasInfo.imageheight], [atlas.w, atlas.h])
const reconstructed = bitmap(tiled.width * size, tiled.height * size)
data.forEach((gid, i) => {
  const id = gid - atlasInfo.firstgid
  const tile = region(atlas, id % atlasInfo.columns * size, Math.floor(id / atlasInfo.columns) * size, size, size)
  blit(reconstructed, tile, i % tiled.width * size, Math.floor(i / tiled.width) * size)
})
assert.deepEqual(reconstructed, expected)
console.log('Tiled map structure, GIDs, and reconstructed pixels: PASS')

if (process.env.TILED_RASTERIZER) {
  const dir = await mkdtemp(join(tmpdir(), 'spriteforge-tiled-'))
  try {
    await writeFile(join(dir, 'atlas.png'), files['atlas.png'])
    await writeFile(join(dir, 'tiled.tmj'), tmj)
    const run = spawnSync(resolve(process.env.TILED_RASTERIZER), ['tiled.tmj', 'rendered.png'], {
      cwd: dir, env: { ...process.env, QT_QPA_PLATFORM: process.env.QT_QPA_PLATFORM || 'offscreen' }, encoding: 'utf8', timeout: 30000,
    })
    assert.equal(run.status, 0, run.error?.message ?? run.stderr)
    const rendered = decode(await readFile(join(dir, 'rendered.png')))
    assert.deepEqual(rendered, expected)
    console.log('Native Tiled rasterizer PNG matches every preview RGBA pixel: PASS')
  } finally {
    await rm(dir, { recursive: true, force: true })
  }
}
