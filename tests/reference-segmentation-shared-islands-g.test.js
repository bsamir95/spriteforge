import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {bitmap,set,png,decode,region} from '../core/raster.js'
const pos=(x,y)=>({x,y}),p64=im=>png(im).toString('base64')
const src=readFileSync('sample/pro-style-world-f/props/iron-lantern-post.png')
export const parts=[{name:'Iron',seeds:[pos(16,22)],allowedColors:['#aaac9c','#52575c','#232932','#7b8080','#373b40']},
 {name:'Glass',seeds:[pos(25,31)],allowedColors:['#9c543b','#cf874a','#e2b765','#f1e1bf','#7b8080','#aaac9c','#52575c']}]
export const manualShared=[{anchor:pos(15,13),partIndex:0},{anchor:pos(14,9),partIndex:0},{anchor:pos(20,9),partIndex:0},{anchor:pos(28,28),partIndex:1},{anchor:pos(24,26),partIndex:1},{anchor:pos(25,38),partIndex:1}]
const good=(e,tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,JSON.stringify(r.error));return r}
const req=(e,source=src,labels=parts)=>{const result=good(e,'image.import',{name:'Reference lantern',png:source.toString('base64')}),a=result.result.asset;return {assetId:a.id,layerId:a.layers[0].id,expectedVersion:result.version,parts:labels,sharedColorPolicy:'residual',includeContactSheet:true}}
const candidate=(r,p)=>{const c=r.disconnectedReview.candidates.find(c=>c.shared&&c.anchor.x===p.x&&c.anchor.y===p.y);assert.ok(c,'missing reviewed island');return c}
const extract=(r,w,h)=>{const im=decode(Buffer.from(r.contactSheet,'base64'));return r.parts.map(p=>{const c=r.layout.cells.find(c=>c.kind==='part'&&c.name===p.name);return region(im,c.x,c.y,w,h)})}
function reviewed(e,a){const base=good(e,'reference_segmentation.preview',a).result,discovery=good(e,'reference_segmentation.preview',{...a,disconnectedReview:{sharedAssignments:[]}}).result
 assert.deepEqual(discovery.counts,base.counts);assert.equal(discovery.data,base.data);assert.equal(discovery.contactSheet,base.contactSheet)
 const selectedIds=[discovery.disconnectedReview.candidates.find(c=>!c.shared&&c.partIndex===1).id],sharedAssignments=manualShared.map(({anchor,partIndex})=>({id:candidate(discovery,anchor).id,partIndex}))
 const args={...a,disconnectedReview:{selectedIds,sharedAssignments}},r=good(e,'reference_segmentation.preview',args).result
 return {base,discovery,args,r}
}
test('independent native lantern: explicit shared-region correction measured against authored visible layer truth, no source writes',()=>{
 const e=new Engine(':memory:');try{
  const a=req(e),{base,discovery,args,r}=reviewed(e,a)
  const source=decode(src),{w,h}=source
  assert.equal(r.disconnectedReview.selectedSharedPixels,101);assert.equal(r.disconnectedReview.selectedPixels,141)
  assert.equal(r.counts.sharedColorPixels,base.counts.sharedColorPixels-101)
  const imported=good(e,'project.import_file',{data:readFileSync('sample/pro-style-world-f/props/village-props.spriteforge').toString('base64')})
  const projectId=imported.result.id,ids=['e02350be-cd5','fed4386d-8c3','981696f7-1c5','c639191f-617','c5c01e2b-5ce'],assetId='1b6e0b22-a9d'
  const authored=ids.map(layerId=>decode(Buffer.from(good(e,'render.preview',{projectId,assetId,layerId}).result.data,'base64')))
  const truth=new Int8Array(w*h).fill(-1)
  for(let i=0;i<truth.length;i++){const k=authored.findLastIndex(im=>im.data[i*4+3]===255);if(k>=2)truth[i]=k===4?1:0}
  const metric=(images)=>images.map((im,k)=>{let tp=0,fp=0,fn=0;for(let i=0;i<truth.length;i++){const guessed=im.data[i*4+3]===255,actual=truth[i]===k;if(guessed&&actual)tp++;else if(guessed)fp++;else if(actual)fn++}return {tp,fp,fn}})
  const before=metric(extract(base,w,h)),after=metric(extract(r,w,h));console.log('G actual native lantern masks',JSON.stringify({before,after}))
  assert.equal(after[0].fp,before[0].fp);assert.equal(after[1].fp,before[1].fp);assert.equal(after[0].tp-before[0].tp,83);assert.equal(after[1].tp-before[1].tp,58)
  const save=good(e,'reference_segmentation.apply',{...args,fingerprint:r.fingerprint,approved:true})
  assert.equal(save.version,a.expectedVersion+1)
  for(const assetId of [a.assetId,save.result.assetId])assert.equal(good(e,'render.preview',{assetId}).result.data,src.toString('base64'))
  good(e,'history.undo');assert.equal(e.call('asset.inspect',{assetId:save.result.assetId}).ok,false)
 }finally{e.store.db.close()}
})
test('shared review never auto-assigns; guards, declared part, fingerprints, duplicates and candidate cap fail closed',()=>{
 const e=new Engine(':memory:');try{
  const im=bitmap(24,20),colors=[[150,50,25,255],[50,90,150,255],[30,30,30,255],[180,160,50,255]]
  for(let k=0;k<3;k++)for(let x=1+k*6;x<4+k*6;x++)for(let y=1;y<4;y++)set(im,x,y,colors[k===2?3:k])
  for(let x=1;x<=7;x++)set(im,x,9,colors[2])
  set(im,3,9,colors[2]);set(im,5,9,colors[2]);set(im,10,9,[30,30,30,128])
  const labels=[{name:'Wood',seeds:[pos(1,1)],allowedColors:['#963219','#1e1e1e']},{name:'Glass',seeds:[pos(7,1)],allowedColors:['#325a96','#1e1e1e']},{name:'Third',seeds:[pos(13,1)],allowedColors:['#b4a032']}]
  const a=req(e,png(im),labels);good(e,'selection.create_mask',{assetId:a.assetId,mode:'rectangle',x:3,y:9,width:1,height:1});const guard=good(e,'protected_regions.save',{assetId:a.assetId,name:'Guard'})
  const args={...a,expectedVersion:guard.version,excluded:[pos(5,9)],disconnectedReview:{sharedAssignments:[]}}
  const d=good(e,'reference_segmentation.preview',args).result,c=candidate(d,pos(1,9))
  assert.equal(d.counts.sharedColorPixels,5);assert.equal(d.counts.protectedPixels,1);assert.equal(d.counts.partialAlphaPixels,1);assert.equal(d.counts.excludedPixels,1)
  assert.deepEqual(d.disconnectedReview.candidates.map(x=>x.pixels),[2,2,1])
  for(const bad of [[{id:c.id,partIndex:2}],[{id:'0'.repeat(64),partIndex:0}],[{id:c.id,partIndex:0},{id:c.id,partIndex:1}]]){
   assert.equal(e.call('reference_segmentation.preview',{...args,disconnectedReview:{sharedAssignments:bad}}).ok,false)
  }
  const chosen={...args,disconnectedReview:{sharedAssignments:[{id:c.id,partIndex:0}]}}
  const reviewed=good(e,'reference_segmentation.preview',chosen).result
  assert.equal(reviewed.disconnectedReview.selectedSharedPixels,2);assert.equal(reviewed.counts.sharedColorPixels,3)
  assert.equal(e.call('reference_segmentation.apply',{...chosen,fingerprint:d.fingerprint,approved:true}).error.code,'CONFLICT')
  assert.equal(e.call('reference_segmentation.preview',{...chosen,excluded:[]}).error.code,'CONFLICT')
  assert.equal(e.call('reference_segmentation.apply',{...chosen,fingerprint:reviewed.fingerprint}).ok,false)
 }finally{e.store.db.close()}
})
test('shared candidate packet stays bounded and omitted regions are never assignable',()=>{
 const e=new Engine(':memory:');try{
  const im=bitmap(64,64),wood=[150,50,25,255],glass=[50,90,150,255],ink=[30,30,30,255]
  for(let y=1;y<3;y++)for(let x=1;x<3;x++){set(im,x,y,wood);set(im,x+6,y,glass)}
  for(let y=6;y<64;y+=2)for(let x=0;x<64;x+=2)set(im,x,y,ink)
  const labels=[{name:'Wood',seeds:[pos(1,1)],allowedColors:['#963219','#1e1e1e']},{name:'Glass',seeds:[pos(7,1)],allowedColors:['#325a96','#1e1e1e']}]
  const args={...req(e,png(im),labels),disconnectedReview:{sharedAssignments:[]},includeContactSheet:false}
  const d=good(e,'reference_segmentation.preview',args).result
  assert.equal(d.disconnectedReview.totalCandidates,928);assert.equal(d.disconnectedReview.candidates.length,128);assert.equal(d.disconnectedReview.omittedCandidates,800)
  const sharedAssignments=d.disconnectedReview.candidates.map(c=>({id:c.id,partIndex:0}))
  const reviewed=good(e,'reference_segmentation.preview',{...args,disconnectedReview:{sharedAssignments}}).result
  assert.equal(reviewed.disconnectedReview.selectedSharedPixels,128);assert.equal(reviewed.counts.sharedColorPixels,800)
  assert.equal(e.call('reference_segmentation.preview',{...args,disconnectedReview:{sharedAssignments:[...sharedAssignments,{id:'0'.repeat(64),partIndex:0}]}}).ok,false)
 }finally{e.store.db.close()}
})
test('explicit shared candidates public SDK CLI compact lean MCP and selected image exact parity',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-shared-g-')),database=join(dir,'test.sqlite'),e=new Engine(database),sdk=studio({database}),client=new Client({name:'shared-island-g',version:'1'})
 try{
  const a=req(e),{args,r}=reviewed(e,a)
  assert.deepEqual((await sdk.call('reference_segmentation.preview',args)).result,r)
  const env={...process.env,SPRITEFORGE_DB:database},cli=spawnSync(process.execPath,['cli.js','reference_segmentation.preview',JSON.stringify(args)],{env,encoding:'utf8',maxBuffer:16_000_000})
  assert.equal(cli.status,0,cli.stderr);assert.deepEqual(JSON.parse(cli.stdout).result,r)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const {expectedVersion,...payload}=args,remote=await client.callTool({name:'system.invoke',arguments:{tool:'reference_segmentation.preview',args:payload,expectedVersion}})
  assert.ok(!remote.isError,JSON.stringify(remote.structuredContent?.error));const images=remote.content.filter(c=>c.type==='image')
  assert.deepEqual(images.map(i=>i.data),[r.data,r.contactSheet]);assert.deepEqual({...remote.structuredContent.result,data:images[0].data,contactSheet:images[1].data},r)
 }finally{await client.close();sdk.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})
