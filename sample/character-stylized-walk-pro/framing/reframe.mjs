// Uniform integer translation of the selected short-step rig frame, not a
// replacement pose, resize, trim or crop. Native art has its own render proof.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'
import {projectRig,projectPoint} from '../../character-dimensional-rig-pro/canonical-rig.mjs'
const here=new URL('./',import.meta.url),base=new URL('../../character-dimensional-walk-pro/art/short-step/',here)
const read=n=>readFileSync(new URL(n,base)),sha=b=>createHash('sha256').update(b).digest('hex')
export const sourcePath=new URL('walk-proof.json',base)
export const source=JSON.parse(read('walk-proof.json'))
const add=(a,b)=>a.map((x,i)=>x+b[i]),sub=(a,b)=>a.map((x,i)=>x-b[i])
const near=(a,b,t=1e-8)=>a.every((x,i)=>Math.abs(x-b[i])<=t)
export function reframe(walk,anchor=[16,28]){
 assert.ok(anchor.length===2&&anchor.every(Number.isInteger),'Native integer anchor required')
 const before=walk.frames[0].rig.anchor,delta=sub(anchor,before)
 const recipe=structuredClone(walk)
 for(const f of [...recipe.frames,recipe.loopBoundary]){
  const original=[...walk.frames,walk.loopBoundary][f.index]
  f.rig.anchor=[...anchor]
  for(const [d,yaw]of Object.entries(walk.directionYaw)){
   const old=original.views[d],projection=projectRig(yaw,f.rig)
   const screenTravel=sub(projectPoint(f.rootTravel,yaw,f.rig).screen,anchor)
   const projectedVelocity=sub(projectPoint(walk.worldVelocity,yaw,f.rig).screen,anchor)
   assert.ok(near(screenTravel,old.screenTravel)&&near(projectedVelocity,old.projectedVelocity),'reframing changed world projection')
   for(const [id,j]of Object.entries(old.physicalJoints))assert.ok(near(projection.physicalJoints[id].screen,add(j.screen,delta)),'physical joint shift mismatch')
   for(const [id,l]of Object.entries(old.landmarks)){assert.ok(near(projection.landmarks[id].screen,add(l.screen,delta)),'landmark shift mismatch');assert.deepEqual(projection.landmarks[id].visible,l.visible)}
   const nativeJoints=Object.fromEntries(Object.entries(projection.physicalJoints).map(([k,j])=>[k,j.screen.map(Math.round)]))
   const contacts=Object.fromEntries(Object.entries(f.support).map(([side,planted])=>{
    const local=projection.landmarks[side+'-sole'].screen,world=add(local,screenTravel)
    return [side,{planted,local,world,native:local.map(Math.round),nativeWorld:add(local.map(Math.round),screenTravel)}]
   }))
   f.views[d]={...projection,nativeJoints,screenTravel,projectedVelocity,contacts}
  }
 }
 return {...recipe,framing:{status:'candidate global frame translation; art preflight required',anchor:[...anchor],priorAnchor:[...before],delta,pixelScale:1,worldTravelUnchanged:true,sourceSHA256:sha(read('walk-proof.json'))}}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){const proof=reframe(source);writeFileSync(new URL('walk-proof.json',here),JSON.stringify(proof,null,2)+'\n')}
