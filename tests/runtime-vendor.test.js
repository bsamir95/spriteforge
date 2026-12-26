import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { unzipSync } from 'fflate'
import { studio } from '../sdk.js'
import { phaserVendor } from '../core/phaser-runtime-vendor.js'
import { testServer } from '../scripts/test-server.js'
import { verifyVendorRuntime, vendorFiles } from '../scripts/vendor-runtime.js'

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const expected = name => vendorFiles.find(f => f.path === 'core/vendor/' + name).sha256

test('runtime vendor distributions and both intact upstream licenses match exact reviewed development package bytes', () => {
  assert.equal(verifyVendorRuntime().length, 4)
  const first = phaserVendor()
  assert.equal(sha(first.script), expected('phaser/phaser.min.js'))
  assert.equal(sha(first.license), expected('phaser/LICENSE.md'))
  first.script[0] ^= 255
  first.license[0] ^= 255
  const second = phaserVendor()
  assert.equal(sha(second.script), expected('phaser/phaser.min.js'))
  assert.equal(sha(second.license), expected('phaser/LICENSE.md'))
})

test('actual scene and standalone terrain world Phaser export preserve vendor script and license byte-for-byte', async t => {
  const app = studio({ database: ':memory:' })
  t.after(() => app.close())
  const call = async (tool, args = {}) => (await app.call(tool, args)).result
  const map = await call('tileset.save', { materialPair: 'grass-soil', grid:['0000','0110','0110','0000'] })
  const scene = await call('scene.stage.export', { scene:{mapId:map.assetId,spawn:[0,0],blocked:[],props:[]},target:'phaser' })
  const a = unzipSync(Buffer.from(scene.data,'base64'))
  const {recipe}=await call('terrain.world.example')
  const world = await call('terrain.world.engine_export', { recipe,target:'phaser' })
  const b = unzipSync(Buffer.from(world.data,'base64'))
  assert.equal(sha(a['vendor/phaser.min.js']), expected('phaser/phaser.min.js'))
  assert.equal(sha(a['vendor/PHASER-LICENSE.md']), expected('phaser/LICENSE.md'))
  assert.deepEqual(a['vendor/phaser.min.js'], b['phaser.js'])
  assert.deepEqual(a['vendor/PHASER-LICENSE.md'], b['PHASER-LICENSE.md'])
})

test('production local HTTP router serves the same reviewed Lucide UMD bytes', {timeout:120000}, async t => {
  const server = await testServer(':memory:', ['cli.js', 'serve'])
  t.after(() => server.stop())
  const response = await fetch(server.url + '/icons.js', {signal:AbortSignal.timeout(30000)})
  assert.equal(response.status,200)
  assert.match(response.headers.get('content-type'),/javascript/)
  assert.equal(sha(Buffer.from(await response.arrayBuffer())), expected('lucide/lucide.min.js'))
})
