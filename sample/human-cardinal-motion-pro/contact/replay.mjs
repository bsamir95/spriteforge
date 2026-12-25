import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {clipOrder} from '../../../core/clips.js'
import {skeletonContacts} from '../../../core/skeleton.js'
import {bitmap,blit,png,resize} from '../../../core/raster.js'
const here=new URL('./',import.meta.url)
const read=(path)=>fs.readFileSync(new URL(path,here))
const sha=(data)=>createHash('sha256').update(data).digest('hex')
const combined=read('../../scene-native-cultivation-pro/evidence/scene-cultivation-combined.spriteforge')
const right=fs.readFileSync(process.argv[2]??new URL('../../../output/human-hybrid/input/human-right/editable.spriteforge',here))
const e=new Engine(':memory:')
const call=(tool,args)=>{const r=e.call(tool,args);assert.ok(r.ok,tool+JSON.stringify(r.error));return r.result}
const importProject=(b)=>call('project.import_file',{data:b.toString('base64')}).id
const commonProject=importProject(combined),rightProject=importProject(right)
const path='../../character-stylized-walk-pro/'
const walk=JSON.parse(read(path+'framing/walk-proof.json')),aliases=JSON.parse(read(path+'art/walk-art-proof.json')).records
const run=JSON.parse(read('../../character-native-action-pro/run/run-proof.json'))
const sourceHashes={combined:sha(combined),right:sha(right)}
const ids={down:'ce1e5896-612',left:'a57422df-694',up:'f319cc4e-311',right:'77ebc419-f80'}
const report={sourceHashes,locomotion:[],stationary:[],scope:'Explicit authored stance only; sole proxy, not physics. Source art unchanged.'}
const sheet=bitmap(32*8,32*8)
const aget=(projectId,id)=>e.store.load(projectId).p.assets[id]
for(const [d,assetId] of Object.entries(ids)){
 const projectId=d==='right'?rightProject:commonProject
 const a=aget(projectId,assetId),before=sha(JSON.stringify(a))
 for(const [tag,proof] of Object.entries({walk,run})){
  const order=clipOrder(a,tag);assert.equal(order.length,proof.frames.length)
  const specs=[]
  for(const boneId of ['near-foot','far-foot']){
   const physical=aliases[d].physicalAliases[boneId].replace('-foot','')
   const layerId=a.skeleton.bindings.find(b=>b.boneId===boneId).layerId
   let first=-1
   for(let i=0;i<=order.length;i++){
    const planted=i<order.length&&proof.frames[i].groundContacts[physical].planted
    if(planted&&first===-1)first=i
    if(!planted&&first!==-1){
     if(i-first>=2)specs.push({tag,boneId,start:first,end:i-1,velocity:proof.frames[0].views[d].projectedVelocity,axis:'xy',sole:{layerId,tolerance:1}})
     first=-1
    }
   }
  }
  for(const spec of specs){
   const v=call('quality.audit_animation',{projectId,assetId,tags:[tag],contacts:[spec]}).validation
   report.locomotion.push({direction:d,assetId,spec,contact:v.contacts[0],warnings:v.issues.filter(i=>['sole-drift','sole-contact-not-comparable','foot-drift'].includes(i.code))})
  }
  for(const [i,index] of order.entries())blit(sheet,e.store.render(a,index),i*32,(Object.keys(ids).indexOf(d)*2+(tag==='run'?1:0))*32)
 }
 for(const tag of ['floor-pickup','floor-putdown','fish-cast','fish-wait','fish-reel']){
   const order=clipOrder(a,tag);if(!order.length){report.stationary.push({direction:d,tag,status:'not-authored'});continue}
   // No generalization to undeclared grips and no motion assumption: the
   // existing source poses expose explicitly active target constraints.
   const frames=order.map(index=>({index,contacts:skeletonContacts(a.skeleton,a.frames[index])}))
   const feet=[]
   for(const boneId of ['near-foot','far-foot']){
     const chain=a.skeleton.chains.find(c=>c.endId===boneId)
     if(!chain||!order.every(index=>Array.isArray(a.frames[index].ikTargets?.[chain.id])))continue
     const target=a.frames[order[0]].ikTargets[chain.id]
     if(!order.every(index=>JSON.stringify(a.frames[index].ikTargets[chain.id])===JSON.stringify(target)))continue
     const layerId=a.skeleton.bindings.find(b=>b.boneId===boneId).layerId
     const spec={tag,boneId,start:0,end:order.length-1,velocity:[0,0],axis:'xy',sole:{layerId,tolerance:1}}
     const v=call('quality.audit_animation',{projectId,assetId,tags:[tag],contacts:[spec]}).validation
     feet.push(v.contacts[0])
   }
   report.stationary.push({direction:d,tag,frames,feet})
 }
 assert.equal(sha(JSON.stringify(aget(projectId,assetId))),before)
}
// Corrupt only an in-memory duplicate of the fitted right asset (never the source).
const original=aget(rightProject,ids.right)
const originalBefore=sha(JSON.stringify(original))
const duplicateId=call('asset.duplicate',{projectId:rightProject,assetId:ids.right,name:'Contact QA controlled error'}).assetId
const duplicate=aget(rightProject,duplicateId)
const layerId=duplicate.skeleton.bindings.find(b=>b.boneId==='near-foot').layerId
const spec={tag:'walk',boneId:'near-foot',start:4,end:7,velocity:[10,0],axis:'xy',sole:{layerId,tolerance:1}}
const audit=()=>call('quality.audit_animation',{projectId:rightProject,assetId:duplicateId,tags:['walk'],contacts:[spec]}).validation
const prior=audit().contacts[0],index=clipOrder(duplicate,'walk')[5]
assert.equal(prior.drift,0); assert.equal(prior.sole.drift,0)
const x=duplicate.frames[index].overrides?.[layerId]?.x??0
call('timeline.keyframe',{projectId:rightProject,assetId:duplicateId,layerId,index,x:x+2})
const after=audit().contacts[0]
assert.equal(after.drift,prior.drift)
assert.equal(after.sole.drift,2)
assert.equal(sha(JSON.stringify(aget(rightProject,ids.right))),originalBefore)
report.controlledError={sourceId:ids.right,sourceProtected:true,clipPosition:5,localRasterOffsetX:2,before:prior,after}
fs.writeFileSync(new URL('proof.json',here),JSON.stringify(report,null,2)+'\n')
fs.writeFileSync(new URL('cardinal-native.png',here),png(sheet))
fs.writeFileSync(new URL('cardinal-4x.png',here),png(resize(sheet,sheet.w*4,sheet.h*4)))
console.log(JSON.stringify(report.locomotion.map(({direction,spec,contact})=>({direction,tag:spec.tag,bone:spec.boneId,start:spec.start,end:spec.end,velocity:spec.velocity,layer:spec.sole.layerId,joint:contact.drift,sole:contact.sole.drift,unknown:contact.sole.unknownPositions})),null,2))
e.store.db.close()
