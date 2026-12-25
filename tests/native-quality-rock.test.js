import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { PNG } from 'pngjs'
import { studio } from '../sdk.js'
import { makeRockProof, ROCK_RECIPE } from '../scripts/native-quality/rock-pilot.js'

const dir=new URL('../sample/native-quality/rock/',import.meta.url)
const read=name=>readFileSync(new URL(name,dir))
const sha=b=>createHash('sha256').update(b).digest('hex')
const baseline=readFileSync(new URL('../sample/nature-pro/rock.png',import.meta.url))
const native=read('rock.png')
const report=JSON.parse(read('report.json'))
const png=b=>PNG.sync.read(b)
const alpha=(p,x,y)=>p.data[(y*p.width+x)*4+3]

test('split granite proof is genuinely native, keeps baseline intact, uses exact allowed palette and a distinct silhouette',()=>{
 assert.equal(sha(baseline),'2eb3ba9adf42482f7b3f097d2773c374a63442830e4524ac5cdd0327c7b43609')
 assert.equal(sha(native),report.pngSha256)
 const a=png(baseline),b=png(native)
 assert.deepEqual([b.width,b.height],[40,32])
 const palette=new Set(ROCK_RECIPE.palette.map(c=>c.slice(1).toLowerCase()))
 let changes=0, additions=0,removals=0
 for(let y=0;y<b.height;y++)for(let x=0;x<b.width;x++){
  const i=(y*b.width+x)*4,k=b.data[i+3]
  assert.ok(k===0||k===255)
  if(k){
   assert.ok(palette.has(b.data.subarray(i,i+3).toString('hex')))
   assert.ok(x>0&&x<b.width-1&&y>0&&y<b.height-1)
  }
  if(a.data[i+3]!==0&&k===0)removals++
  if(a.data[i+3]===0&&k!==0)additions++
  if(!a.data.subarray(i,i+4).equals(b.data.subarray(i,i+4)))changes++
 }
 assert.ok(changes>200&&additions>25&&removals>25,'Structural change, not recoloring')
 assert.ok(alpha(b,20,25)>0,'world anchor touches the rendered silhouette')
 assert.deepEqual(report.collision,{x:6,y:14,width:29,height:12})
 assert.deepEqual(report.anchor,[.5,25/32])
 assert.deepEqual(report.pivot,report.anchor)
 const shadow=png(read('rock-layer-0.png')),toe=png(read('rock-layer-4.png'))
 assert.ok(alpha(shadow,22,28)>0,'ground shadow extends below the contact anchor')
 assert.ok(alpha(toe,33,24)>0,'front shard is a real editable layer')
 assert.equal(report.artisticReview,'pending independent review')
})

test('SDK replays actual editable native stroke recipe byte-exact and the proof uses exact 4x nearest neighbor',async()=>{
 const temp=mkdtempSync(join(tmpdir(),'sf-rock-pilot-'))
 try{
  const fresh=await makeRockProof(temp)
  assert.equal(fresh.pngSha256,report.pngSha256)
  assert.deepEqual(JSON.parse(read('recipe.json')),ROCK_RECIPE)
  for(const name of ['rock.png','compare-1x.png','compare-4x.png',...ROCK_RECIPE.layers.map((_,i)=>'rock-layer-'+i+'.png')])assert.deepEqual(readFileSync(join(temp,name)),read(name))
  const a=png(read('compare-1x.png')),b=png(read('compare-4x.png'))
  assert.deepEqual([b.width,b.height],[a.width*4,a.height*4])
  for(let y=0;y<b.height;y++)for(let x=0;x<b.width;x++){
   const ai=(Math.floor(y/4)*a.width+Math.floor(x/4))*4,bi=(y*b.width+x)*4
   assert.deepEqual(b.data.subarray(bi,bi+4),a.data.subarray(ai,ai+4))
  }
 }finally{rmSync(temp,{recursive:true,force:true})}
})

test('published draft archive restores into matching scene style, retains editable native layers, and shadow hide/Undo changes no source',async()=>{
 const app=studio({database:':memory:'})
 try{
  const projectId=(await app.call('project.create',{name:'Rock proof acceptance'})).result.id
  const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
  await go('style.update',{patch:{locked:true,palette:ROCK_RECIPE.palette,tileSize:32,pixelScale:1,worldScale:1}})
  const data=read('candidate.sfasset.zip').toString('base64')
  const preview=await go('editable_asset.preview',{data})
  assert.equal(preview.data,native.toString('base64'))
  const version=(await app.call('workspace.inspect',{projectId})).version
  const {assetId}=await go('editable_asset.restore',{data,fingerprint:preview.fingerprint,expectedVersion:version})
  const asset=(await go('asset.inspect',{assetId})).asset
  assert.deepEqual(asset.layers.map(l=>l.name),report.layerNames)
  for(const prop of ['anchor','pivot','collision','tileSize','pixelScale','worldScale','perspective'])assert.deepEqual(asset[prop],report[prop])
  const shadow=asset.layers[0].id
  await go('layer.update',{assetId,layerId:shadow,patch:{visible:false}})
  const hidden=png(Buffer.from((await go('render.preview',{assetId})).data,'base64'))
  const full=png(native),mask=png(read('rock-layer-0.png'))
  let changed=0
  for(let i=0;i<full.data.length;i+=4)if(!full.data.subarray(i,i+4).equals(hidden.data.subarray(i,i+4))){changed++;assert.equal(mask.data[i+3],255)}
  assert.ok(changed>0)
  await go('history.undo')
  assert.equal((await go('render.preview',{assetId})).data,native.toString('base64'))
  assert.equal(sha(readFileSync(new URL('../sample/nature-pro/rock.png',import.meta.url))),report.baselineSha256)
 }finally{app.close()}
})
