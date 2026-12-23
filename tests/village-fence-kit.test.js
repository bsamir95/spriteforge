import assert from 'node:assert/strict'
import test from 'node:test'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {studio} from '../sdk.js'
import {decode} from '../core/raster.js'

const kitDir='sample/asset-production-pro/pilot13-village-fence'
const load=name=>readFile(join(kitDir,name))

test('native village fence kit archives, actual modular combos and scene preserve their pixels',async()=>{
 const app=studio({database:':memory:'})
 try{
  const kit=JSON.parse(await load('fence-kit-proof.json')),assembly=JSON.parse(await load('modular-fence-proof.json'))
  assert.equal(kit.items.length,5);assert.equal(assembly.output.length,3)
  const projectId=(await app.call('project.import_file',{data:(await load('village-fence-kit.spriteforge')).toString('base64')})).result.id
  const rpc=async(tool,args={})=>app.call(tool,{projectId,...args})
  const go=async(tool,args={})=>(await rpc(tool,args)).result
  const original=new Map()
  for(const s of kit.items){
   const expected=(await load(s.slug+'.png')).toString('base64')
   assert.equal((await go('render.preview',{assetId:s.assetId})).data,expected)
   original.set(s.assetId,expected)
   const info=(await go('asset.inspect',{assetId:s.assetId})).asset
   assert.equal(info.layers.length,3);assert.deepEqual(info.anchor,s.pivot);assert.deepEqual(info.collision,s.collision)
   const zip=(await load(s.slug+'.sfasset.zip')).toString('base64')
   assert.equal((await go('editable_asset.preview',{data:zip})).data,expected)
  }
  const scene=(await go('scene.stage.preview',{assetId:kit.savedId})).data
  // Scene proof PNG was written via the same native raster encoder.
  assert.deepEqual(decode(Buffer.from(scene,'base64')).data,decode(await load('fence-paddock-native.png')).data)
  for(const s of assembly.output){
   const expected=(await load(s.slug+'.png')).toString('base64'),version=(await rpc('workspace.inspect')).version
   const preview=await go('modular_assembly.preview',{recipe:s.recipe,expectedVersion:version});assert.equal(preview.data,expected)
   const built=await go('modular_assembly.apply',{recipe:s.recipe,expectedVersion:version,fingerprint:preview.fingerprint})
   const created=(await go('asset.inspect',{assetId:built.assetId})).asset
   assert.equal(created.layers.length,s.layerCount);assert.equal((await go('render.preview',{assetId:built.assetId})).data,expected)
   if(s.slug.includes('open-gap')||s.slug.includes('corner'))assert.equal(created.collision,undefined,'Do not invent one closed barrier for a gap or corner')
   const zip=(await load(s.slug+'.sfasset.zip')).toString('base64')
   assert.equal((await go('editable_asset.preview',{data:zip})).data,expected)
   await go('history.undo');await assert.rejects(go('asset.inspect',{assetId:built.assetId}))
  }
  for(const [assetId,pixels] of original)assert.equal((await go('render.preview',{assetId})).data,pixels)
 }finally{app.close()}
})
