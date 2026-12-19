import test from 'node:test'
import assert from 'node:assert/strict'
import { unzipSync } from 'fflate'
import { studio } from '../sdk.js'
import { bitmap, decode, png, region, set } from '../core/raster.js'
import { brickPair } from '../scripts/fixtures/base-tiles/brick.js'

const b64 = image => png(image).toString('base64')
const grid = ['00000000','01111110','01110110','01111110','00110000','00000000']
const bytes = data => Buffer.from(data,'base64')

test('two base tiles deterministically produce all Blob47 roles, preserve pixels, and roundtrip as an authored project', async t => {
  const app = studio({ database: ':memory:' })
  t.after(() => app.close())
  const call = async (tool, args) => (await app.call(tool, args)).result
  const { foreground, background, baseTiles } = brickPair()
  const before = await call('workspace.inspect')
  const args = { baseTiles, grid }
  const preview = await call('tileset.preview', args)
  assert.deepEqual(await call('tileset.preview', args), preview)
  assert.deepEqual(await call('workspace.inspect'), before)
  assert.equal(preview.tileset.authored.assignments.length, 47)
  assert.equal(preview.validation.pairsChecked, 392)
  assert.equal(preview.validation.seams, 0)
  assert.equal(preview.validation.status, 'Passed')
  assert.deepEqual(preview.map.grid, grid)
  const src = decode(bytes(preview.sourceAtlasData))
  const extract = id => region(src,(id%8)*32,Math.floor(id/8)*32,32,32)
  assert.deepEqual(extract(preview.tileset.lookup[255]), foreground)
  assert.deepEqual(extract(48), background)
  for (const { tileId } of preview.tileset.authored.assignments) {
    const tile = extract(tileId)
    for (let i=0; i<tile.data.length; i+=4) {
      const pixel = tile.data.readUInt32BE(i)
      assert.ok([foreground, background].some(source => source.data.readUInt32BE(i) === pixel))
    }
  }
  const front = (await call('image.import',{name:'Brick',png:baseTiles.foregroundPng})).assetId
  const back = (await call('image.import',{name:'Earth',png:baseTiles.backgroundPng})).assetId
  const ids = { foregroundAssetId:front, backgroundAssetId:back }
  assert.deepEqual(await call('tileset.preview',{baseTiles:ids,grid}),preview)
  const saved = await call('tileset.save',{baseTiles:ids,grid})
  assert.deepEqual(await call('tileset.preview',{assetId:saved.assetId}),preview)
  const zip = await call('tileset.export',{assetId:saved.assetId})
  const files = unzipSync(bytes(zip.data))
  assert.deepEqual(Buffer.from(files['source-atlas.png']),bytes(preview.sourceAtlasData))
  const imported = await call('tileset.import',{data:zip.data})
  assert.deepEqual(await call('tileset.preview',{assetId:imported.assetId}),preview)
})

test('base tile input rejects mismatched joins, alpha, dimensions, and conflicts without writing', async t => {
  const app = studio({ database: ':memory:' })
  t.after(() => app.close())
  const { foreground, baseTiles } = brickPair()
  const before = await app.call('workspace.inspect')
  const fails = (args, pattern) => assert.rejects(app.call('tileset.save',args),pattern)
  await fails({baseTiles,seed:4},/choose/i)
  await fails({baseTiles:{...baseTiles,foregroundPng:b64(bitmap(16,16))}},/32×32/)
  await fails({baseTiles:{...baseTiles,foregroundPng:baseTiles.backgroundPng}},/must differ/)
  const alpha = Buffer.from(foreground.data)
  alpha[3] = 254
  await fails({baseTiles:{...baseTiles,foregroundPng:b64({...foreground,data:alpha})}},/alpha|opaque/i)
  set(foreground,12,0,[255,125,86,255])
  await fails({baseTiles:{...baseTiles,foregroundPng:b64(foreground)}},/north\/south edges differ at pixel 13/i)
  const after = await app.call('workspace.inspect')
  assert.equal(after.version,before.version)
  assert.deepEqual(after.result,before.result)
})
