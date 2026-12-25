import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {PNG} from 'pngjs'
import {createHash} from 'node:crypto'
import {replay} from '../scripts/vegetation-variation/replay.mjs'
import {studio} from '../sdk.js'

const dir=new URL('../sample/night-vegetation-variations/',import.meta.url)
const read=f=>readFileSync(new URL(f,dir))
const manifest=JSON.parse(read('manifest.json'))
const digest=b=>createHash('sha256').update(b).digest('hex')
test('native original vegetation modules replay exact PNG and per-layer results across four structural variants; real reusable guarded joins and restored sources',async t=>{
 const temp=mkdtempSync(join(tmpdir(),'sf-vegetation-variations-'));t.after(()=>rmSync(temp,{recursive:true,force:true}))
 const fresh=await replay(temp)
 assert.equal(Object.keys(manifest.sourceModules).length,12)
 assert.equal(Object.keys(fresh.sourceModules).length,12)
 assert.equal(fresh.assets.length,4)
 assert.deepEqual(fresh.pairwiseSilhouetteIoU,manifest.pairwiseSilhouetteIoU)
 assert.ok(fresh.pairwiseSilhouetteIoU.every(v=>v.iou<.7),'native relative ground-anchor silhouette variants are not recolors')
 for(const [k,s] of Object.entries(manifest.sourceModules)){
  const r=fresh.sourceModules[k]
  assert.equal(r.strokes,s.strokes);assert.equal(r.sha256,s.sha256)
  assert.deepEqual(readFileSync(join(temp,'module-'+k+'.png')),read('module-'+k+'.png'))
 }
 assert.equal(fresh.assets.reduce((n,a)=>n+a.layerCount,0),26)
 assert.equal(fresh.assets.reduce((n,a)=>n+a.attachments.length,0),12)
 assert.equal(fresh.assets.reduce((n,a)=>n+a.layers.length,0),26)
 for(const [i,v] of manifest.assets.entries()){
  const a=fresh.assets[i];assert.equal(a.slug,v.slug);assert.equal(a.sha256,v.sha256)
  assert.deepEqual(a.anchor,v.anchor);assert.deepEqual(a.collision,v.collision)
  assert.equal(a.connectedComponents,1);assert.deepEqual(a.attachments,v.attachments)
  assert.ok(a.attachments.every(c=>c.contactPixels>=c.minPixels))
  assert.deepEqual(a.layers.map(l=>[l.name,l.sha256]),v.layers.map(l=>[l.name,l.sha256]))
  assert.deepEqual(readFileSync(join(temp,v.slug+'.png')),read(v.slug+'.png'))
  for(const l of v.layers)assert.deepEqual(readFileSync(join(temp,l.file)),read(l.file))
 }
 // Proof boards are native source pixels, no interpolation.
 for(const n of ['board-native.png','board-3x.png'])assert.deepEqual(readFileSync(join(temp,n)),read(n))
 const native=PNG.sync.read(read('board-native.png')),large=PNG.sync.read(read('board-3x.png'))
 assert.deepEqual([large.width,large.height],[native.width*3,native.height*3])
 for(let y=0;y<large.height;y++)for(let x=0;x<large.width;x++)
  assert.equal(large.data.readUInt32BE((y*large.width+x)*4),native.data.readUInt32BE((Math.floor(y/3)*native.width+Math.floor(x/3))*4))
})
test('actual frozen grove archive reopens with native module sockets and exact approved assembly recipe, individual assets restore all editable layers',async t=>{
 assert.equal(digest(read(manifest.portable)),manifest.portableSha256)
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const imported=await app.call('project.import_file',{data:read(manifest.portable).toString('base64')})
 const projectId=imported.result.id,go=(tool,args={})=>app.call(tool,{projectId,...args})
 for(const s of Object.values(manifest.sourceModules)){
  const b=(await go('render.preview',{assetId:s.id})).result.data
  assert.equal(digest(Buffer.from(b,'base64')),s.sha256)
 }
 const freshId=(await app.call('project.create',{name:'Independent native vegetation restore'})).result.id
 for(const v of manifest.assets){
  assert.equal((await go('render.preview',{assetId:v.id})).result.data,read(v.slug+'.png').toString('base64'))
  const p=(await go('modular_assembly.preview',{recipe:v.recipe,expectedVersion:(await go('workspace.inspect')).version})).result
  assert.equal(digest(Buffer.from(p.data,'base64')),v.sha256)
  assert.deepEqual(p.metrics.attachmentContacts,v.attachments)
  const data=read(v.slug+'.sfasset.zip').toString('base64')
  const expectedVersion=(await app.call('workspace.inspect',{projectId:freshId})).version
  const preview=(await app.call('editable_asset.preview',{projectId:freshId,data})).result
  const saved=await app.call('editable_asset.restore',{projectId:freshId,data,fingerprint:preview.fingerprint,expectedVersion})
  assert.equal(saved.result.asset.layers.length,v.layers.length)
  assert.deepEqual(saved.result.asset.anchor,v.normalizedAnchor)
  assert.deepEqual(saved.result.asset.collision,v.collision)
  for(const [i,l] of saved.result.asset.layers.entries()){
    const actual=(await app.call('render.preview',{projectId:freshId,assetId:saved.result.assetId,layerId:l.id})).result.data
    assert.equal(digest(Buffer.from(actual,'base64')),v.layers[i].sha256)
  }
 }
})
