import assert from 'node:assert/strict'
import test from 'node:test'
import { zipSync, unzipSync } from 'fflate'
import { mossyStoneTile } from '../core/mossy-path-art.js'
import { decode, region } from '../core/raster.js'
import { studio } from '../sdk.js'
import { trailGrid } from '../scripts/fixtures/terrain-variety.js'

test('the two trail presets share five grass tiles and provide five seamless surface variants, including cracked stone', async () => {
  const app = studio({ database: ':memory:' })
  const call = async (tool, args) => (await app.call(tool, args)).result
  try {
    const grid = trailGrid(), grass = []
    for (const [materialPair, foreground, revision] of [['grass-flagstone', 'stone', 6], ['grass-soil', 'soil', 7]]) {
      const args = { materialPair, seed: 271, grid }
      const a = await call('tileset.preview', args)
      assert.equal(a.tileset.recipe.rendererRevision, revision)
      assert.equal(a.validation.status, 'Passed')
      assert.equal(a.validation.seams, 0)
      assert.equal(a.validation.variants.seams, 0)
      assert.equal(a.validation.variants.distinctGrass, 5)
      assert.equal(a.validation.variants[foreground === 'stone' ? 'distinctStone' : 'distinctSoil'], 5)
      assert.deepEqual(Object.values(a.validation.variants.distinctTransitions), [3, 3, 3, 3])
      for (const tileId of [...a.tileset.variants.grass, ...a.tileset.variants[foreground]]) assert.ok(a.map.cells.includes(tileId), `Missing surface sample ${tileId}`)
      const img = decode(Buffer.from(a.atlasData, 'base64'))
      const tile = id => region(img, id % a.tileset.columns * 32, Math.floor(id / a.tileset.columns) * 32, 32, 32).data
      grass.push(a.tileset.variants.grass.map(tile))

      if (foreground === 'stone') {
        a.tileset.variants.stone.forEach((id, variant) => {
          const plain = mossyStoneTile(32, 271, variant, a.tileset.recipe.profile, { varied: true })
          const actual = tile(id)
          let changed = 0
          for (let i = 0; i < plain.data.length; i += 4)
            if (plain.data.readUInt32BE(i) !== actual.readUInt32BE(i)) changed++
          if (variant === 1 || variant === 3) assert.ok(changed > 0 && changed < 15, 'An intentional interior hairline crack')
          else assert.equal(changed, 0)
        })
      }

      const rerun = await call('tileset.preview', { recipe: a.tileset.recipe, grid })
      assert.deepEqual(rerun.map.sha256, a.map.sha256)
      const other = await call('tileset.preview', { ...args, seed: 272 })
      assert.notEqual(other.map.sha256.rgba, a.map.sha256.rgba)
      const saved = await call('tileset.save', args)
      const reopened = await call('tileset.preview', { assetId: saved.assetId })
      assert.deepEqual(reopened.map.sha256, a.map.sha256)
      const pack = await call('tileset.export', { assetId: saved.assetId })
      const files = unzipSync(Buffer.from(pack.data, 'base64'))
      const imported = await call('tileset.import', { data: pack.data })
      assert.deepEqual(imported.map.sha256, a.map.sha256)
      assert.ok(files['terrain-editable.tres'] && files['terrain-editable.tscn'])
      assert.equal(JSON.parse(Buffer.from(files['tiled.tmj'])).tilesets[0].wangsets[0].colors[0].name,
        foreground === 'stone' ? 'Flagstone' : 'Soil')
      delete files['terrain-editable.tres']
      delete files['terrain-editable.tscn']
      const noEditor = await call('tileset.import', { data: Buffer.from(zipSync(files)).toString('base64') })
      assert.deepEqual(noEditor.map.sha256, a.map.sha256)
    }
    // Same grass palette, seed and variants remain interoperable between the
    // separate two-material presets; this is not a three-material brush.
    assert.deepEqual(grass[0], grass[1])
  } finally { await app.close() }
})
