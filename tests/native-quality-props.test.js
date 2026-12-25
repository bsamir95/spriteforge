import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync,mkdtempSync,rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PNG } from 'pngjs'
import { studio } from '../sdk.js'
import { proveProps } from '../scripts/native-quality/prop-pilot.js'
const base='sample/native-quality/props'
const read=n=>readFileSync(join(base,n))
const sha=b=>createHash('sha256').update(b).digest('hex')
const proof=JSON.parse(read('report.json'))
const readRGBA=b=>PNG.sync.read(b)
const rgbSet=a=>new Set(Array.from({length:a.data.length/4},(_,i)=>a.data[i*4+3]?a.data.subarray(i*4,i*4+3).toString('hex'):null).filter(Boolean))
test('native prop variants preserve alpha, dimensions and original color sets with measured visible changes',()=>{
  assert.equal(proof.artisticReview,'pending independent review')
  assert.deepEqual(proof.props.map(p=>[p.slug,p.changedPixels,p.width,p.height]),[['stall',238,88,80],['well',114,52,56]])
  for(const p of proof.props){
    const oldBytes=read(p.slug+'-before.png'),newBytes=read(p.slug+'.png')
    assert.equal(sha(oldBytes),p.beforeSha256);assert.equal(sha(newBytes),p.afterSha256)
    const a=readRGBA(oldBytes),b=readRGBA(newBytes)
    assert.deepEqual([b.width,b.height],[a.width,a.height])
    const palette=rgbSet(a);assert.ok([...rgbSet(b)].every(c=>palette.has(c)))
    let changed=0
    for(let i=0;i<a.data.length;i+=4){assert.equal(a.data[i+3],b.data[i+3]);if(!a.data.subarray(i,i+4).equals(b.data.subarray(i,i+4)))changed++}
    assert.equal(changed,p.changedPixels)
    for(const f of ['alphaExact','originalLayersExact','archiveRestoreExact','visibilityRevertsSource','undoExact','portableExact'])assert.equal(p[f],true)
    assert.equal(p.overlays.length,2)
    const one=readRGBA(read(p.slug+'-compare-1x.png')),four=readRGBA(read(p.slug+'-compare-4x.png'))
    assert.deepEqual([four.width,four.height],[one.width*4,one.height*4])
    for(let y=0;y<four.height;y++)for(let x=0;x<four.width;x++){let i=(y*four.width+x)*4,j=(Math.floor(y/4)*one.width+Math.floor(x/4))*4;assert.ok(four.data.subarray(i,i+4).equals(one.data.subarray(j,j+4)))}
  }
})
test('actual source project rebuilds all native overlay recipes and A/B PNGs deterministically',async(t)=>{
 const out=mkdtempSync(join(tmpdir(),'sf-native-props-test-'));t.after(()=>rmSync(out,{recursive:true,force:true}))
 assert.deepEqual(await proveProps(out),proof)
 for(const p of proof.props)for(const ext of ['-before.png','.png','-compare-1x.png','-compare-4x.png','-recipe.json'])assert.deepEqual(readFileSync(join(out,p.slug+ext)),read(p.slug+ext))
})
test('both frozen editable archives restore in matching 32px style with real overlay toggles and undo',async(t)=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const p=(await app.call('project.create',{name:'Independent native prop test'})).result.id
 const call=(tool,args={})=>app.call(tool,{projectId:p,...args});const go=async(tool,args={})=>(await call(tool,args)).result
 await go('style.update',{patch:{tileSize:32,pixelScale:1,worldScale:32,perspective:'Three-quarter'}})
 for(const s of proof.props){
  const data=read(s.slug+'-candidate.sfasset.zip').toString('base64'),peek=await call('editable_asset.preview',{data})
  const res=await call('editable_asset.restore',{data,fingerprint:peek.result.fingerprint,expectedVersion:(await call('workspace.inspect')).version});assert.ok(res.ok,res.error?.message)
  const id=res.result.assetId,{asset:a}=await go('asset.inspect',{assetId:id})
  assert.deepEqual([a.width,a.height,a.pivot,a.anchor,a.collision],[s.width,s.height,s.pivot,s.anchor,s.collision])
  assert.deepEqual(a.layers.map(l=>l.name),s.layers)
  assert.deepEqual(Buffer.from((await go('render.preview',{assetId:id})).data,'base64'),read(s.slug+'.png'))
  for(const o of s.overlays){const l=a.layers.find(x=>x.name===o.name);await go('layer.update',{assetId:id,layerId:l.id,patch:{visible:false}})}
  assert.deepEqual(Buffer.from((await go('render.preview',{assetId:id})).data,'base64'),read(s.slug+'-before.png'))
  for(const _ of s.overlays)await go('history.undo')
  assert.deepEqual(Buffer.from((await go('render.preview',{assetId:id})).data,'base64'),read(s.slug+'.png'))
 }
})
