import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Engine} from '../core/index.js'
import {decode} from '../core/raster.js'
const dir=new URL('./fixtures/native-art-pilot3/',import.meta.url),read=n=>readFileSync(new URL(n,dir)),sha=b=>createHash('sha256').update(b).digest('hex')
const palette=new Set(['342A32','503C42','694936','896047','B47B52','D9A36A','EAC58A','51505B','6B6870','8A8580','ADA49A','D1C5B0','28483D','3E6548','58804D','79A15A','A9BC72','633E49','94534D','BD7459','DE9B70','31535A','47777C','70A2A0','A4C7B8','B18B52','E0B969','F1D79A'].map(s=>s.toLowerCase()))
const info=JSON.parse(read('final-inspected.json')),tech=JSON.parse(read('ab-technical.json'))
const pairs={alder:'alder.sfasset.zip',juniper:'juniper.sfasset.zip',slate:'slate-editable.zip',sandstone:'sandstone-editable.zip'}
function setup(t){const e=new Engine(':memory:');t.after(()=>e.store.db.close());const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r};return {e,call}}
function restore(call,projectId,path){const data=read(path).toString('base64'),p=call('editable_asset.preview',{projectId,data}),r=call('editable_asset.restore',{projectId,data,fingerprint:p.result.fingerprint,expectedVersion:p.version});assert.equal(r.version,p.version+1);return r.result.assetId}
test('native before/after PNGs preserve exact recorded pixels, allowed palette and exact alpha and palette',()=>{
 for(const id of Object.keys(pairs))for(const v of Object.keys(tech[id])){
  const bytes=read(v+'/'+id+'.png'),r=decode(bytes)
  assert.equal(sha(bytes),tech[id][v].sha256);assert.deepEqual([r.w,r.h],tech[id][v].size)
  let semi=0
  for(let i=0;i<r.data.length;i+=4)if(r.data[i+3]){
   assert.ok(palette.has(r.data.subarray(i,i+3).toString('hex')))
   if(r.data[i+3]!==255)semi++
  }
  assert.equal(semi,tech[id][v].semiAlpha)
 }
 // Each detail brush preserves full source alpha and canvas.
 for(const id of Object.keys(pairs)){
  const base=decode(read('plain/'+id+'.png'))
  for(const v of ['tool',...(tech[id].volume70?['volume70']:[])]){
   const out=decode(read(v+'/'+id+'.png'))
   assert.deepEqual([out.w,out.h],[base.w,base.h])
   for(let i=3;i<base.data.length;i+=4)assert.equal(out.data[i],base.data[i])
  }
 }

})
test('four pilot native editable archives restore exact preview, layer structure and placement, then reopen',t=>{
 const {e,call}=setup(t)
 const projectId=call('project.create',{name:'Third pilot independent restore'}).result.id,ids={}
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
