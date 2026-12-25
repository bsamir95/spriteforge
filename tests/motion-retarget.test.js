import test from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { unzipSync } from 'fflate'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { Engine } from '../core/index.js'
import { decode, region } from '../core/raster.js'
import { skeletonContacts, solveSkeleton } from '../core/skeleton.js'
import { studio } from '../sdk.js'
import { testServer } from '../scripts/test-server.js'

const hash=data=>createHash('sha256').update(data).digest('hex')
const call=(e,tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
const names=['root','shoulder','elbow','wrist','prop']
const mapped=['base','upper','forearm','hand','socket']
const read=e=>e.store.load('woodland')
const approx=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,`${a} != ${b}`)
function rig(e,{name,target=false,segments=[3,4],bend=1, direction='right'}={}) {
 const ids=target?mapped:names, [root,upper,lower,end,prop]=ids, origin=target?[13,15]:[7,10]
 const scale=target?2:1, [x,y]=origin, [a,b]=segments
 const {assetId,asset}=call(e,'asset.create',{name,width:target?48:24,height:target?44:24})
 const go=(tool,args)=>call(e,tool,{assetId,...args})
 const layer=asset.layers[0].id, limb=go('layer.create',{name:'Forearm'}).layerId
 go('draw.stroke',{layerId:layer,kind:'line',points:[[x,y],[x+scale+a,y]],color:target?'#2455a4':'#a14f2a'})
 go('draw.stroke',{layerId:limb,kind:'line',points:[[x+scale+a,y],[x+scale+a+b,y]],color:target?'#68b254':'#eab663'})
 go('skeleton.add_bone',{boneId:root,offset:origin})
 go('skeleton.add_bone',{boneId:upper,parentId:root,offset:[scale,0]})
 go('skeleton.add_bone',{boneId:lower,parentId:upper,offset:[a,0]})
 go('skeleton.add_bone',{boneId:end,parentId:lower,offset:[b,0]})
 go('skeleton.add_bone',{boneId:prop,parentId:root,offset:[scale*4,scale]})
 go('skeleton.add_chain',{chainId:target?'grasp':'reach',upperId:upper,lowerId:lower,endId:end,bend})
 go('skeleton.bind_layer',{layerId:layer,boneId:root,pivot:origin})
 go('skeleton.bind_layer',{layerId:limb,boneId:lower,pivot:[x+scale+a,y]})
 go('timeline.clip',{tag:'Idle',direction,loop:true})
 return {assetId,go,layer,limb,ids}
}
function fixture(e,options={}) {
 const source=rig(e,{name:'Source native motion'}),target=rig(e,{name:'User separate drawing',target:true,segments:[6,8],...options})
 let i=0
 for(const tag of ['pose','grasp','relative','hold']) {
   const index=++i
   source.go('timeline.frame',{index:index-1,action:'insert'})
   source.go('timeline.frame',{index,action:'update',tag,duration:80+20*index,event:`${tag}-event`})
   source.go('timeline.clip',{tag,loop:tag==='hold',direction:'right',order:tag==='hold'?[index,index]:[index]})
   source.go('skeleton.pose',{index,boneId:'root',x:1,y:-1,degrees:20})
   source.go('skeleton.pose',{index,boneId:'shoulder',x:1,y:0,degrees:15})
   source.go('skeleton.pose',{index,boneId:'elbow',x:.5,y:1,degrees:-20})
 }
 // The world target is 5px away from the authored upper joint; target
 // mapping should transform this reach to 10px instead of copying coordinates.
 const sourceAsset=read(e).p.assets[source.assetId], upper=solveSkeleton(sourceAsset.skeleton,sourceAsset.frames[2]).get('shoulder')
 source.go('skeleton.target',{index:2,chainId:'reach',target:[upper.x+4,upper.y+3]})
 source.go('skeleton.target',{index:3,chainId:'reach',target:{boneId:'prop',offset:[1,1],align:true}})
 target.go('draw.set_pixel',{layerId:target.layer,frame:0,x:14,y:14,color:'#53d9e2'})
 const retarget={boneMap:names.map((sourceBoneId,i)=>({sourceBoneId,targetBoneId:mapped[i]})),
   chainMap:[{sourceChainId:'reach',targetChainId:'grasp'}],rootScale:1.5}
 const args={assetId:target.assetId,sourceAssetId:source.assetId,tags:['pose','grasp','relative','hold'],retarget,targetFrame:0}
 return {source,target,args}
}
const apply=(e,args,p)=>call(e,'timeline.apply_motion_pack',{...args,expectedVersion:p.reviewedVersion,reviewToken:p.reviewToken})
const preview=(e,args)=>call(e,'timeline.preview_motion_pack',args)

test('explicit bone and chain mapping retargets different native dimensions, FK rest-relative and uniform IK, with exact API transport/export/undo',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-retarget-')),database=join(dir,'qa.sqlite'),e=new Engine(database),sdk=studio({database}),env={...process.env,SPRITEFORGE_DB:database}
 let other,server,client
 try{
   const {source,target,args}=fixture(e),before=read(e).p.assets[target.assetId],donor=read(e).p.assets[source.assetId],head=read(e).row.version
   assert.match(e.call('timeline.preview_motion_pack',{...args,retarget:undefined}).error.message,/matching bone geometry/)
   const p=preview(e,args)
   assert.deepEqual(p.retarget.boneScales.map(x=>[x.sourceBoneId,x.scale]),[['elbow',2],['prop',2],['root',1.5],['shoulder',2],['wrist',2]])
   assert.equal(p.frameCount,4);assert.equal(p.rows[1].warnings.includes('retargeted-ik-not-world-lock'),true)
   assert.equal(p.rows[2].warnings.includes('retargeted-ik-not-world-lock'),true)
   assert.ok(p.maxContactError<=.01);assert.equal(p.donorArtworkTransferred,false)
   assert.equal(read(e).row.version,head)
   assert.deepEqual((await sdk.call('timeline.preview_motion_pack',args)).result,p)
   const cli=spawnSync(process.execPath,['cli.js','timeline.preview_motion_pack',JSON.stringify(args)],{env,encoding:'utf8',timeout:30000})
   assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,p)
   server=await testServer(database)
   const http=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:'timeline.preview_motion_pack',args})})
   assert.equal(http.status,200);assert.deepEqual((await http.json()).result,p)
   client=new Client({name:'motion-retarget-test',version:'1'})
   await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
   const m=await client.callTool({name:'system.invoke',arguments:{tool:'timeline.preview_motion_pack',args}})
   const {data,...metadata}=p;assert.ok(m.structuredContent.ok);assert.deepEqual(m.structuredContent.result,metadata)
   assert.equal(m.content.find(c=>c.type==='image')?.data,data)
   assert.equal(JSON.parse(m.content.find(c=>c.type==='text').text).result.retarget.mappedBones,5)
   const changed={...args,retarget:{...args.retarget,rootScale:2},expectedVersion:head,reviewToken:p.reviewToken}
   assert.equal(e.call('timeline.apply_motion_pack',changed).error.code,'CONFLICT');assert.equal(read(e).row.version,head)
   apply(e,args,p)
   const a=read(e).p.assets[target.assetId];assert.deepEqual(read(e).p.assets[source.assetId],donor)
   assert.deepEqual(a.layers,before.layers);assert.deepEqual(a.skeleton,before.skeleton)
   assert.deepEqual(a.frames.slice(0,1),before.frames);assert.deepEqual(a.clips.slice(0,before.clips.length),before.clips)
   assert.deepEqual(a.frames[1].bonePose,{base:{x:1.5,y:-1.5,degrees:20},upper:{x:2,y:0,degrees:15},forearm:{x:1,y:2,degrees:-20}})
   assert.deepEqual(a.frames[3].ikTargets,{grasp:{boneId:'socket',offset:[2,2],align:true}})
   const pose=solveSkeleton(a.skeleton,a.frames[2]).get('upper'),world=a.frames[2].ikTargets.grasp
   approx(world[0]-pose.x,8);approx(world[1]-pose.y,6)
   for(const [idx,row] of p.rows.entries())for(const {index,sourceIndex,rgbaSha256} of row.frames){
     assert.equal(hash(e.store.render(a,index).data),rgbaSha256)
     assert.equal(a.frames[index].duration,donor.frames[sourceIndex].duration)
     assert.equal(a.frames[index].event,donor.frames[sourceIndex].event)
     assert.deepEqual(a.frames[index].overrides,before.frames[0].overrides)
     assert.ok(skeletonContacts(a.skeleton,a.frames[index]).every(c=>c.error<1e-7))
     const sheet=decode(Buffer.from(p.data,'base64'))
     for(const shown of row.shown)assert.deepEqual(region(sheet,shown.column*a.width,idx*a.height,a.width,a.height),e.store.render(a,shown.index))
   }
   assert.deepEqual(p.rows[3].destinationOrder,[4,4])
   const portable=call(e,'project.export_file');other=new Engine(':memory:')
   const projectId=call(other,'project.import_file',{data:portable.data}).id,reopened=other.store.load(projectId).p.assets[a.id]
   assert.deepEqual(reopened.skeleton,a.skeleton);assert.deepEqual(reopened.frames,a.frames)
   for(let i=0;i<a.frames.length;i++)assert.deepEqual(other.store.render(reopened,i),e.store.render(a,i))
   for(const engine of ['godot','phaser']){
     const pack=unzipSync(Buffer.from(call(e,'export.engine',{ids:[a.id],engine}).data,'base64'))
     const clips=JSON.parse(Buffer.from(pack['animations.json'])),atlas=decode(Buffer.from(pack['atlas.png']))
     for(const row of p.rows){const c=clips.find(c=>c.tag===row.tag);assert.deepEqual(c.frames.map(f=>f.index),row.destinationOrder)
       for(const f of c.frames)assert.deepEqual(region(atlas,...f.rect),e.store.render(a,f.index))}
   }
   call(e,'history.undo');assert.deepEqual(read(e).p.assets[target.assetId],before);assert.deepEqual(read(e).p.assets[source.assetId],donor)
 }finally{await client?.close();await server?.stop();sdk.close();other?.store.db.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5})}
})

test('proportion retarget rejects ambiguous/missing mappings, facing, topology, unsupported active chains and invalid limits without mutation',()=>{
 const e=new Engine(':memory:')
 try{
   const {source,target,args}=fixture(e,{segments:[6,7]}),p=preview(e,{...args,tags:['pose']})
   assert.equal(p.retarget.boneScales.find(x=>x.sourceBoneId==='wrist').scale,1.75)
   const head=read(e).row.version,base=read(e).p.assets[target.assetId],donor=read(e).p.assets[source.assetId]
   const bad=(patch,reason)=>{const r=e.call('timeline.preview_motion_pack',{...args,...patch});assert.equal(r.ok,false);assert.match(r.error.message,reason);assert.equal(read(e).row.version,head);assert.deepEqual(read(e).p.assets[target.assetId],base);assert.deepEqual(read(e).p.assets[source.assetId],donor)}
   bad({},/unequal segment scales/)
   bad({retarget:{...args.retarget,boneMap:args.retarget.boneMap.slice(1)}},/complete bone mapping/)
   bad({retarget:{...args.retarget,boneMap:args.retarget.boneMap.map(v=>({...v,targetBoneId:'base'}))}},/one-to-one/)
   bad({retarget:{...args.retarget,boneMap:args.retarget.boneMap.map((v,i)=>i===1?{...v,targetBoneId:'socket'}:i===4?{...v,targetBoneId:'upper'}:v)}},/hierarchy|rest direction|chain topology/)
   bad({retarget:{...args.retarget,chainMap:[]}},/explicit mapping for active IK/)
   bad({retarget:{...args.retarget,rootScale:100}},/rootScale|<=8|too big/i)
   target.go('skeleton.rest_pose',{boneId:'forearm',offset:[6,1]})
   assert.match(e.call('timeline.preview_motion_pack',{...args,tags:['pose']}).error.message,/rest direction/)
   target.go('skeleton.rest_pose',{boneId:'forearm',offset:[6,0]})
   target.go('timeline.clip',{tag:'Idle',direction:'left',loop:true})
   assert.match(e.call('timeline.preview_motion_pack',{...args,tags:['pose']}).error.message,/facing/)
   target.go('timeline.clip',{tag:'Idle',direction:'none',loop:true})
   assert.match(e.call('timeline.preview_motion_pack',{...args,tags:['pose']}).error.message,/declared directional facing/)
   target.go('timeline.clip',{tag:'Idle',direction:'right',loop:true})
   target.go('skeleton.rotation_limits',{boneId:'forearm',limits:{min:-10,max:30}})
   assert.match(e.call('timeline.preview_motion_pack',{...args,tags:['pose']}).error.message,/FK angle exceeds/)
   target.go('skeleton.rotation_limits',{boneId:'forearm',limits:null})
   target.go('skeleton.rest_pose',{boneId:'hand',offset:[8,0]})
   source.go('skeleton.target',{index:2,chainId:'reach',target:[100,100]})
   assert.match(e.call('timeline.preview_motion_pack',{...args,tags:['grasp']}).error.message,/unreachable IK target/)
 }finally{e.store.db.close()}
})

test('target IK failure produces a diagnostic preview and cannot be committed; differing chain bend rejects',()=>{
 const e=new Engine(':memory:')
 try{
   const {target,args}=fixture(e),before=read(e).p.assets[target.assetId]
   target.go('skeleton.rotation_limits',{boneId:'upper',limits:{min:0,max:20}})
   const p=preview(e,{...args,tags:['grasp']})
   assert.ok(p.maxContactError>.01);assert.ok(p.rows[0].warnings.includes('unreachable-ik-target'))
   const head=read(e).row.version
   assert.equal(e.call('timeline.apply_motion_pack',{...args,tags:['grasp'],reviewToken:p.reviewToken,expectedVersion:head}).ok,false)
   assert.equal(read(e).row.version,head);assert.deepEqual(read(e).p.assets[target.assetId].frames,before.frames)
   const reverse=rig(e,{name:'Other bend',target:true,segments:[6,8],bend:-1})
   assert.match(e.call('timeline.preview_motion_pack',{...args,assetId:reverse.assetId}).error.message,/topology or bend/)
   target.go('skeleton.rotation_limits',{boneId:'upper',limits:null})
   target.go('skeleton.rotation_limits',{boneId:'hand',limits:{min:0,max:0}})
   const aligned=preview(e,{...args,tags:['relative']})
   assert.ok(aligned.maxContactError<=.01);assert.ok(aligned.maxAlignmentError>.01)
   assert.ok(aligned.rows[0].warnings.includes('unreachable-ik-alignment'))
   const version=read(e).row.version
   assert.match(e.call('timeline.apply_motion_pack',{...args,tags:['relative'],reviewToken:aligned.reviewToken,expectedVersion:version}).error.message,/unreachable IK attachment alignment/)
   assert.equal(read(e).row.version,version)
 }finally{e.store.db.close()}
})

test('opt-in local FK rest basis transfers independent shape directions, preserves reviewed artwork and rejects IK/reversed links', async()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-retarget-basis-')),database=join(dir,'qa.sqlite'),e=new Engine(database),sdk=studio({database}),env={...process.env,SPRITEFORGE_DB:database}
 let other,server,client
 try{
   const {source,target,args}=fixture(e)
   target.go('skeleton.rest_pose',{boneId:'forearm',offset:[6,2]})
   // A translation defined on the donor's local elbow link [3,0] must
   // be rotated AND scaled for the target's independently authored [6,2].
   const strict={...args,tags:['pose']}, config={...args.retarget,restBasis:'link'}, opt={...strict,retarget:config}
   const start=read(e).row.version,before=structuredClone(read(e).p),preTarget=before.assets[target.assetId]
   assert.match(e.call('timeline.preview_motion_pack',strict).error.message,/rest direction/)
   for(const tag of ['grasp','relative']){
     const r=e.call('timeline.preview_motion_pack',{...opt,tags:[tag]})
     assert.equal(r.ok,false);assert.match(r.error.message,/FK-only clips/)
   }
   const p=preview(e,opt);assert.equal(p.retarget.method,'link-basis-fk-v1')
   approx(p.retarget.linkRotations.find(x=>x.sourceBoneId==='elbow').degrees,Math.atan2(2,6)*180/Math.PI)
   assert.equal(p.frameCount,1);assert.equal(p.donorArtworkTransferred,false)
   assert.deepEqual(read(e).p,before);assert.equal(read(e).row.version,start)
   assert.deepEqual((await sdk.call('timeline.preview_motion_pack',opt)).result,p)
   const cli=spawnSync(process.execPath,['cli.js','timeline.preview_motion_pack',JSON.stringify(opt)],{env,encoding:'utf8',timeout:30000})
   assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,p)
   server=await testServer(database)
   const http=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:'timeline.preview_motion_pack',args:opt})})
   assert.equal(http.status,200);assert.deepEqual((await http.json()).result,p)
   client=new Client({name:'motion-retarget-basis-test',version:'1'})
   await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
   const m=await client.callTool({name:'system.invoke',arguments:{tool:'timeline.preview_motion_pack',args:opt}})
   const {data,...metadata}=p;assert.deepEqual(m.structuredContent.result,metadata);assert.equal(m.content.find(c=>c.type==='image')?.data,data)
   assert.equal(JSON.parse(m.content.find(c=>c.type==='text').text).result.retarget.method,'link-basis-fk-v1')
   apply(e,opt,p)
   const a=read(e).p.assets[target.assetId],pos=a.frames[1].bonePose.forearm
   approx(pos.x,1/3);approx(pos.y,7/3);assert.equal(pos.degrees,-20)
   assert.deepEqual(a.skeleton,preTarget.skeleton);assert.deepEqual(a.layers,preTarget.layers)
   assert.deepEqual(a.frames[0],preTarget.frames[0]);assert.deepEqual(a.frames[1].overrides,preTarget.frames[0].overrides)
   assert.equal(hash(e.store.render(a,1).data),p.rows[0].frames[0].rgbaSha256)
   assert.deepEqual(read(e).p.assets[source.assetId],before.assets[source.assetId]);assert.equal(a.frames[1].event,'pose-event')
   const archive=call(e,'project.export_file',{assetIds:[a.id]});other=new Engine(':memory:')
   const id=call(other,'project.import_file',{data:archive.data}).id,restored=other.store.load(id).p.assets[a.id]
   assert.deepEqual(restored.skeleton,a.skeleton);assert.deepEqual(restored.frames,a.frames)
   for(let k=0;k<a.frames.length;k++)assert.deepEqual(other.store.render(restored,k),e.store.render(a,k))
   call(e,'history.undo');assert.deepEqual(read(e).p,before)
   target.go('skeleton.rest_pose',{boneId:'forearm',offset:[-6,0]})
   const unfit=read(e);assert.match(e.call('timeline.preview_motion_pack',opt).error.message,/turns more than 90 degrees/);assert.deepEqual(read(e),unfit)
 }finally{await client?.close();await server?.stop();sdk.close();other?.store.db.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})
