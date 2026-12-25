import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { unzipSync } from 'fflate'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { Engine } from '../core/index.js'
import { decode, region } from '../core/raster.js'
import { clipOrder } from '../core/clips.js'
import { studio } from '../sdk.js'
import { testServer } from '../scripts/test-server.js'

const hash = data=>createHash('sha256').update(data).digest('hex')
const call = (e,tool,args={})=>{
 const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result
}
const names=['run','jump','pickup','fishing','attack','death']
function manualRig(e, name, colors) {
 const {assetId,asset}=call(e,'asset.create',{name,width:24,height:24})
 const body=asset.layers[0].id, limb=call(e,'layer.create',{assetId,name:'Forearm'}).layerId
 call(e,'draw.stroke',{assetId,layerId:body,kind:'line',points:[[8,12],[11,12]],color:colors[0]})
 call(e,'draw.stroke',{assetId,layerId:limb,kind:'line',points:[[11,12],[15,12]],color:colors[1]})
 call(e,'skeleton.add_bone',{assetId,boneId:'trunk',offset:[8,12]})
 call(e,'skeleton.add_bone',{assetId,boneId:'elbow',parentId:'trunk',offset:[3,0]})
 call(e,'skeleton.add_bone',{assetId,boneId:'tip',parentId:'elbow',offset:[4,0]})
 call(e,'skeleton.add_chain',{assetId,chainId:'reach',upperId:'trunk',lowerId:'elbow',endId:'tip',bend:1})
 call(e,'skeleton.bind_layer',{assetId,layerId:body,boneId:'trunk',pivot:[8,12]})
 call(e,'skeleton.bind_layer',{assetId,layerId:limb,boneId:'elbow',pivot:[11,12]})
 call(e,'timeline.clip',{assetId,tag:'Idle',direction:'right',loop:true})
 return {assetId,body,limb}
}
function fixture(e) {
 const s=manualRig(e,'Authored pose controls',['#a14f2a','#eab663'])
 const t=manualRig(e,'User static drawing',['#2455a4','#68b254'])
 // The destination is a single, edited native drawing, including a frame-local cel.
 call(e,'draw.set_pixel',{assetId:t.assetId,layerId:t.body,frame:0,x:9,y:11,color:'#53d9e2'})
 call(e,'timeline.layer_order',{assetId:t.assetId,index:0,layerId:t.body,position:'front',referenceId:t.limb})
 const go=(tool,args)=>call(e,tool,{assetId:s.assetId,...args})
 let last=0
 for(const [action,tag] of names.entries()) {
   const start=last+1
   for(let i=0;i<3;i++) {
     go('timeline.frame',{index:last++,action:'insert'})
     go('timeline.frame',{index:last,action:'update',tag,duration:70+i*35+action*3,event:tag+'-'+i})
     go('skeleton.pose',{index:last,boneId:'trunk',x:i-1,y:-(action%3),degrees:0})
     go('skeleton.pose',{index:last,boneId:'elbow',degrees:(i-1)*(10+action*3)})
   }
   go('timeline.clip',{tag,direction:'right',loop:tag==='run'||tag==='fishing',order:[start+1,start,start+1,start+2]})
 }
 // An actual reachable IK key, donor-specific cel, event, layer placement,
 // collision boxes and optional sound are all explicitly represented.
 go('skeleton.target',{index:2,chainId:'reach',target:[13,14]})
 go('draw.set_pixel',{layerId:s.body,frame:2,x:8,y:11,color:'#fb2ab0'})
 go('timeline.keyframe',{layerId:s.limb,index:2,x:1,y:0})
 go('timeline.layer_order',{index:2,layerId:s.body,referenceId:s.limb,position:'front'})
 go('game.frame_boxes',{index:2,hitboxes:[{name:'tool',x:12,y:12,width:4,height:2}],hurtboxes:[]})
 go('sfx.assign_frame',{index:2,event:'run-authored-contact'})
 return {s,t}
}
function compare(e, projectId, before, sourceBefore, preview, image) {
 const project=e.store.load(projectId).p, a=project.assets[before.id]
 assert.deepEqual(project.assets[sourceBefore.id],sourceBefore)
 assert.deepEqual(a.frames.slice(0,before.frames.length),before.frames)
 assert.deepEqual(a.skeleton,before.skeleton);assert.deepEqual(a.layers,before.layers)
 assert.deepEqual(a.clips.slice(0,before.clips.length),before.clips)
 assert.equal(preview.donorArtworkTransferred,false)
 for(const [rowIndex,row] of preview.rows.entries()){
   assert.deepEqual(clipOrder(a,row.tag),row.destinationOrder)
   assert.equal(row.maxContactError<=.01,true)
   assert.equal(row.blankFrames.length,0)
   const donorToTarget=new Map(row.frames.map(f=>[f.sourceIndex,f.index]))
   assert.deepEqual(row.sourceOrder.map(i=>donorToTarget.get(i)),row.destinationOrder)
   for(const f of row.frames){
     const raw=a.frames[f.index], donor=sourceBefore.frames[f.sourceIndex]
     assert.equal(raw.duration,donor.duration);assert.equal(raw.event,f.event);assert.equal(raw.event,row.eventsAtRisk.some(r=>r.sourceIndex===f.sourceIndex)?undefined:donor.event)
     assert.deepEqual(raw.bonePose,donor.bonePose);assert.deepEqual(raw.ikTargets,donor.ikTargets)
     assert.deepEqual(raw.overrides,before.frames[0].overrides)
     assert.deepEqual(raw.layerOrder,before.frames[0].layerOrder)
     assert.equal(raw.gameplay,undefined);assert.equal(raw.sfx,undefined)
     assert.equal(hash(e.store.render(a,f.index).data),f.rgbaSha256)
   }
   for(const {index,column} of row.shown){
     assert.deepEqual(region(image,column*a.width,rowIndex*a.height,a.width,a.height),e.store.render(a,index))
   }
 }
 return a
}

test('reviewed motion pack appends six manually authored arbitrary clips atomically, preserves holds, target cels, exact SDK/CLI/REST/MCP preview and both engine packs',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-motion-pack-')), database=join(dir,'qa.sqlite'), e=new Engine(database)
 const sdk=studio({database}), env={...process.env,SPRITEFORGE_DB:database}
 let client,server,other
 try{
   const {s,t}=fixture(e), read=()=>e.store.load('woodland')
   const before=read().p.assets[t.assetId], source=read().p.assets[s.assetId], head=read().row.version
   const defaultArgs={assetId:t.assetId,sourceAssetId:s.assetId,tags:names,targetFrame:0}
   const defaultPreview=call(e,'timeline.preview_motion_pack',defaultArgs)
   assert.equal(defaultPreview.eventReview.blocked,true)
   assert.equal(defaultPreview.eventReview.affectedEventOccurrences,4)
   assert.equal(e.call('timeline.apply_motion_pack',{...defaultArgs,reviewToken:defaultPreview.reviewToken,expectedVersion:head}).ok,false)
   const args={...defaultArgs,eventPolicy:'strip-affected'}
   const preview=call(e,'timeline.preview_motion_pack',args)
   assert.equal(preview.frameCount,18);assert.equal(preview.rows.length,6);assert.equal(preview.reviewedVersion,head)
   assert.equal(preview.columns,4);assert.deepEqual(preview.eventReview,{policy:'strip-affected',blocked:false,affectedEventOccurrences:4,strippedOccurrences:4});assert.equal(preview.rows[0].frames.filter(f=>f.event).length,0);assert.ok(preview.rows.slice(1).every(r=>r.frames.every(f=>f.event)))
   assert.equal(e.call('timeline.apply_motion_pack',{...args,reviewToken:defaultPreview.reviewToken,expectedVersion:head}).error.code,'CONFLICT')
   assert.deepEqual(preview.rows[0].omittedChannels,['donor-cel-pixels','donor-gameplay','donor-layer-order','donor-layer-placement','donor-sfx'])
   assert.equal(preview.rows[0].rasterDependent,true);assert.ok(preview.rows.slice(1).every(r=>!r.rasterDependent))
   assert.ok(preview.rows.every(r=>r.distinctRenders>1))
   assert.equal(read().row.version,head);assert.deepEqual(read().p.assets[t.assetId],before)
   const image=decode(Buffer.from(preview.data,'base64'))
   assert.deepEqual([image.w,image.h],[96,144])
   const checked={...args,reviewToken:preview.reviewToken,expectedVersion:head}
   for(const bad of [{...checked,expectedVersion:head-1},{...checked,tags: names.slice(0,-1)},{...checked,reviewToken:'0'.repeat(64)},
     {...checked,expectedVersion:undefined},{...checked,tags:['run','run']},{...checked,tags:['run','missing']}]){
     assert.equal(e.call('timeline.apply_motion_pack',bad).ok,false)
     assert.equal(read().row.version,head)
   }
   assert.deepEqual((await sdk.call('timeline.preview_motion_pack',args)).result,preview)
   const cli=spawnSync(process.execPath,['cli.js','timeline.preview_motion_pack',JSON.stringify(args)],{env,encoding:'utf8',timeout:20000})
   assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,preview)
   server=await testServer(database)
   const res=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:'timeline.preview_motion_pack',args})})
   assert.equal(res.status,200);assert.deepEqual((await res.json()).result,preview)
   client=new Client({name:'motion-pack-review-test',version:'1'})
   await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
   const m=await client.callTool({name:'system.invoke',arguments:{tool:'timeline.preview_motion_pack',args}})
   assert.equal(m.structuredContent.ok,true);const {data:pngData,...metadata}=preview
   assert.deepEqual(m.structuredContent.result,metadata)
   assert.equal(m.content.find(c=>c.type==='image')?.data,pngData)
   const synopsis=JSON.parse(m.content.find(c=>c.type==='text').text).result
   assert.equal(synopsis.frameCount,18);assert.ok(synopsis.motionPack[0].warnings.includes('raster-dependent-donor'));assert.deepEqual(synopsis.eventReview,preview.eventReview);assert.equal(synopsis.motionPack[0].affectedEventOccurrences,4)
   assert.equal(read().row.version,head)
   const {expectedVersion,...applyArgs}=checked
   const applied=await client.callTool({name:'system.invoke',arguments:{tool:'timeline.apply_motion_pack',args:applyArgs,expectedVersion}})
   assert.equal(applied.structuredContent.ok,true,JSON.stringify(applied.structuredContent.error));assert.deepEqual(applied.structuredContent.result.rows,preview.rows)
   assert.equal(read().row.version,head+1)
   const a=compare(e,'woodland',before,source,preview,image)
   assert.equal(a.frames.length,19)
   // The export carries exact unique drawings and repeated authored occurrences.
   const parts=unzipSync(Buffer.from(call(e,'export.asset',{assetId:a.id,format:'clips'}).data,'base64'))
   const manifest=JSON.parse(Buffer.from(parts['clips.json']))
   for(const row of preview.rows){
     const c=manifest.clips.find(x=>x.tag===row.tag), data=JSON.parse(Buffer.from(parts[c.metadata]))
     assert.equal(c.loop,row.loop);assert.equal(c.direction,row.direction)
     assert.deepEqual(data.clips[0].order.map(i=>data.frames[i].frame),row.destinationOrder)
     const sheet=decode(Buffer.from(parts[c.image]))
     for(const frame of data.frames)assert.deepEqual(region(sheet,...frame.rect),e.store.render(a,frame.frame))
   }
   let prior
   for(const engine of ['godot','phaser']){
     const pack=unzipSync(Buffer.from(call(e,'export.engine',{ids:[a.id],engine}).data,'base64'))
     if(prior) {assert.deepEqual(pack['atlas.png'],prior['atlas.png']);assert.deepEqual(pack['animations.json'],prior['animations.json'])}
     prior=pack
     const animations=JSON.parse(Buffer.from(pack['animations.json'])), atlas=decode(Buffer.from(pack['atlas.png']))
     for(const row of preview.rows){
       const c=animations.find(x=>x.tag===row.tag);assert.equal(c.loop,row.loop)
       assert.deepEqual(c.frames.map(f=>f.index),row.destinationOrder)
       for(const f of c.frames){assert.equal(f.ms,a.frames[f.index].duration);assert.equal(f.event,a.frames[f.index].event);assert.deepEqual(region(atlas,...f.rect),e.store.render(a,f.index))}
     }
   }
   const portable=call(e,'project.export_file')
   other=new Engine(':memory:');const projectId=call(other,'project.import_file',{data:portable.data}).id
   const reopened=other.store.load(projectId).p.assets[a.id]
   assert.deepEqual(reopened.frames,a.frames);assert.deepEqual(reopened.skeleton,a.skeleton);assert.deepEqual(reopened.clips,a.clips)
   for(let i=0;i<a.frames.length;i++)assert.deepEqual(other.store.render(reopened,i),e.store.render(a,i))
   // Reapplying colliding names rejects before writes; one undo rolls back all clips.
   assert.equal(e.call('timeline.preview_motion_pack',args).ok,false)
   call(e,'history.undo');assert.deepEqual(read().p.assets[a.id],before);assert.deepEqual(read().p.assets[s.assetId],source)
   assert.equal(e.call('timeline.apply_motion_pack',checked).error.code,'CONFLICT')
   // Geometry, facing and neutral-source guard.
   call(e,'timeline.clip',{assetId:a.id,tag:'Idle',direction:'left',loop:true})
   assert.match(e.call('timeline.preview_motion_pack',args).error.message,/facing/)
   call(e,'timeline.clip',{assetId:a.id,tag:'Idle',direction:'right',loop:true})
   call(e,'skeleton.pose',{assetId:a.id,index:0,boneId:'trunk',x:1})
   assert.match(e.call('timeline.preview_motion_pack',args).error.message,/neutral/)
   call(e,'skeleton.pose',{assetId:a.id,index:0,boneId:'trunk',x:0})
   call(e,'skeleton.rest_pose',{assetId:a.id,boneId:'tip',offset:[5,0]})
   assert.match(e.call('timeline.preview_motion_pack',args).error.message,/matching bone geometry/)
 }finally{await client?.close();await server?.stop();sdk.close();other?.store.db.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5})}
})

test('native source run, pickup and fishing use editable target rest only; omitted hybrid cels and absent native tags are explicit',()=>{
 const e=new Engine(':memory:')
 try{
   const path='sample/scene-native-cultivation-pro/evidence/scene-cultivation-combined.spriteforge'
   const data=readFileSync(path),projectId=call(e,'project.import_file',{data:data.toString('base64')}).id
   const scope=(tool,args)=>call(e,tool,{projectId,...args}),read=()=>e.store.load(projectId)
   const src='d4b969d8-c34',source=read().p.assets[src], assetId=scope('asset.duplicate',{assetId:src,name:'Rest-only target'}).assetId
   scope('timeline.selection',{assetId,operation:'delete',indices:source.frames.slice(1).map((_,i)=>i+1)})
   const before=read().p.assets[assetId],args={assetId,sourceAssetId:src,tags:['run','floor-pickup','fish-cast','fish-wait','fish-reel','chop'],targetFrame:0,eventPolicy:'strip-affected'}
   assert.equal(before.frames.length,1)
   const p=scope('timeline.preview_motion_pack',args)
   assert.equal(p.frameCount,40);assert.ok(p.rows.every(r=>r.rasterDependent&&!r.blankFrames.length&&!r.edgeFrames.length))
   assert.deepEqual(p.rows.map(r=>r.distinctRenders),[8,7,6,1,5,7])
   assert.equal(p.rows.find(r=>r.tag==='fish-wait').distinctRenders,1);assert.ok(p.rows.find(r=>r.tag==='fish-wait').warnings.includes('single-distinct-raster'))
   assert.ok(p.maxContactError<=.01)
   assert.match(e.call('timeline.preview_motion_pack',{projectId,...args,tags:['attack']}).error.message,/No authored clip/)
   scope('timeline.apply_motion_pack',{...args,expectedVersion:p.reviewedVersion,reviewToken:p.reviewToken})
   compare(e,projectId,before,source,p,decode(Buffer.from(p.data,'base64')))
   assert.deepEqual(readFileSync(path),data)
 }finally{e.store.db.close()}
})

test('new motion cels detach live target links; unreachable IK and incompatible target cannot commit',()=>{
 const e=new Engine(':memory:')
 try{
   const donor=manualRig(e,'Authored donor',['#a14f2a','#eab663'])
   const target=manualRig(e,'Linked target',['#2455a4','#68b254'])
   const {assetId}=target, sourceAssetId=donor.assetId
   call(e,'draw.set_pixel',{assetId,layerId:target.body,frame:0,x:9,y:11,color:'#53d9e2'})
   call(e,'timeline.frame',{assetId,index:0,action:'duplicate'})
   call(e,'timeline.cel',{assetId,index:1,from:0,layerId:target.body,op:'link'})
   for(let i=0;i<2;i++) {
     call(e,'timeline.frame',{assetId:sourceAssetId,index:i,action:'insert'})
     call(e,'timeline.frame',{assetId:sourceAssetId,index:i+1,action:'update',tag:'new-action'})
     call(e,'skeleton.pose',{assetId:sourceAssetId,index:i+1,boneId:'trunk',y:-i-1})
   }
   call(e,'timeline.clip',{assetId:sourceAssetId,tag:'new-action',direction:'right',loop:false})
   const args={assetId,sourceAssetId,tags:['new-action'],targetFrame:0}
   const live=()=>e.store.load('woodland'),before=live().p.assets[assetId]
   call(e,'skeleton.target',{assetId:sourceAssetId,index:1,chainId:'reach',target:[100,100]})
   const blocked=call(e,'timeline.preview_motion_pack',args)
   assert.ok(blocked.maxContactError>.01)
   assert.ok(blocked.rows[0].warnings.includes('unreachable-ik-target'))
   const head=live().row.version
   assert.equal(e.call('timeline.apply_motion_pack',{...args,expectedVersion:head,reviewToken:blocked.reviewToken}).ok,false)
   assert.equal(live().row.version,head);assert.deepEqual(live().p.assets[assetId],before)
   call(e,'skeleton.target',{assetId:sourceAssetId,index:1,chainId:'reach'})
   const p=call(e,'timeline.preview_motion_pack',args)
   assert.equal(p.targetCelLinksDetached,1)
   call(e,'timeline.apply_motion_pack',{...args,expectedVersion:p.reviewedVersion,reviewToken:p.reviewToken})
   const applied=live().p.assets[assetId], b0=before.frames[0].overrides[target.body]
   assert.ok(b0.celLink);assert.deepEqual(applied.frames.slice(0,2),before.frames)
   const {celLink,...pixels}=b0
   assert.deepEqual(applied.frames[2].overrides[target.body],pixels)
   assert.deepEqual(applied.frames[3].overrides[target.body],pixels)
   call(e,'draw.set_pixel',{assetId,layerId:target.body,frame:2,x:8,y:11,color:'#fa0acb'})
   const edited=live().p.assets[assetId]
   assert.deepEqual(edited.frames.slice(0,2),before.frames)
   assert.deepEqual(edited.frames[3],applied.frames[3])
   assert.notDeepEqual(edited.frames[2],applied.frames[2])
 }finally{e.store.db.close()}
})
