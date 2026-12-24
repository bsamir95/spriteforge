import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Engine} from '../core/index.js'
import {decode} from '../core/raster.js'

const file=n=>readFileSync(new URL('../sample/character-animation-original-pro/art/'+n,import.meta.url))
const sha=b=>createHash('sha256').update(b).digest('hex')
test('four authored character originals: native RGBA, distinct views, editable layers and portable source project',t=>{
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(tool,a={})=>{const r=e.call(tool,a);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
 const manifest=JSON.parse(file('proof.json')),projectId=call('project.import_file',{data:file('worker-original.spriteforge').toString('base64')}).id
 const original=e.store.load(projectId).p,allowed=new Set(Object.values(manifest.palette).map(s=>s.toLowerCase())),images=[]
 assert.deepEqual(new Set(Object.keys(manifest.assets)),new Set(['down','left','right','up']))
 for(const [direction,assetId] of Object.entries(manifest.assets)){
  const a=original.assets[assetId],r=call('render.preview',{projectId,assetId}),bytes=Buffer.from(r.data,'base64'),im=decode(bytes)
  assert.deepEqual([im.w,im.h,a.width,a.height],[32,32,32,32])
  assert.equal(sha(bytes),manifest.metrics[direction].sha256);assert.deepEqual(bytes,file(direction+'.png'))
  assert.deepEqual(a.layers.map(l=>l.name),manifest.metrics[direction].layers)
  assert.equal(manifest.version,'V2 independent side profile and hidden watering can');assert.equal(a.layers.length,18);assert.equal(a.frames.length,1)
  const can=a.layers.find(l=>l.name==='Watering can');assert.ok(can&&!can.visible);assert.ok(manifest.equipmentPivots[direction])
  let opaque=0
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){
   const at=(y*32+x)*4,alpha=im.data[at+3]
   assert.ok(alpha===0||alpha===255)
   if(alpha){opaque++;assert.ok(allowed.has('#'+im.data.subarray(at,at+3).toString('hex')));assert.ok(x>0&&x<31&&y>0&&y<31)}
  }
  assert.equal(opaque,manifest.metrics[direction].opaque);assert.ok(opaque>200)
  images.push(sha(im.data))
  const archived=file(direction+'.sfasset.zip').toString('base64'),p=call('editable_asset.preview',{projectId,data:archived})
  const restored=call('editable_asset.restore',{projectId,data:archived,fingerprint:p.fingerprint,expectedVersion:e.store.row(projectId).version})
  const copy=e.store.load(projectId).p.assets[restored.assetId]
  assert.equal(copy.layers.length,18);assert.equal(call('render.preview',{projectId,assetId:copy.id}).data,r.data)
  assert.deepEqual(e.store.load(projectId).p.assets[assetId],a)
 }
 assert.equal(new Set(images).size,4,'Every directional reference is distinct, not a repeated bitmap')
})
