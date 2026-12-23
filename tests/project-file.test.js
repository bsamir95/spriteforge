import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'

function call(engine, tool, args = {}) {
  const result = engine.call(tool, args)
  assert.ok(result.ok, tool + ': ' + result.error?.message)
  return result.result
}
const preview = (engine, projectId, assetId, frame = 0) =>
  call(engine, 'render.preview', { projectId, assetId, frame }).data

test('editable project opens in a separate database with animation, vector data and references intact', () => {
  const source = new Engine(':memory:'),
    destination = new Engine(':memory:')
  try {
    const { assetId } = call(source, 'generator.create_character', { motion: 'set' })
    const map = call(source, 'scene.generate_environment', { cols: 8, rows: 6, sources: ['oak'] })
    const vector = call(source, 'asset.create', { name: 'Vector', width: 32, height: 32 })
    call(source, 'vector.draw', {
      assetId: vector.assetId,
      paths: [{ d: 'M 2 2 L 25 2 L 12 25 Z', fill: '#ff0000' }],
    })
    const data = call(source, 'project.export_file').data
    const imported = call(destination, 'project.import_file', { data })
    assert.notEqual(imported.id, 'woodland')
    const before = source.store.load('woodland').p,
      after = destination.store.load(imported.id).p
    assert.equal(after.assets[assetId].layers.length, 17)
    assert.deepEqual(after.assets[assetId].frames, before.assets[assetId].frames)
    assert.deepEqual(after.assets[map.assetId].grid, before.assets[map.assetId].grid)
    assert.deepEqual(after.assets[map.assetId].references, ['oak'])
    assert.equal(preview(source, 'woodland', assetId, 13), preview(destination, imported.id, assetId, 13))
    const originalSvg = call(source, 'export.svg', { assetId: vector.assetId })
    const restoredSvg = call(destination, 'export.svg', { projectId: imported.id, assetId: vector.assetId })
    assert.equal(originalSvg.data, restoredSvg.data)
    call(destination, 'draw.stroke', {
      projectId: imported.id,
      assetId,
      frame: 0,
      points: [[1, 1]],
      color: '#ff00ff',
    })
    assert.notEqual(preview(source, 'woodland', assetId), preview(destination, imported.id, assetId))
    const archive = JSON.parse(Buffer.from(data, 'base64'))
    archive.blobs[Object.keys(archive.blobs)[0]] = 'YQ=='
    const count = destination.store.db.prepare('SELECT count(*) AS n FROM projects').get().n
    assert.equal(
      destination.call('project.import_file', {
        data: Buffer.from(JSON.stringify(archive)).toString('base64'),
      }).ok,
      false,
    )
    assert.equal(destination.store.db.prepare('SELECT count(*) AS n FROM projects').get().n, count)
  } finally {
    source.store.db.close()
    destination.store.db.close()
  }
})

test('character options change hair and equipment throughout animations', () => {
  const e = new Engine(':memory:')
  try {
    const basic = call(e, 'generator.create_character', { motion: 'set' })
    const customized = call(e, 'generator.create_character', {
      motion: 'set',
      hair: '#e2c142',
      hairstyle: 'long',
      outfit: '#834cc4',
      backpack: false,
      feather: false,
      showScarf: false,
    })
    for (const name of ['Backpack', 'Feather', 'Scarf', 'Scarf tail'])
      assert.equal(customized.asset.layers.find((l) => l.name === name).visible, false)
    assert.equal(customized.asset.frames.length, 24)
    for (const frame of [0, 8, 17]) {
      assert.notEqual(
        preview(e, 'woodland', basic.assetId, frame),
        preview(e, 'woodland', customized.assetId, frame),
      )
      assert.equal(customized.asset.frames[frame].tag, basic.asset.frames[frame].tag)
    }
    const restored = call(e, 'project.import_file', { data: call(e, 'project.export_file').data })
    assert.equal(
      preview(e, restored.id, customized.assetId, 17),
      preview(e, 'woodland', customized.assetId, 17),
    )
  } finally {
    e.store.db.close()
  }
})


test('maximum 1024px native map project reopens and rejects noncanonical blob padding or wrong digest atomically',()=>{
  const source=new Engine(':memory:'),destination=new Engine(':memory:')
  try {
    const projectId=call(source,'project.create',{name:'Large native map'}).id
    const grid=Array.from({length:32},(_,y)=>y>=8&&y<24?'00000011111111111111111111000000':'0'.repeat(32))
    const saved=call(source,'tileset.save',{projectId,materialPair:'grass-soil',grid})
    const original=call(source,'tileset.preview',{projectId,assetId:saved.assetId})
    assert.equal(original.map.width,32);assert.equal(original.map.height,32)
    const data=call(source,'project.export_file',{projectId}).data
    const imported=call(destination,'project.import_file',{data})
    const restored=call(destination,'tileset.preview',{projectId:imported.id,assetId:saved.assetId})
    assert.deepEqual(restored,original)
    const archive=JSON.parse(Buffer.from(data,'base64'))
    const key=archive.project.assets[saved.assetId].layers[0].pixels
    const encoded=archive.blobs[key],raw=Buffer.from(encoded,'base64')
    assert.equal(raw.length,1024*1024*4)
    assert.ok(encoded.endsWith('=='))
    const chars='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
    // Alter only unused padding bits: Node decodes this spelling to the same
    // bytes and digest, but the archive convention requires canonical Base64.
    const tail=chars.indexOf(encoded.at(-3))
    assert.equal(tail%16,0)
    const noncanonical=encoded.slice(0,-3)+chars[tail+1]+'=='
    assert.deepEqual(Buffer.from(noncanonical,'base64'),raw)
    const changed=Buffer.from(raw);changed[17]^=1
    const variants=[
      [noncanonical,/encoding/],
      [encoded.slice(0,-1)+'A',/encoding|Invalid project blob/],
      ['!'+encoded.slice(1),/encoding/],
      [changed.toString('base64'),/Invalid project blob/],
    ]
    const projectCount=destination.store.db.prepare('SELECT count(*) AS n FROM projects').get().n
    const blobCount=destination.store.db.prepare('SELECT count(*) AS n FROM blobs').get().n
    for(const [corrupt,pattern] of variants){
      archive.blobs[key]=corrupt
      const out=destination.call('project.import_file',{data:Buffer.from(JSON.stringify(archive)).toString('base64')})
      assert.equal(out.ok,false)
      assert.match(out.error.message,pattern)
      assert.equal(destination.store.db.prepare('SELECT count(*) AS n FROM projects').get().n,projectCount)
      assert.equal(destination.store.db.prepare('SELECT count(*) AS n FROM blobs').get().n,blobCount)
    }
    assert.deepEqual(call(destination,'tileset.preview',{projectId:imported.id,assetId:saved.assetId}),original)
  }finally{source.store.db.close();destination.store.db.close()}
})
