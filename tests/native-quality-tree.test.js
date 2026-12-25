import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import {createHash} from 'node:crypto'
import {PNG} from 'pngjs'
import {studio} from '../sdk.js'
import {makeTree,palette} from '../scripts/native-quality/tree-pilot.js'

const dir=new URL('../sample/native-quality/tree/',import.meta.url)
const read=name=>readFileSync(new URL(name,dir))
const before=readFileSync(new URL('../sample/nature-pro/tree.png',import.meta.url))
const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
const pinned=JSON.parse(read('metrics.json'))
const recipe=JSON.parse(read('recipe.json'))

test('old oak native recipe independently recreates frozen pixels and proof at 1x and 4x',async t=>{
 const temp=mkdtempSync(join(tmpdir(),'sf-native-tree-'));t.after(()=>rmSync(temp,{recursive:true,force:true}))
 const metrics=await makeTree(temp)
 assert.deepEqual(metrics,pinned)
 assert.equal(digest(before),pinned.beforeSha256)
 assert.notEqual(pinned.beforeSha256,pinned.candidateSha256)
 for(const name of ['old-oak.png','metrics.json','recipe.json','before-after-1x.png','before-after-4x.png','layer-0.png','layer-1.png','layer-2.png','layer-3.png','layer-4.png'])
   assert.deepEqual(readFileSync(join(temp,name)),read(name),name)
 const a=PNG.sync.read(read('before-after-1x.png')),b=PNG.sync.read(read('before-after-4x.png'))
 assert.equal(b.width,a.width*4);assert.equal(b.height,a.height*4)
 for(let y=0;y<b.height;y++)for(let x=0;x<b.width;x++){
   const i=(y*b.width+x)*4,j=(Math.floor(y/4)*a.width+Math.floor(x/4))*4
   assert.equal(b.data.readUInt32BE(i),a.data.readUInt32BE(j))
 }
 const png=PNG.sync.read(read('old-oak.png')),allowed=new Set(palette.map(c=>c.slice(1).toLowerCase()))
 assert.deepEqual([png.width,png.height],[64,80])
 for(let i=0;i<png.data.length;i+=4){
   assert.ok(png.data[i+3]===0||png.data[i+3]===255)
   if(png.data[i+3])assert.ok(allowed.has(png.data.subarray(i,i+3).toString('hex')))
 }
})
test('old oak archive restores true editable layers, exact position metadata and non-destructive visibility/Undo',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const projectId=(await app.call('project.create',{name:'Old oak archive independent verification'})).result.id
 const go=(tool,args={})=>app.call(tool,{projectId,...args})
 const data=read('old-oak.sfasset.zip').toString('base64')
 const {result:preview,version}=await go('editable_asset.preview',{data})
 assert.equal(preview.metadata.layerCount,5)
 const {result:{assetId}}=await go('editable_asset.restore',{data,fingerprint:preview.fingerprint,expectedVersion:version})
 const a=(await go('asset.inspect',{assetId})).result.asset
 assert.deepEqual(a.pivot,recipe.anchor)
 assert.deepEqual(a.anchor,recipe.anchor)
 assert.deepEqual(a.collision,recipe.collision)
 assert.deepEqual(a.layers.map(x=>x.name),recipe.layers.map(x=>x.name))
 const native=(await go('render.preview',{assetId})).result.data
 assert.deepEqual(Buffer.from(native,'base64'),read('old-oak.png'))
 for(let i=0;i<a.layers.length;i++){
   const actual=(await go('render.preview',{assetId,layerId:a.layers[i].id})).result.data
   assert.deepEqual(Buffer.from(actual,'base64'),read('layer-'+i+'.png'))
 }
 await go('layer.update',{assetId,layerId:a.layers[0].id,patch:{visible:false}})
 assert.notEqual((await go('render.preview',{assetId})).result.data,native)
 await go('history.undo')
 assert.equal((await go('render.preview',{assetId})).result.data,native)
 const reopened=(await app.call('project.import_file',{data:(await go('project.export_file')).result.data})).result.id
 assert.equal((await app.call('render.preview',{projectId:reopened,assetId})).result.data,native)
 assert.equal(digest(readFileSync(new URL('../sample/nature-pro/tree.png',import.meta.url))),pinned.beforeSha256)
})
