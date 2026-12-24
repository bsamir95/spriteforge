// Actual SpriteForge native carry fixture; source art is not regenerated.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {Engine} from '../../core/index.js'
import {decode,bounds,region,png} from '../../core/raster.js'
const at=path=>new URL(path,import.meta.url),sha=x=>createHash('sha256').update(x).digest('hex')
const actorPath=at('../character-native-action-pro/directional-integrated/directional-actions.spriteforge')
const proofPath=at('../character-native-action-pro/directional-integrated/proof.json')
const terrainPath=at('../asset-production-pro/pilot2/willow-market.spriteforge')
export function makeNativeCarryScene({actorFile=actorPath,proofFile=proofPath}={}){
 const actorRaw=fs.readFileSync(actorFile),terrainRaw=fs.readFileSync(terrainPath),sourceProof=JSON.parse(fs.readFileSync(proofFile))
 assert.equal(sha(actorRaw),sourceProof.projectHash)
 const actor=JSON.parse(actorRaw),terrain=JSON.parse(terrainRaw),archive=structuredClone(terrain)
 const group=sourceProof.group,oldScene=Object.values(terrain.project.assets).find(a=>a.name==='Willow Market · scale-check scene')
 assert.ok(oldScene?.sceneStage)
 // Separate QA project using all native actor ancestors and the original
 // Willow source; no flattening and no mutation or reference stripping.
 for(const [id,a] of Object.entries(actor.project.assets)){
  assert.ok(!archive.project.assets[id],'Actor/terrain asset collision')
  archive.project.assets[id]={...a,projectId:archive.project.id}
 }
 archive.project.categories=[...new Set([...archive.project.categories,...actor.project.categories])]
 for(const [key,value] of Object.entries(actor.blobs)){
  if(archive.blobs[key])assert.equal(archive.blobs[key],value,'Pixel blob mismatch')
  archive.blobs[key]=value
 }
 const e=new Engine(':memory:')
 const call=(t,args)=>{const r=e.call(t,args);assert.ok(r.ok,t+': '+JSON.stringify(r.error));return r.result}
 try{
  const projectId=call('project.import_file',{data:Buffer.from(JSON.stringify(archive)).toString('base64')}).id
  const go=(t,args={})=>call(t,{projectId,...args}),raw=(t,args={})=>e.call(t,{projectId,...args}),get=id=>e.store.load(projectId).p.assets[id]
  const live=get(group.down),layer=live.layers.find(l=>l.name==='Wooden floor crate'),pickup=live.clips.find(c=>c.tag==='floor-pickup'),putdown=live.clips.find(c=>c.tag==='floor-putdown')
  assert.ok(layer&&pickup&&putdown)
  const floorImage=e.store.render(live,pickup.order[0],layer.id),b=bounds(floorImage)
  assert.deepEqual(b,{x:12,y:24,w:9,h:6})
  const crop=region(floorImage,b.x,b.y,b.w,b.h)
  const crateAnchor=[4,6],root=live.anchor.map((n,i)=>n*[live.width,live.height][i]),floorOffset=[b.x-root[0]+crateAnchor[0],b.y-root[1]+crateAnchor[1]]
  assert.deepEqual(root,[16,28]);assert.deepEqual(floorOffset,[0,2])
  for(const index of [...pickup.order.slice(0,4),...putdown.order.slice(2)]){
   assert.deepEqual(e.store.render(live,index,layer.id),floorImage,'Ground object pose changed in approved native source')
  }
  const imported=go('image.import',{name:'Native carry ground crate · exact source',category:'Props',png:png(crop).toString('base64'),provenance:'Exact isolated front pickup native cel crop, source proof '+sourceProof.projectHash})
  const crateId=imported.assetId
  assert.deepEqual(e.store.render(get(crateId)),crop)
  const original=structuredClone(oldScene.sceneStage),spawn=original.spawn.map(v=>v*32+16)
  const propIndex=original.props.length
  const player={assetId:group.down,walkSpeed:10,runSpeed:23.076923076923,walkProjectionY:.5,directionMode:'eight',anchorMode:'authored'}
  const base={...original,player,props:[...original.props,{assetId:crateId,x:spawn[0]+floorOffset[0],y:spawn[1]+floorOffset[1],anchor:crateAnchor}]}
  const enabled={...base,player:{...base.player,carry:{propIndex,carrySpeed:8}}}
  const originalStyle=structuredClone(terrain.project.style)
  const originalProps=Object.fromEntries([...new Set(original.props.map(x=>x.assetId))].map(id=>[id,e.store.render(get(id))]))
  const originalTerrain=e.store.render(get(original.mapId))
  const assertSourceUnchanged=()=>{
   assert.deepEqual(fs.readFileSync(actorFile),actorRaw);assert.deepEqual(fs.readFileSync(terrainPath),terrainRaw)
   assert.deepEqual(e.store.load(projectId).p.style,originalStyle);assert.deepEqual(get(oldScene.id).sceneStage,original)
   assert.deepEqual(e.store.render(get(original.mapId)),originalTerrain)
   for(const [id,im] of Object.entries(originalProps))assert.deepEqual(e.store.render(get(id)),im)
  }
  return {e,call,go,raw,get,projectId,group,oldScene,original,base,enabled,propIndex,crateId,crop,crateAnchor,floorOffset,root,spawn,layer,sourceHash:sourceProof.projectHash,assertSourceUnchanged,close:()=>e.store.db.close()}
 }catch(err){e.store.db.close();throw err}
}
