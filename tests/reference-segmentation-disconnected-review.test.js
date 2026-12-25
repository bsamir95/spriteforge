import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {bitmap,set,get,png,decode,region} from '../core/raster.js'

const wood=[158,76,47,255],darkWood=[122,55,32,255],stone=[62,126,168,255],ink=[32,37,40,255]
const pos=(x,y)=>({x,y})
const rect=(im,x,y,w,h,color)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)set(im,i,j,color)}
const p64=im=>png(im).toString('base64')
const decode64=s=>decode(Buffer.from(s,'base64'))
const parts=[{name:'Wood part',seeds:[pos(1,1)],allowedColors:['#9e4c2f','#7a3720','#202528']},
 {name:'Stone part',seeds:[pos(12,1)],allowedColors:['#3e7ea8','#202528']}]
function fixture(){
 const art=bitmap(22,14)
 rect(art,1,1,3,3,wood);rect(art,12,1,3,3,stone)
 // wood candidate connected across two explicitly allowed tones; diagonal
 // same-RGB island belongs to unknown material despite its swatch match.
 rect(art,2,6,3,2,wood);rect(art,5,6,1,2,darkWood)
 rect(art,6,8,2,2,wood)
 rect(art,12,6,3,2,stone)
 set(art,4,5,ink);set(art,10,12,ink)
 set(art,19,10,[...wood.slice(0,3),128]);set(art,20,10,wood)
 set(art,20,12,stone)
 return art
}
function importFixture(e,art=fixture()){
 const imported=e.call('image.import',{name:'Original material-region example',png:p64(art)})
 assert.ok(imported.ok,imported.error?.message)
 const a=imported.result.asset
 return {assetId:a.id,layerId:a.layers[0].id,expectedVersion:imported.version,parts,sharedColorPolicy:'residual',excluded:[pos(20,12)],includeContactSheet:true}
}
function success(e,name,args={}){const r=e.call(name,args);assert.ok(r.ok,r.error?.message);return r}
function selectedPreview(e,req){
 const discovery=success(e,'reference_segmentation.preview',{...req,disconnectedReview:{}}).result
 const approved=discovery.disconnectedReview.candidates.filter(c=>c.anchor.x===2||c.anchor.x===12)
 assert.equal(approved.length,2)
 const chosen={...req,disconnectedReview:{selectedIds:approved.map(c=>c.id)}}
 return [discovery,chosen,success(e,'reference_segmentation.preview',chosen).result]
}

test('unseeded exclusive swatches are proposals only; reviewed connected masks recover exact regions without leakage or composite changes',()=>{
 const e=new Engine(':memory:')
 try{
  const art=fixture(),a=importFixture(e,art)
  success(e,'selection.create_mask',{assetId:a.assetId,mode:'rectangle',x:20,y:10,width:1,height:1})
  const guard=success(e,'protected_regions.save',{assetId:a.assetId,name:'Protected island'})
  const req={...a,expectedVersion:guard.version}
  const legacy=success(e,'reference_segmentation.preview',req).result
  assert.ok(!Object.hasOwn(legacy,'disconnectedReview'))
  const [discovery,chosen,review]=selectedPreview(e,req)
  assert.deepEqual(discovery.counts,legacy.counts);assert.deepEqual(discovery.parts,legacy.parts)
  assert.equal(discovery.data,legacy.data);assert.equal(discovery.contactSheet,legacy.contactSheet)
  assert.deepEqual(discovery.disconnectedReview.candidates.map(c=>[c.partIndex,c.anchor,c.bounds,c.pixels,c.selected]),[
   [0,pos(2,6),{x:2,y:6,w:4,h:2},8,false],
   [1,pos(12,6),{x:12,y:6,w:3,h:2},6,false],
   [0,pos(6,8),{x:6,y:8,w:2,h:2},4,false],
  ])
  assert.equal(discovery.disconnectedReview.totalCandidates,3);assert.equal(discovery.disconnectedReview.omittedCandidates,0)
  assert.equal(discovery.counts.sharedColorPixels,2);assert.equal(discovery.counts.protectedPixels,1)
  assert.equal(discovery.counts.partialAlphaPixels,1);assert.equal(discovery.counts.excludedPixels,1)
  assert.equal(discovery.disconnectedReview.selectedPixels,0);assert.equal(discovery.counts.unseededPixels,18)
  assert.notEqual(review.fingerprint,discovery.fingerprint)
  assert.deepEqual(review.disconnectedReview.candidates.map(c=>c.id),discovery.disconnectedReview.candidates.map(c=>c.id))
  assert.deepEqual(review.disconnectedReview.candidates.map(c=>c.selected),[true,true,false]);assert.equal(review.disconnectedReview.selectedPixels,14)
  assert.equal(review.counts.assignedPixels,legacy.counts.assignedPixels+14);assert.equal(review.counts.unseededPixels,4)
  const contact=decode64(review.contactSheet),residualCell=review.layout.cells[1],woodCell=review.layout.cells[2],stoneCell=review.layout.cells[3]
  const rem=region(contact,residualCell.x,residualCell.y,art.w,art.h)
  const selectedWood=region(contact,woodCell.x,woodCell.y,art.w,art.h),selectedStone=region(contact,stoneCell.x,stoneCell.y,art.w,art.h)
  for(let y=0;y<art.h;y++)for(let x=0;x<art.w;x++){
   const knownWood=x>=1&&x<=3&&y>=1&&y<=3||x>=2&&x<=5&&y>=6&&y<=7
   const knownStone=x>=12&&x<=14&&(y>=1&&y<=3||y>=6&&y<=7)
   assert.deepEqual(get(selectedWood,x,y),knownWood?get(art,x,y):[0,0,0,0])
   assert.deepEqual(get(selectedStone,x,y),knownStone?get(art,x,y):[0,0,0,0])
   assert.deepEqual(get(rem,x,y),knownWood||knownStone?[0,0,0,0]:get(art,x,y))
  }
  assert.equal(e.call('reference_segmentation.apply',{...chosen,fingerprint:discovery.fingerprint,approved:true}).error.code,'CONFLICT')
  assert.equal(e.call('reference_segmentation.apply',{...chosen,fingerprint:review.fingerprint}).ok,false)
  const save=success(e,'reference_segmentation.apply',{...chosen,fingerprint:review.fingerprint,approved:true})
  assert.equal(save.version,guard.version+1);assert.equal(save.result.disconnectedReview.selectedPixels,14)
  for(const assetId of [a.assetId,save.result.assetId])assert.equal(success(e,'render.preview',{assetId}).result.data,p64(art))
  success(e,'history.undo');assert.equal(e.call('asset.inspect',{assetId:save.result.assetId}).ok,false)
  assert.equal(success(e,'render.preview',{assetId:a.assetId}).result.data,p64(art))
 }finally{e.store.db.close()}
})

test('candidate selection is bound to source, version, seed and exclusions; forged IDs and policies are rejected',()=>{
 const e=new Engine(':memory:')
 try{
  const req=importFixture(e),[d,chosen,review]=selectedPreview(e,req),id=d.disconnectedReview.candidates[0].id
  assert.equal(e.call('reference_segmentation.preview',{...req,disconnectedReview:{},sharedColorPolicy:'local'}).ok,false)
  assert.equal(e.call('reference_segmentation.preview',{...req,disconnectedReview:{selectedIds:[id,id]}}).ok,false)
  assert.equal(e.call('reference_segmentation.preview',{...req,disconnectedReview:{selectedIds:['0'.repeat(64)]}}).error.code,'CONFLICT')
  const alternateParts=parts.map((p,k)=>k?p:{...p,seeds:[pos(2,1)]})
  assert.equal(e.call('reference_segmentation.preview',{...chosen,parts:alternateParts}).error.code,'CONFLICT')
  assert.equal(e.call('reference_segmentation.preview',{...chosen,excluded:[...req.excluded,pos(2,6)]}).error.code,'CONFLICT')
  const v=success(e,'selection.create_mask',{assetId:req.assetId,mode:'rectangle',x:2,y:6,width:1,height:1})
  assert.equal(e.call('reference_segmentation.apply',{...chosen,expectedVersion:v.version,fingerprint:review.fingerprint,approved:true}).error.code,'CONFLICT')
  const protect=success(e,'protected_regions.save',{assetId:req.assetId,name:'New guard'})
  assert.equal(e.call('reference_segmentation.preview',{...chosen,expectedVersion:protect.version}).error.code,'CONFLICT')
  const fresh=success(e,'reference_segmentation.preview',{...req,expectedVersion:protect.version,disconnectedReview:{}}).result
  assert.equal(fresh.counts.protectedPixels,1)
  assert.ok(fresh.disconnectedReview.candidates.every(c=>c.id!==id))
 }finally{e.store.db.close()}
})

test('candidate packet bounded at 128; over-limit islands stay residual and no undisclosed assignment occurs',()=>{
 const e=new Engine(':memory:')
 try{
  const art=bitmap(64,64)
  rect(art,1,1,2,2,wood);rect(art,12,1,2,2,stone)
  for(let y=6;y<64;y+=2)for(let x=0;x<64;x+=2)set(art,x,y,wood)
  const req={...importFixture(e,art),excluded:[],includeContactSheet:false,disconnectedReview:{}}
  const r=success(e,'reference_segmentation.preview',req).result
  assert.equal(r.disconnectedReview.totalCandidates,29*32)
  assert.equal(r.disconnectedReview.candidates.length,128);assert.equal(r.disconnectedReview.omittedCandidates,29*32-128)
  assert.equal(r.counts.unseededPixels,29*32);assert.equal(r.counts.assignedPixels,8)
  assert.deepEqual(r.disconnectedReview.candidates[0].anchor,pos(0,6));assert.deepEqual(r.disconnectedReview.candidates[127].anchor,pos(62,12))
  const chosen={...req,disconnectedReview:{selectedIds:r.disconnectedReview.candidates.map(c=>c.id)}}
  const reviewed=success(e,'reference_segmentation.preview',chosen).result
  assert.equal(reviewed.disconnectedReview.selectedPixels,128)
  assert.equal(reviewed.counts.unseededPixels,r.disconnectedReview.omittedCandidates)
  assert.equal(e.call('reference_segmentation.preview',{...req,disconnectedReview:{selectedIds:[...chosen.disconnectedReview.selectedIds,'0'.repeat(64)]}}).ok,false)
 }finally{e.store.db.close()}
})

test('SDK, CLI, compact MCP selected disconnected-region review have exact response and image parity',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-disconnected-')),database=join(dir,'parity.sqlite'),e=new Engine(database),sdk=studio({database})
 const client=new Client({name:'disconnected-review-parity',version:'1'})
 try{
  const req=importFixture(e),[,chosen,review]=selectedPreview(e,req)
  assert.equal((await sdk.call('reference_segmentation.preview',chosen)).result.fingerprint,review.fingerprint)
  const env={...process.env,SPRITEFORGE_DB:database},cli=spawnSync(process.execPath,['cli.js','reference_segmentation.preview',JSON.stringify(chosen)],{env,encoding:'utf8',maxBuffer:16_000_000})
  assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,review)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const {expectedVersion,...args}=chosen,remote=await client.callTool({name:'system.invoke',arguments:{tool:'reference_segmentation.preview',args,expectedVersion}})
  assert.ok(!remote.isError,JSON.stringify(remote.structuredContent?.error))
  const images=remote.content.filter(c=>c.type==='image')
  assert.deepEqual(images.map(i=>i.data),[review.data,review.contactSheet])
  assert.deepEqual({...remote.structuredContent.result,data:images[0].data,contactSheet:images[1].data},review)
 }finally{await client.close();sdk.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})
