import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Engine} from '../core/index.js'
import {decode} from '../core/raster.js'
const dir=new URL('./fixtures/native-art-qa/',import.meta.url),read=n=>readFileSync(new URL(n,dir))
const palette=new Set(['342A32','503C42','694936','896047','B47B52','D9A36A','EAC58A','51505B','6B6870','8A8580','ADA49A','D1C5B0','28483D','3E6548','58804D','79A15A','A9BC72','633E49','94534D','BD7459','DE9B70','31535A','47777C','70A2A0','A4C7B8','B18B52','E0B969','F1D79A'].map(s=>s.toLowerCase()))
const tech=JSON.parse(read('ab-technical.json')),archives=JSON.parse(read('final-archives.json')).results
const pairs={house:'house-editable.zip',well:'well-editable.zip',tree:'tree.sfasset.zip',rock:'rock.sfasset.zip',cart:'native-oak-cart.sfasset.zip',fence:'native-oak-fence.sfasset.zip'}
const sha=bytes=>createHash('sha256').update(bytes).digest('hex')
test('six native before/after drawings match frozen visual evidence and common palette; fence seam exact',()=>{
 for(const id of Object.keys(pairs))for(const variant of ['v1','final']){
  const bytes=read(variant+'/'+id+'.png'),r=decode(bytes),data=r.data
  assert.equal(sha(bytes),tech[id][variant].sha256);assert.deepEqual([r.w,r.h],tech[id][variant].size)
  let semi=0
  for(let i=0;i<data.length;i+=4)if(data[i+3]){
   assert.ok(palette.has(data.subarray(i,i+3).toString('hex')))
   if(data[i+3]!==255)semi++
  }
  assert.equal(semi,tech[id][variant].nonbinaryAlpha)
 }
 const fence=decode(read('final/fence.png'))
 assert.deepEqual([fence.w,fence.h],[32,32])
 for(let y=0;y<32;y++)assert.deepEqual(fence.data.subarray(y*128,y*128+4),fence.data.subarray(y*128+124,y*128+128))
})
test('all six editable archives reopen exact native pixels, ground metadata, and binary non-shadow layers',t=>{
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const projectId=call('project.create',{name:'Independent native prop archive regression'}).result.id
 const ids={}
 for(const [id,file] of Object.entries(pairs)){
  const data=read('final/'+file).toString('base64'),p=call('editable_asset.preview',{projectId,data})
  const r=call('editable_asset.restore',{projectId,data,fingerprint:p.result.fingerprint,expectedVersion:p.version})
  const assetId=r.result.assetId,asset=e.store.load(projectId).p.assets[assetId],expected=archives[id]
  ids[id]=assetId
  assert.equal(r.version,p.version+1);assert.equal(asset.layers.length,expected.layers)
  assert.deepEqual(asset.pivot,expected.pivot);assert.deepEqual(asset.collision,expected.collision)
  const c=asset.collision
  assert.ok(c.x>=0&&c.y>=0&&c.x+c.width<=asset.width&&c.y+c.height<=asset.height)
  const before=call('render.preview',{projectId,assetId}).result.data
  assert.deepEqual(Buffer.from(before,'base64'),read('final/'+id+'.png'))
  const shadow=asset.layers.find(l=>/shadow|kölg/i.test(l.name))
  assert.ok(shadow,'Expected editable shadow layer')
  call('layer.update',{projectId,assetId,layerId:shadow.id,patch:{visible:false}})
  const noShadow=decode(Buffer.from(call('render.preview',{projectId,assetId}).result.data,'base64'))
  for(let i=3;i<noShadow.data.length;i+=4)assert.ok(noShadow.data[i]===0||noShadow.data[i]===255)
  call('history.undo',{projectId})
  assert.equal(call('render.preview',{projectId,assetId}).result.data,before)
 }
 const data=call('project.export_file',{projectId}).result.data,reopened=call('project.import_file',{data}).result.id
 for(const [id,assetId] of Object.entries(ids)){
  const actual=Buffer.from(call('render.preview',{projectId:reopened,assetId}).result.data,'base64')
  assert.deepEqual(actual,read('final/'+id+'.png'))
 }
})
