import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {studio} from '../sdk.js'
import {PNG} from 'pngjs'
import {makeBuildingProof,BUILDING_RECIPE} from '../scripts/native-quality/building-pilot.js'
const dir=new URL('../sample/native-quality/building/',import.meta.url)
const read=n=>readFileSync(new URL(n,dir))
const sha=b=>createHash('sha256').update(b).digest('hex')
const report=JSON.parse(read('report.json'))
test('real SDK replay restores source and all four editable commercial frontage overlays',async()=>{
 const out=mkdtempSync(join(tmpdir(),'sf-build-commercial-'))
 try{
  const fresh=await makeBuildingProof(out)
  assert.deepEqual(fresh,report)
  for(const n of ['before.png','building.png','compare-1x.png','compare-4x.png','overlay-0.png','overlay-1.png','overlay-2.png','overlay-3.png'])assert.deepEqual(readFileSync(join(out,n)),read(n))
  assert.equal(report.changedPixels,975)
  assert.equal(report.addedAlphaPixels+report.removedAlphaPixels,0)
  assert.equal(report.originalSixLayersExact,true)
  assert.deepEqual(JSON.parse(read('recipe.json')),BUILDING_RECIPE)
 }finally{rmSync(out,{recursive:true,force:true})}
})
test('archive allows native layer editing and exact restoration of the pre-existing workshop',async()=>{
 const app=studio({database:':memory:'})
 try{
  const projectId=(await app.call('project.create',{name:'Merchant fine editing test'})).result.id
  const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
  await go('style.update',{patch:{palette:BUILDING_RECIPE.palette,locked:true,tileSize:32,worldScale:32,pixelScale:1,perspective:'Three-quarter'}})
  const data=read('candidate.sfasset.zip').toString('base64')
  const preview=await go('editable_asset.preview',{data}),version=(await app.call('workspace.inspect',{projectId})).version
  const {assetId}=await go('editable_asset.restore',{data,fingerprint:preview.fingerprint,expectedVersion:version})
  const {asset}=await go('asset.inspect',{assetId})
  assert.deepEqual(asset.layers.map(l=>l.name),report.layers)
  for(const k of Object.keys(report.metadata))assert.deepEqual(asset[k],report.metadata[k])
  for(const layer of asset.layers.slice(6))await go('layer.update',{assetId,layerId:layer.id,patch:{visible:false}})
  assert.equal((await go('render.preview',{assetId})).data,read('before.png').toString('base64'))
  for(let i=0;i<4;i++)await go('history.undo')
  assert.equal((await go('render.preview',{assetId})).data,read('building.png').toString('base64'))
  assert.equal(sha(readFileSync(new URL('../'+report.source,import.meta.url))),report.sourceHash)
 }finally{app.close()}
})
test('native 4x proof uses only nearest-neighbor; all resulting pixels belong to original palette and silhouette',()=>{
 const a=PNG.sync.read(read('compare-1x.png')),b=PNG.sync.read(read('compare-4x.png'))
 assert.deepEqual([b.width,b.height],[a.width*4,a.height*4])
 for(let y=0;y<b.height;y++)for(let x=0;x<b.width;x++){
  let k=(y*b.width+x)*4,j=(Math.floor(y/4)*a.width+Math.floor(x/4))*4
  assert.deepEqual(b.data.subarray(k,k+4),a.data.subarray(j,j+4))
 }
 const candidate=PNG.sync.read(read('building.png')),baseline=PNG.sync.read(read('before.png'))
 const palette=new Set(BUILDING_RECIPE.palette.map(c=>c.slice(1).toLowerCase()))
 for(let i=0;i<candidate.data.length;i+=4){
  assert.equal(candidate.data[i+3],baseline.data[i+3])
  if(candidate.data[i+3])assert.ok(palette.has(candidate.data.subarray(i,i+3).toString('hex')))
 }
 assert.equal(sha(read('building.png')),report.candidateSha256)
})
