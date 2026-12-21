import test from 'node:test'
import assert from 'node:assert/strict'
import { decode } from '../core/raster.js'
import { Engine } from '../core/index.js'
import { itemKitCamera, itemKitFrontCamera, itemKitSubjects } from '../core/item-kit.js'
import { render } from '../sdk.js'

const classic = {
  kind: 'lantern',
  style: 'pixel',
  seed: 193,
  width: 32,
  height: 32,
  resolution: 32,
  shadow: false,
  accent: '#5bb7a3',
  light: 'left',
}

test('explicit item-kit recipes use one actual camera, preserve old recipes, and refuse unsupported inputs', () => {
  const old = render(classic)
  assert.equal(old.validation.sha256, 'b58b994a305e45bcc00376b0d40d3d89582da074f3d332703cb43475a768f1c8')
  const newRecipe = { ...classic, projection: 'item-kit' }
  const current = render(newRecipe)
  assert.notEqual(current.validation.sha256, old.validation.sha256)
  assert.equal(current.validation.sha256,'e9f59d2e1e5ceacd517d5f784b464ae0419faecf2ba3e58cd5e2ee32f5c9ab8a')
  assert.deepEqual(render({...newRecipe,camera:itemKitCamera}).png,current.png)
  assert.equal(current.validation.status, 'Passed')
  assert.ok(current.layers.length > 2)
  const immutable = JSON.stringify(current.recipe)
  assert.deepEqual(render(JSON.parse(immutable)).png, current.png)
  for (const patch of [
    { kind: 'oak' },
    { style: 'watercolor' },
    { revision: 1 },
    { width: 96, height: 96 },
    { resolution: 80 },
    { width: 64 },
  ]) {
    assert.throws(() => render({ ...newRecipe, ...patch }), /Item Kit requires/)
  }
  assert.deepEqual(decode(render(classic).png).data, decode(old.png).data)
})

test('catalog exposes support; generated asset and portable reopen retain pivot and projection', (t) => {
  const e = new Engine(':memory:')
  t.after(() => e.store.db.close())
  const call = (tool, args = {}) => {
    const r = e.call(tool, args)
    assert.ok(r.ok, r.error?.message)
    return r.result
  }
  const {cameras,projectGeometry,projectGeometryExample,...kit}=call('generator.catalog').itemKit
  assert.deepEqual(cameras,{'three-quarter':itemKitCamera,front:itemKitFrontCamera})
  assert.deepEqual(projectGeometry.perspectives,['Three-quarter','Front'])
  assert.deepEqual(projectGeometry.pixelScales,[1,2])
  assert.equal(projectGeometryExample.geometrySource,'project')
  assert.deepEqual(kit, {
    projection: 'item-kit',
    subjects: itemKitSubjects,
    sizes: [32, 64],
    resolution: 32,
    style: 'pixel',
    camera: itemKitCamera,
    framing: { full: { subjects: ['potion', 'mushroom', 'chest'] } },
    revision: 2,
    example: {
      kind: 'lantern',
      style: 'pixel',
      width: 32,
      height: 32,
      resolution: 32,
      projection: 'item-kit',
      seed: 193,
    },
  })
  const { assetId } = call('generator.create', {
    ...classic,
    projection: 'item-kit',
    width: 64,
    height: 64,
  })
  const original = call('export.reusable_asset', { assetId }).metadata
  assert.deepEqual(original.pivot, [32, 50])
  assert.deepEqual(original.camera, itemKitCamera)
  assert.equal(original.recipe.projection, 'item-kit')
  assert.equal(original.pixelGrid.step, 2)
  const archive = call('project.export_file')
  const { id: projectId } = call('project.import_file', { data: archive.data })
  assert.deepEqual(call('export.reusable_asset', { projectId, assetId }).metadata, original)
})
