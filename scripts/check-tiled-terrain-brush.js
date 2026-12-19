import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { unzipSync } from 'fflate'
import { Engine } from '../core/index.js'
import { decode } from '../core/raster.js'
import { layout } from '../core/terrain.js'

const order = [1, 16, 2, 32, 4, 64, 8, 128]
const grid = ['0000000', '0111000', '0111100', '0111100', '0011100', '0000000']
const rasterizer = process.env.TILED_RASTERIZER
const editor = process.env.TILED_EDITOR
const png = (data) => decode(Buffer.from(data))
const parse = (data) => JSON.parse(Buffer.from(data).toString('utf8'))
const engine = new Engine(':memory:')
const temp = await mkdtemp(join(tmpdir(), 'spriteforge-wang-'))
function success(program, args, cwd) {
  const r = spawnSync(resolve(program), args, {
    cwd, env: { ...process.env, QT_QPA_PLATFORM: process.env.QT_QPA_PLATFORM || 'offscreen' },
    encoding: 'utf8', timeout: 30_000,
  })
  assert.equal(r.status, 0, r.error?.message ?? r.stderr ?? r.stdout)
}
function checkSet(tmj, canonical, map) {
  const [inline] = tmj.tilesets
  const [set] = inline.wangsets
  const mixed = canonical.system === 'blob47'
  assert.equal(set.type, mixed ? 'mixed' : 'edge')
  assert.equal(set.colors.length, 2)
  assert.equal(inline.firstgid, 1)
  assert.deepEqual(tmj.layers[0].data, map.cells.map((id) => id + 1))
  const byId = new Map(set.wangtiles.map(({ tileid, wangid }) => [tileid, wangid]))
  assert.equal(byId.size, set.wangtiles.length)
  const { masks } = layout(canonical.system)
  assert.deepEqual(canonical.tiles.slice(0, masks.length).map(({ mask }) => mask), masks)
  for (const { id, mask, material } of canonical.tiles) {
    if (mask === 0 && material === canonical.recipe.foreground) {
      assert.equal(byId.has(id), false, 'Isolated foreground must remain a manual stamp')
      continue
    }
    const expected = order.map((bit, i) => !mixed && i % 2 ? 0 : (mask ?? 0) & bit ? 1 : 2)
    assert.deepEqual(byId.get(id), expected)
  }
  for (let y = 0; y < map.height; y++) for (let x = 0; x < map.width; x++) {
    const id = map.cells[y * map.width + x]
    if (x + 1 < map.width) {
      const other = map.cells[y * map.width + x + 1]
      assert.deepEqual([1, 2, 3].map(i => byId.get(id)[i]), [7, 6, 5].map(i => byId.get(other)[i]))
    }
    if (y + 1 < map.height) {
      const other = map.cells[(y + 1) * map.width + x]
      assert.deepEqual([3, 4, 5].map(i => byId.get(id)[i]), [1, 0, 7].map(i => byId.get(other)[i]))
    }
  }
}
try {
  const cases = [
    { system: 'edge16' }, { system: 'blob47' },
    { system: 'blob47', materialPair: 'grass-flagstone' },
    { system: 'blob47', materialPair: 'grass-soil' },
  ]
  for (const { system, materialPair } of cases) {
    const result = engine.call('tileset.export', { system, grid, ...(materialPair ? { materialPair } : {}) })
    assert.ok(result.ok, JSON.stringify(result.error))
    const files = unzipSync(Buffer.from(result.result.data, 'base64'))
    const canonical = parse(files['tileset.json']), map = parse(files['map.json'])
    const exported = parse(files['tiled.tmj'])
    checkSet(exported, canonical, map)
    if (materialPair) assert.equal(exported.tilesets[0].wangsets[0].colors[0].name,
      materialPair === 'grass-soil' ? 'Soil' : 'Flagstone')
    if (rasterizer || editor) {
      await Promise.all(['tiled.tmj', 'atlas.png'].map((file) => writeFile(join(temp, file), files[file])))
      if (rasterizer) {
        success(rasterizer, ['tiled.tmj', 'native.png'], temp)
        assert.deepEqual(png(await readFile(join(temp, 'native.png'))), png(files['preview.png']))
      }
      if (editor) {
        success(editor, ['--export-map', 'tiled.tmj', 'native.tmj'], temp)
        checkSet(parse(await readFile(join(temp, 'native.tmj'))), canonical, map)
      }
    }
    console.log((materialPair ?? system) + ': masks/variants/shared Wang bits PASS' +
      (rasterizer ? '; native Tiled pixels identical' : '') +
      (editor ? '; native Tiled re-save preserved Wang sets' : ''))
  }
} finally {
  engine.store.db.close()
  await rm(temp, { recursive: true, force: true })
}
