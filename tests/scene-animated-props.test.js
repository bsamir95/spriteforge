import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {studio} from '../sdk.js'
import {decode} from '../core/raster.js'
import {scenePropAnimationClips,scenePropAnimationPlan} from '../public/scene-prop-animation.js'

const bytes=v=>Buffer.from(v,'base64'),sha=v=>createHash('sha256').update(v).digest('hex')
const json=(f,k)=>JSON.parse(Buffer.from(f[k]))
const imports='sample/blank-asset-benchmark/environment/environment-motion.spriteforge'
const spec=[
 ['Wind bent river reed','wind',[16,29],48,64],
 ['Amber butterfly flutter','flutter',[12,17],112,48],
 ['Shoreline wash transition','wash',[16,32],176,80]
]
async function environment(t){
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const projectId=(await app.call('project.import_file',{data:readFileSync(imports).toString('base64')})).result.id
 const full=async(tool,args={},pid=projectId)=>app.call(tool,{projectId:pid,...args})
 const call=async(...args)=>(await full(...args)).result
 const {assets}=await call('workspace.inspect')
 const byName=new Map(assets.map(a=>[a.name,a]))
 const mapId=(await call('tileset.save',{name:'Animated décor QA',materialPair:'grass-water',seed:73,grid:[
  '00000000','00000000','00000000','11111111','11111111','11111111']})).assetId
 const props=spec.map(([name,tag,anchor,x,y])=>{
   const a=byName.get(name);assert.ok(a,name)
   const p=scenePropAnimationClips(a).find(q=>q.tag===tag);assert.ok(p)
   return {assetId:a.id,x,y,anchor,animation:{tag,phaseMs:a.frames[p.order[0]].duration}}
 })
 // Same asset, distinct per-instance phase (no automatic randomization).
 props.push({...props[0],x:208,y:64,animation:{tag:'wind',phaseMs:0}})
 const scene={mapId,spawn:[3,4],props,blocked:[]}
 return {app,full,call,projectId,scene,byName}
}
test('pure browser/core eligibility requires explicit looping non-directional clip and complete valid native order',()=>{
 const asset={width:16,height:16,frames:[{tag:'Wind',duration:100},{tag:'Wind',duration:250},{tag:'Other',duration:100}],clips:[{tag:'Wind',loop:true,direction:'none',order:[0,1,0]}]}
 assert.deepEqual(scenePropAnimationClips(asset),[{tag:'Wind',order:[0,1,0],totalMs:450}])
 assert.deepEqual(scenePropAnimationPlan(asset,{tag:'Wind'}),{tag:'Wind',order:[0,1,0],totalMs:450,phaseMs:0,initialIndex:0})
 assert.equal(scenePropAnimationPlan(asset,{tag:'Wind',phaseMs:100}).initialIndex,1)
 assert.equal(scenePropAnimationPlan(asset,{tag:'Wind',phaseMs:349}).initialIndex,1)
 assert.equal(scenePropAnimationPlan(asset,{tag:'Wind',phaseMs:350}).initialIndex,2)
 for(const v of [-1,450,NaN,1.5,'0']) assert.equal(scenePropAnimationPlan(asset,{tag:'Wind',phaseMs:v}),null)
 assert.equal(scenePropAnimationPlan(asset,{tag:'Wind',auto:true}),null)
 for(const patch of [
   {clips:[]},{clips:[{...asset.clips[0],loop:false}]},{clips:[{...asset.clips[0],direction:'left'}]},
   {clips:[{...asset.clips[0],order:[0,0]}]},{clips:[{...asset.clips[0],order:[0,1,2]}]},
   {clips:[{...asset.clips[0],order:Array(32).fill(0).concat(1)}]},{clips:[asset.clips[0],asset.clips[0]]},
   {directionSet:{}},{styleFamily:{}},{atlasId:'a'},{tileset:{}},{grid:['0']},{sceneStage:{}},{width:257},
   {frames:[{...asset.frames[0],event:'step'},...asset.frames.slice(1)]},
   {frames:[{...asset.frames[0],sfx:{}},...asset.frames.slice(1)]},
   {frames:[{...asset.frames[0],gameplay:{}},...asset.frames.slice(1)]}
 ]) assert.deepEqual(scenePropAnimationClips({...asset,...patch}),[])
})

test('real reed, butterfly and shoreline cels: deterministic phased scene preview, save, portable reopen, export PNG/timing/anchor parity',async t=>{
 const {full,call,scene}=await environment(t)
 const before=(await full('workspace.inspect')).version
 const source=new Map()
 for(const p of scene.props){
   const a=(await call('asset.inspect',{assetId:p.assetId})).asset
   source.set(p.assetId,{asset:a,plan:scenePropAnimationPlan(a,p.animation),hashes:await Promise.all(a.frames.map((_,frame)=>call('render.preview',{assetId:a.id,frame}).then(v=>sha(bytes(v.data)))))})
 }
 const preview=await call('scene.stage.preview',{scene})
 assert.equal((await full('workspace.inspect')).version,before)
 assert.deepEqual(preview.scene,scene)
 assert.equal((await call('scene.stage.preview',{scene})).data,preview.data)
 const zero=structuredClone(scene);zero.props[0].animation.phaseMs=0
 assert.notEqual((await call('scene.stage.preview',{scene:zero})).data,preview.data)
 const framePreview=decode(bytes(preview.data)),terrain=decode(bytes((await call('render.preview',{assetId:scene.mapId})).data))
 assert.equal(framePreview.w,terrain.w);assert.equal(framePreview.h,terrain.h)
 const result=await call('scene.stage.save',{scene,name:'Real animated décor'})
 const saved=(await call('asset.inspect',{assetId:result.assetId})).asset
 assert.deepEqual(saved.sceneStage,scene)
 for(const p of scene.props)assert.ok(saved.references.includes(p.assetId))
 assert.equal((await call('scene.stage.preview',{assetId:saved.id})).data,preview.data)
 let previous
 for(const target of ['godot','phaser']){
   const exportBytes=bytes((await call('scene.stage.export',{assetId:saved.id,target})).data)
   const f=unzipSync(exportBytes),prefix=target==='godot'?'':'assets/',manifest=json(f,prefix+'scene.json')
   assert.equal(manifest.props.length,4)
   assert.ok(manifest.props.every(p=>!p.collision&&!p.collisionFootprints))
   for(const [i,p] of manifest.props.entries()){
     const input=scene.props[i],a=source.get(input.assetId).asset,plan=scenePropAnimationPlan(a,input.animation)
     assert.deepEqual(p.anchor,input.anchor)
     assert.deepEqual([p.width,p.height],[a.width,a.height])
     assert.equal(p.animation.tag,plan.tag);assert.equal(p.animation.phaseMs,plan.phaseMs);assert.equal(p.animation.loop,true)
     assert.equal(p.animation.frames.length,plan.order.length)
     for(const [j,af] of p.animation.frames.entries()){
       const key='prop-'+i+'-anim-'+j+'.png',frame=plan.order[j],png=f[prefix+key]
       assert.equal(af.image,key);assert.equal(af.duration,a.frames[frame].duration)
       assert.equal(af.sha256,sha(png));assert.equal(sha(png),source.get(input.assetId).hashes[frame])
     }
     assert.equal(sha(f[prefix+p.image]),p.sha256)
     assert.equal(p.sha256,p.animation.frames[plan.initialIndex].sha256)
   }
   if(previous)assert.deepEqual(manifest,previous)
   previous=manifest
   assert.equal(bytes((await call('scene.stage.export',{assetId:saved.id,target})).data).equals(exportBytes),true)
 }
 const archive=(await call('project.export_file',{assetIds:[saved.id]})).data
 const reopened=(await full('project.import_file',{data:archive})).result.id
 assert.equal((await call('scene.stage.preview',{assetId:saved.id},reopened)).data,preview.data)
 for(const [id,{asset,hashes}] of source){
   assert.deepEqual((await call('asset.inspect',{assetId:id})).asset.frames,asset.frames)
   for(const [i,h] of hashes.entries()){
     assert.equal(sha(bytes((await call('render.preview',{assetId:id,frame:i})).data)),h)
     assert.equal(sha(bytes((await call('render.preview',{assetId:id,frame:i},reopened)).data)),h)
   }
 }
 // Reuse source references: no detached copies or dangling selected clips.
 await assert.rejects(full('asset.delete',{assetId:scene.props[0].assetId}),/still referenced/)
 const p=scene.props[0],a=source.get(p.assetId).asset
 await assert.rejects(full('timeline.clip',{assetId:a.id,tag:p.animation.tag,direction:'none',loop:false}),/Invalid saved animated decorative clip/)
})

test('animated decorators fail closed for missing opt-in, invalid phase/tag, absent anchor, unsupported collisions/style, carry/field and static brushes',async t=>{
 const {full,call,scene}=await environment(t),before=(await full('workspace.inspect')).version
 const p=scene.props[0],a=(await call('asset.inspect',{assetId:p.assetId})).asset,plan=scenePropAnimationPlan(a,p.animation)
 const bad=[{animation:undefined},{animation:{tag:'absent'}},{animation:{tag:plan.tag,phaseMs:plan.totalMs}},{animation:{tag:plan.tag,phaseMs:-1}},
   {anchor:undefined},{anchor:[33,29]},{collision:{width:8,height:8}},{collisionFootprints:[{dx:0,dy:0,width:4,height:4}]},{style:'cartoon'}]
 for(const patch of bad){
   const d=structuredClone(scene);Object.assign(d.props[0],patch)
   if(patch.animation===undefined&&Object.hasOwn(patch,'animation'))delete d.props[0].animation
   if(patch.anchor===undefined&&Object.hasOwn(patch,'anchor'))delete d.props[0].anchor
   await assert.rejects(full('scene.stage.preview',{scene:d}))
   await assert.rejects(full('scene.stage.save',{scene:d}))
 }
 for(const mode of [
   {carry:{propIndex:0,carrySpeed:10}},
   {field:{mode:'down-right',cells:[[1,1]],dugAssetId:p.assetId,wetAssetId:scene.props[1].assetId}}
 ]){
   const draft={...scene,player:{assetId:p.assetId,...mode}}
   await assert.rejects(full('scene.stage.preview',{scene:draft}),/do not support native carry or field action scenes/)
   await assert.rejects(full('scene.stage.save',{scene:draft}),/do not support native carry or field action scenes/)
 }
 assert.equal((await full('workspace.inspect')).version,before)
 const bargs={scene,members:[{assetId:p.assetId,anchor:p.anchor}],points:[[32,32]],radius:24,requestedCount:1,minSpacing:16}
 await assert.rejects(full('scene.prop_brush.preview',bargs),/Choose a static prop sprite/)
 await assert.rejects(full('scene.prop_variants.preview',{scene,families:[{id:'test-family',members:scene.props.slice(0,2).map(({assetId,anchor})=>({assetId,anchor}))}]}),/do not support scenes containing animated decorative props/)
 assert.equal((await full('workspace.inspect')).version,before)
 // Two distinct indexes with identical drawings is not an actual visible loop.
 const ghost=(await call('asset.create',{name:'No real motion',width:8,height:8,category:'Effects'})).assetId
 await call('draw.set_pixel',{assetId:ghost,x:2,y:3,color:'#28483d'})
 await call('timeline.frame',{assetId:ghost,index:0,action:'update',tag:'same',duration:100})
 await call('timeline.frame',{assetId:ghost,index:0,action:'duplicate'})
 await call('timeline.clip',{assetId:ghost,tag:'same',direction:'none',loop:true})
 await assert.rejects(full('scene.stage.preview',{scene:{...scene,props:[{assetId:ghost,x:32,y:32,anchor:[4,7],animation:{tag:'same'}}]}}),/two distinct rendered frames/)
})

test('animated decorative playback budget rejects before rendering 9 x 256x256 x 32 frames',async t=>{
 const {full,call,scene}=await environment(t)
 const assetId=(await call('asset.create',{name:'Oversized loop index',width:256,height:256,category:'Effects'})).assetId
 const steps=[{tool:'timeline.frame',args:{assetId,index:0,action:'update',tag:'wind',duration:100}}]
 for(let i=1;i<32;i++){steps.push({tool:'timeline.frame',args:{assetId,index:i-1,action:'duplicate'}})}
 steps.push({tool:'timeline.clip',args:{assetId,tag:'wind',direction:'none',loop:true}})
 await call('workflow.batch',{steps})
 const draft={...scene,props:Array.from({length:9},(_,i)=>({assetId,x:32+i,y:64,anchor:[128,200],animation:{tag:'wind'}}))}
 await assert.rejects(full('scene.stage.preview',{scene:draft}),/16-megapixel playback budget/)
})

test('static prop brush preserves authored animated instances and exact playback bytes through preview, preset, save, reopen and undo',async t=>{
 const {full,call,scene}=await environment(t)
 const id=(await call('asset.create',{name:'Static brush stone',width:8,height:8,category:'Props'})).assetId
 await call('draw.stroke',{assetId:id,kind:'rectangle',filled:true,color:'#51505b',points:[[1,1],[6,6]]})
 const member={assetId:id,anchor:[4,7],collision:{width:4,height:4}}
 const settings={radius:8,requestedCount:2,minSpacing:16,seed:71,maxNeighborDistance:96,allowedTerrain:['1']}
 const preset=(await call('scene.prop_brush_preset.save',{name:'QA static stone',members:[member],settings})).preset.id
 const source=(await full('scene.stage.save',{scene,name:'Animated decorator control'}))
 const aid=source.result.assetId
 const oldPreview=(await call('scene.stage.preview',{assetId:aid})).data
 const getExports=async()=>Object.fromEntries(await Promise.all(['godot','phaser'].map(async target=>[target,unzipSync(bytes((await call('scene.stage.export',{assetId:aid,target})).data))])))
 const original=await getExports()
 const points=[[48,144],[200,144]],args={assetId:aid,members:[member],points,...settings,expectedVersion:source.version}
 const a=await full('scene.prop_brush.preview',args),b=await full('scene.prop_brush_preset.preview',{assetId:aid,presetId:preset,points,expectedVersion:source.version})
 assert.equal(a.version,source.version);assert.equal(b.version,source.version);assert.deepEqual(a.result,b.result)
 assert.equal(a.result.placed,2);assert.deepEqual(a.result.scene.props.slice(0,4),scene.props)
 assert.deepEqual(a.result.scene.props.slice(4).map(p=>p.assetId),[id,id])
 assert.ok(a.result.scene.props.slice(4).every(x=>!x.animation&&x.collision))
 assert.deepEqual((await call('scene.stage.preview',{assetId:aid})).scene,scene)
 assert.equal((await call('scene.stage.preview',{assetId:aid})).data,oldPreview)
 await full('scene.stage.save',{scene:a.result.scene,replaceAssetId:aid,expectedVersion:a.version,name:'Animated decorator control'})
 assert.equal((await call('scene.stage.preview',{assetId:aid})).data,a.result.data)
 const updated=await getExports()
 for(const target of ['godot','phaser']){
  const prefix=target==='godot'?'':'assets/',old=json(original[target],prefix+'scene.json'),next=json(updated[target],prefix+'scene.json')
  assert.deepEqual(next.props.slice(0,4),old.props)
  for(const p of old.props)for(const f of [{image:p.image},...p.animation.frames])assert.deepEqual(updated[target][prefix+f.image],original[target][prefix+f.image])
  assert.equal(next.props.length,6);assert.ok(next.props.slice(4).every(p=>!p.animation&&p.collision))
 }
 const archive=(await call('project.export_file',{assetIds:[aid]})).data,reopen=(await full('project.import_file',{data:archive})).result.id
 assert.equal((await call('scene.stage.preview',{assetId:aid},reopen)).data,a.result.data)
 assert.deepEqual((await call('scene.stage.preview',{assetId:aid},reopen)).scene,a.result.scene)
 await full('history.undo')
 assert.deepEqual((await call('scene.stage.preview',{assetId:aid})).scene,scene)
})
