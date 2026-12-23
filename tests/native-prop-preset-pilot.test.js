import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {studio} from '../sdk.js'

const base=new URL('../sample/asset-production-pro/pilot6-presets/',import.meta.url)
test('frozen native two-map preset proof reopens and replays both families without exemplars',async()=>{
  const app=studio({database:':memory:'})
  try {
    const file=await readFile(new URL('two-map-preset-proof.spriteforge',base))
    const proof=JSON.parse(await readFile(new URL('preset-proof.json',base),'utf8'))
    const projectId=(await app.call('project.import_file',{data:file.toString('base64')})).result.id
    const call=(tool,args={})=>app.call(tool,{projectId,...args})
    const listing=await call('scene.prop_brush_preset.list')
    assert.deepEqual(listing.result.presets,proof.presets)
    assert.equal(listing.result.total,2)
    const version=listing.version
    let count=0
    for(const map of proof.maps){
      const original=await call('scene.stage.preview',{assetId:map.originalAssetId})
      assert.equal(original.result.scene.props.length,0)
      let scene=original.result.scene
      for(const record of map.records){
        const replay=await call('scene.prop_brush_preset.preview',{presetId:record.presetId,scene,points:record.points})
        assert.equal(replay.version,version)
        const {data,...metrics}=replay.result
        assert.deepEqual(metrics,record.metrics)
        scene=metrics.scene
        count+=metrics.placed
      }
      assert.deepEqual(scene,map.final)
      const {result}=await call('scene.stage.preview',{scene})
      const expected=await readFile(new URL(map.slug+'-native.png',base))
      assert.deepEqual(Buffer.from(result.data,'base64'),expected)
      assert.equal((await call('scene.stage.preview',{assetId:map.savedAssetId})).result.data,result.data)
    }
    assert.equal(count,26)
    assert.equal((await call('workspace.inspect')).version,version)
    assert.deepEqual(await readFile(new URL('two-map-preset-proof.spriteforge',base)),file)
  } finally { app.close() }
})
