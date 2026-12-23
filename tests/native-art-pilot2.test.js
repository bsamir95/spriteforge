import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Engine} from '../core/index.js'
import {decode} from '../core/raster.js'
const dir=new URL('./fixtures/native-art-pilot2/',import.meta.url),read=n=>readFileSync(new URL(n,dir)),sha=b=>createHash('sha256').update(b).digest('hex')
const palette=new Set(['342A32','503C42','694936','896047','B47B52','D9A36A','EAC58A','51505B','6B6870','8A8580','ADA49A','D1C5B0','28483D','3E6548','58804D','79A15A','A9BC72','633E49','94534D','BD7459','DE9B70','31535A','47777C','70A2A0','A4C7B8','B18B52','E0B969','F1D79A'].map(s=>s.toLowerCase()))
const info=JSON.parse(read('final-inspected.json')),tech=JSON.parse(read('ab-technical.json')),variant=JSON.parse(read('variant/variant-report.json'))
const pairs={market:'market-editable.zip',ruin:'ruin.sfasset.zip',rack:'native-herbalist-workbench.sfasset.zip'}
function setup(t){const e=new Engine(':memory:');t.after(()=>e.store.db.close());const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r};return {e,call}}
function restore(call,projectId,path){const data=read(path).toString('base64'),p=call('editable_asset.preview',{projectId,data}),r=call('editable_asset.restore',{projectId,data,fingerprint:p.result.fingerprint,expectedVersion:p.version});assert.equal(r.version,p.version+1);return r.result.assetId}
test('native before/after PNGs preserve exact recorded pixels, allowed palette and transparent ruin passage',()=>{
 for(const id of Object.keys(pairs))for(const v of ['v1','final']){
  const bytes=read(v+'/'+id+'.png'),r=decode(bytes)
  assert.equal(sha(bytes),tech[id][v].sha256);assert.deepEqual([r.w,r.h],tech[id][v].size)
  let semi=0
  for(let i=0;i<r.data.length;i+=4)if(r.data[i+3]){
   assert.ok(palette.has(r.data.subarray(i,i+3).toString('hex')))
   if(r.data[i+3]!==255)semi++
  }
  assert.equal(semi,tech[id][v].semiAlpha)
 }
 const ruin=decode(read('final/ruin.png'))
 for(let y=28;y<=56;y++)for(let x=25;x<39;x++)assert.equal(ruin.data[(y*64+x)*4+3],0)
})
test('three approved native editable archives restore exact preview, layer structure and placement, then reopen',t=>{
 const {e,call}=setup(t)
 const projectId=call('project.create',{name:'Second pilot independent restore'}).result.id,ids={}
 for(const [id,file] of Object.entries(pairs)){
  const assetId=restore(call,projectId,'final/'+file),a=e.store.load(projectId).p.assets[assetId];ids[id]=assetId
  assert.deepEqual(a.pivot,info[id].pivot);assert.deepEqual(a.collision??null,info[id].collision)
  assert.deepEqual(a.layers.map(l=>({name:l.name,opacity:l.opacity,visible:l.visible})),info[id].layers)
  const before=call('render.preview',{projectId,assetId}).result.data
  assert.deepEqual(Buffer.from(before,'base64'),read('final/'+id+'.png'))
  const shadow=a.layers.find(l=>/shadow|kölg/i.test(l.name));assert.ok(shadow)
  call('layer.update',{projectId,assetId,layerId:shadow.id,patch:{visible:false}})
  const raw=decode(Buffer.from(call('render.preview',{projectId,assetId}).result.data,'base64'))
  for(let i=3;i<raw.data.length;i+=4)assert.ok(raw.data[i]===0||raw.data[i]===255)
  call('history.undo',{projectId});assert.equal(call('render.preview',{projectId,assetId}).result.data,before)
 }
 const reopened=call('project.import_file',{data:call('project.export_file',{projectId}).result.data}).result.id
 for(const [id,assetId] of Object.entries(ids))assert.deepEqual(Buffer.from(call('render.preview',{projectId:reopened,assetId}).result.data,'base64'),read('final/'+id+'.png'))
})
test('market safe canopy variant: native sparse runs, exact 679-pixel layer-only change, source, alpha, anchor and Undo/Redo preserved',t=>{
 const {e,call}=setup(t),projectId=call('project.create',{name:'Variant independent QA'}).result.id
 // The original art archive supplies the approved palette; runs themselves use exact allowed colours.
 const sourceId=restore(call,projectId,'final/market-editable.zip'),source=e.store.load(projectId).p.assets[sourceId]
 const before=call('render.preview',{projectId,assetId:sourceId}).result.data
 assert.equal(sha(Buffer.from(before,'base64')),variant.originalSha256)
 const fork=call('asset.duplicate',{projectId,assetId:sourceId,name:'Terracotta canopy QA'}).result.asset,assetId=fork.id
 const a=e.store.load(projectId).p.assets[assetId],layer=a.layers.find(l=>/cloth canopy/i.test(l.name)),raster=e.store.pixels(a,layer.pixels)
 const runs=[],map=variant.map
 for(let y=0;y<raster.h;y++)for(let x=0;x<raster.w;){
  const i=(y*raster.w+x)*4,to=raster.data[i+3]===255?map[raster.data.subarray(i,i+3).toString('hex')]:null
  if(!to){x++;continue}const start=x
  for(;x<raster.w;x++){const j=(y*raster.w+x)*4;if(raster.data[j+3]!==255||map[raster.data.subarray(j,j+3).toString('hex')]!==to)break}
  runs.push({x:start,y,length:x-start,color:to})
 }
 assert.equal(runs.length,286)
 const version=call('workspace.inspect',{projectId}).version,changed=call('draw.pixel_runs',{projectId,assetId,layerId:layer.id,runs,expectedVersion:version})
 assert.equal(changed.version,version+1);assert.equal(changed.result.changedPixels,679)
 const after=call('render.preview',{projectId,assetId}).result.data
 assert.deepEqual(Buffer.from(after,'base64'),read('variant/market-terracotta.png'))
 assert.equal(call('render.preview',{projectId,assetId:sourceId}).result.data,before)
 const copy=e.store.load(projectId).p.assets[assetId]
 assert.deepEqual(copy.pivot,source.pivot);assert.deepEqual(copy.collision,source.collision)
 for(const [i,l] of copy.layers.entries())if(l.id!==layer.id)assert.equal(l.pixels,source.layers[i].pixels)
 const old=decode(Buffer.from(before,'base64')),now=decode(Buffer.from(after,'base64'))
 let visible=0
 for(let i=0;i<old.data.length;i+=4){assert.equal(old.data[i+3],now.data[i+3]);if(!old.data.subarray(i,i+4).equals(now.data.subarray(i,i+4)))visible++}
 assert.equal(visible,679)
 call('history.undo',{projectId});assert.equal(call('render.preview',{projectId,assetId}).result.data,before)
 call('history.redo',{projectId});assert.equal(call('render.preview',{projectId,assetId}).result.data,after)
 const archived=restore(call,projectId,'variant/market-terracotta.sfasset.zip')
 assert.equal(call('render.preview',{projectId,assetId:archived}).result.data,after)
})
