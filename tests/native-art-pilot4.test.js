import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Engine} from '../core/index.js'
import {decode} from '../core/raster.js'
const dir=new URL('./fixtures/native-art-pilot4/',import.meta.url),read=n=>readFileSync(new URL(n,dir)),sha=b=>createHash('sha256').update(b).digest('hex')
const manifest=JSON.parse(read('manifest.json')),tech=JSON.parse(read('technical.json')),palette=new Set(manifest.palette)
function setup(t){const e=new Engine(':memory:');t.after(()=>e.store.db.close());const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r};return {e,call}}
function restore(call,projectId,path){const data=read(path).toString('base64'),p=call('editable_asset.preview',{projectId,data}),r=call('editable_asset.restore',{projectId,data,fingerprint:p.result.fingerprint,expectedVersion:p.version});assert.equal(r.version,p.version+1);return r.result.assetId}
function alpha(r,pivot,mirror=false){const out=new Set(),ax=Math.round(r.w*pivot[0]),ay=Math.round(r.h*pivot[1]);for(let y=0;y<r.h;y++)for(let x=0;x<r.w;x++)if(r.data[(y*r.w+x)*4+3]===255)out.add((mirror?ax-x:x-ax)+','+(y-ay));return out}
const dx=(a,b)=>[...a].filter(v=>!b.has(v)).length+[...b].filter(v=>!a.has(v)).length
test('native family variation hashes, shared palette and actual non-mirrored silhouette',()=>{
 for(const g of manifest.groups){
  const base=decode(read(g.assets[0].path))
  for(const a of g.assets){
   const bytes=read(a.path),r=decode(bytes)
   assert.equal(sha(bytes),tech[a.id].sha256)
   assert.deepEqual([r.w,r.h],tech[a.id].size)
   for(let i=0;i<r.data.length;i+=4)if(r.data[i+3])assert.ok(palette.has(r.data.subarray(i,i+3).toString('hex')))
   if(a.id!==g.assets[0].id){
    assert.equal(dx(alpha(r,a.pivot),alpha(base,g.assets[0].pivot)),tech[a.id].opaqueMaskXorBase)
    assert.equal(dx(alpha(r,a.pivot),alpha(base,g.assets[0].pivot,true)),tech[a.id].opaqueMaskXorMirror)
    assert.ok(tech[a.id].opaqueMaskXorBase>0 && tech[a.id].opaqueMaskXorMirror>0)
   }
  }
 }
})
test('editable variants and originals restore independently, with placement, alpha, exact Undo and project roundtrip',t=>{
 const {e,call}=setup(t),projectId=call('project.create',{name:'Fourth pilot independent restore'}).result.id,ids={}
 for(const g of manifest.groups)for(const a of g.assets){
  const assetId=restore(call,projectId,a.archive),asset=e.store.load(projectId).p.assets[assetId];ids[a.id]=assetId
  assert.deepEqual(asset.pivot,a.pivot);assert.deepEqual(asset.collision??null,a.collision)
  const before=call('render.preview',{projectId,assetId}).result.data;assert.deepEqual(Buffer.from(before,'base64'),read(a.path))
  const shadow=asset.layers.find(l=>/shadow|kölg/i.test(l.name));assert.ok(shadow)
  call('layer.update',{projectId,assetId,layerId:shadow.id,patch:{visible:false}})
  const raw=decode(Buffer.from(call('render.preview',{projectId,assetId}).result.data,'base64'))
  for(let i=3;i<raw.data.length;i+=4)assert.ok(raw.data[i]===0||raw.data[i]===255)
  call('history.undo',{projectId});assert.equal(call('render.preview',{projectId,assetId}).result.data,before)
 }
 const reopened=call('project.import_file',{data:call('project.export_file',{projectId}).result.data}).result.id
 for(const g of manifest.groups)for(const a of g.assets)assert.deepEqual(Buffer.from(call('render.preview',{projectId:reopened,assetId:ids[a.id]}).result.data,'base64'),read(a.path))
})
