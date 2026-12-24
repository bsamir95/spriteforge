import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,decode,png,resize,bounds} from '../../../core/raster.js'
import {compileRig} from '../../character-balanced-body-pro/profile-rig.mjs'
import {canonical,projectRig,directionYaw} from '../../character-dimensional-rig-pro/canonical-rig.mjs'
import {art,palette} from './artist-model.mjs'
const here=new URL('./',import.meta.url),old=new URL('../../character-art-direction-pro/side-refinement/',here),put=(n,b)=>fs.writeFileSync(new URL(n,here),b),read=(n,d=here)=>fs.readFileSync(new URL(n,d)),sha=b=>createHash('sha256').update(b).digest('hex'),data=r=>Buffer.from(r.data,'base64')
const e=new Engine(':memory:'),call=(tool,args={})=>{const c=e.call(tool,args);assert.ok(c.ok,tool+JSON.stringify(c.error));return c.result}
const oldBytes=read('herbalist.spriteforge',old),oldProof=JSON.parse(read('proof.json',old));assert.equal(sha(oldBytes),oldProof.projectHash)
const projectId=call('project.import_file',{data:oldBytes.toString('base64')}).id,go=(tool,args={})=>call(tool,{projectId,...args}),inspect=id=>go('asset.inspect',{assetId:id}).asset,render=(assetId,layerId)=>data(go('render.preview',{assetId,frame:0,...(layerId?{layerId}:{})})),batch=steps=>{for(let n=0;n<steps.length;n+=100)go('workflow.batch',{steps:steps.slice(n,n+100)})}
const directions=process.argv.includes('--three')?['down','down-right','right']:Object.keys(directionYaw)
const physical=structuredClone(canonical);if(process.argv.includes('--reframe'))physical.anchor=[16,28]
try{
 const baseline={},records={},views={},board=bitmap(directions.length*38,70)
 for(let i=0;i<board.data.length;i+=4)board.data.set([218,214,196,255],i)
 for(const [i,d]of directions.entries()){
  const original=oldProof.group[d],beforeBytes=render(original)
  baseline[d]={id:original,sha:sha(beforeBytes),layers:Object.fromEntries(inspect(original).layers.map(l=>[l.name,sha(render(original,l.id))]))};assert.equal(baseline[d].sha,oldProof.records[d].hash)
  blit(board,decode(beforeBytes),i*38+3,1)
  const s=art(d,physical)
  console.log(d,'parts',s.connected,'outside',s.outside,'eyes',s.eyeMarkers)
  const a=go('asset.create',{name:'Canonical native-cluster herbalist neutral '+d,width:32,height:32,category:'Characters'}).asset,assetId=a.id
  assert.equal(s.order.length,16)
  for(const [i,name]of s.order.entries()){
   const layerId=i===0?a.layers[0].id:go('layer.create',{assetId,name}).layerId
   if(i===0)go('layer.update',{assetId,layerId,patch:{name}})
   batch([...s.layers[name]].map(([i,color])=>({tool:'draw.stroke',args:{assetId,layerId,kind:'pencil',points:[[i%32,Math.floor(i/32)]],color}})))
  }
  const pre=sha(render(assetId)),recipe=compileRig(e.store.load(projectId).p.assets[assetId],physical,{joints:s.joints},{tileSize:16,kind:'mannequin'})
  batch(recipe.steps);assert.equal(sha(render(assetId)),pre)
  const b=inspect(assetId),bytes=render(assetId),im=decode(bytes),pose=go('skeleton.inspect_pose',{assetId,index:0})
  assert.equal(b.layers.length,16);assert.equal(b.skeleton.bindings.length,16);assert.equal(pose.joints.length,16)
  const solved=Object.fromEntries(pose.joints.map(j=>[j.boneId,[j.x,j.y]]))
  const p=projectRig(directionYaw[d],physical),quantization={}
  for(const [alias,physical]of Object.entries(p.aliases)){const expected=p.physicalJoints[physical].screen,rounded=expected.map(Math.round);assert.deepEqual(solved[alias],rounded);quantization[alias]=Math.hypot(expected[0]-rounded[0],expected[1]-rounded[1])}
  for(const bind of b.skeleton.bindings)assert.deepEqual(bind.pivot,solved[bind.boneId])
  const expected=bitmap(32,32)
  for(const [i,{c}]of s.composite){expected.data.set([...Buffer.from(c.slice(1),'hex'),255],i*4)}
  assert.deepEqual(im.data,expected.data)
  for(const l of b.layers){const r=decode(render(assetId,l.id)),want=s.layers[l.name];for(let i=0;i<1024;i++){if(!want.has(i))assert.equal(r.data[4*i+3],0);else assert.equal('#'+Buffer.from(r.data.subarray(i*4,i*4+3)).toString('hex'),want.get(i))}}
  const box=bounds(im);assert.ok(box.x>=1&&box.x+box.w<32)
  put(d+'.png',bytes);blit(board,im,i*38+3,37)
  records[d]={assetId,hash:sha(bytes),bounds:box,connectedComponents:s.connected,outsidePixels:s.outside,visibleLayerPixels:s.visibleCounts,headMarkers:s.eyeMarkers,physicalAliases:s.physicalAliases,limbs:s.limbs,nativeJoints:s.joints,solvedJoints:solved,quantizationError:quantization,bones:b.skeleton.bones,joints:pose.joints,layers:b.layers.map(l=>l.name),anchor:b.anchor,pivot:b.pivot,bindings:b.skeleton.bindings}
  views[d]={kind:'asset',assetId}
 }
 let group
 if(directions.length===8){group=go('character.create_direction_set',{name:'Canonical herbalist eight rest views',views,directionCount:8}).directionSet.members;for(const d of directions){assert.equal(sha(render(group[d])),records[d].hash);records[d].assetId=group[d]}}
 const project=data(go('project.export_file'));put('styled-neutral.spriteforge',project)
 const reopened=call('project.import_file',{data:project.toString('base64')}).id
 for(const r of Object.values(records))assert.equal(sha(data(call('render.preview',{projectId:reopened,assetId:r.assetId,frame:0}))),r.hash)
 for(const [d,b]of Object.entries(baseline)){assert.equal(sha(render(b.id)),b.sha);for(const l of inspect(b.id).layers)assert.equal(sha(render(b.id,l.id)),b.layers[l.name])}
 put('comparison-1x.png',png(board));put('comparison-4x.png',png(resize(board,board.w*4,board.h*4)))
 const turn=bitmap(directions.length*32,32);for(let i=0;i<turn.data.length;i+=4)turn.data.set([218,214,196,255],i)
 for(const [i,d]of directions.entries())blit(turn,decode(render(records[d].assetId)),i*32,0)
 put('turntable-1x.png',png(turn));put('turntable-4x.png',png(resize(turn,turn.w*4,128)))
 put('proof.json',JSON.stringify({sourceHash:sha(oldBytes),sourceProtected:true,projectHash:sha(project),baseline,records,group,linked:group,order:directions,palette,portableReopenExact:true,anchor:physical.anchor,scope:'Native B-informed rigid head and authored torso clusters plus pose-aware limb silhouettes; canonical physical rest joints. Editable native art; not automatic 3D deformation.'},null,2))
 console.log('PORTABLE EXACT',directions.length,'body source all layers unchanged')
}finally{e.store.db.close()}
