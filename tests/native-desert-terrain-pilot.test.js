import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {createHash} from 'node:crypto'
import {studio} from '../sdk.js'
import {decode} from '../core/raster.js'

const source=new URL('../sample/asset-production-pro/pilot7-terrain/',import.meta.url)
const sha=data=>createHash('sha256').update(data).digest('hex')
test('native desert material package preserves custom textures and every Blob47 transition on reopen',async()=>{
 const app=studio({database:':memory:'})
 try{
  const read=path=>readFile(new URL(path,source))
  const proof=JSON.parse(await read('terrain-proof.json'))
  const projectId=(await app.call('project.import_file',{data:(await read('desert-terrain.spriteforge')).toString('base64')})).result.id
  const call=(tool,args={})=>app.call(tool,{projectId,...args})
  for(const asset of proof.assets){
   const expected=await read(asset.slug+'.png')
   assert.equal(sha(expected),asset.sha256)
   const {result}=await call('render.preview',{assetId:asset.assetId})
   assert.deepEqual(Buffer.from(result.data,'base64'),expected)
   const raster=decode(expected)
   const at=(x,y)=>raster.data.readUInt32BE((32*y+x)*4)
   for(let i=0;i<32;i++){assert.equal(at(i,0),at(i,31));assert.equal(at(0,i),at(31,i))}
  }
  const version=(await call('workspace.inspect')).version
  const {result,version:v}=await call('tileset.preview',{assetId:proof.savedMapId})
  assert.equal(v,version)
  assert.equal(result.validation.seams,0)
  assert.equal(result.validation.pairsChecked,416)
  assert.equal(result.tileset.authored.assignments.length,47)
  assert.equal(result.tileset.authored.variants.length,6)
  assert.equal(sha(Buffer.from(result.data,'base64')),proof.mapSha256)
  assert.deepEqual(Buffer.from(result.sourceAtlasData,'base64'),await read('desert-blob47-atlas.png'))
  const [sand,stone]=proof.assets
  assert.deepEqual((await call('tileset.preview',{baseTiles:{foregroundAssetId:stone.assetId,backgroundAssetId:sand.assetId,variants:true},grid:proof.grid})).result,result)
 }finally{app.close()}
})
