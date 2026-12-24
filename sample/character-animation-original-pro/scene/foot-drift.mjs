import {readFileSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const [repo,motion,out]=process.argv.slice(2).map(v=>resolve(v))
const {studio}=await import(pathToFileURL(join(repo,'sdk.js')))
const artProof=JSON.parse(readFileSync(join(motion,'proof.json'))),phaser=JSON.parse(readFileSync(join(out,'phaser-proof.json')))
const source=readFileSync(join(motion,'worker-motion.spriteforge')),app=studio({database:':memory:'})
const vectors={down:[0,1],up:[0,-1],right:[1,0],left:[-1,0]}
try{
 const projectId=(await app.call('project.import_file',{data:source.toString('base64')})).result.id
 const go=async(t,o={})=>(await app.call(t,{...o,projectId})).result
 const results=[]
 for(const [direction,assetId] of Object.entries(artProof.group)){
  const asset=(await go('asset.inspect',{assetId})).asset
  for(const tag of ['walk','run']){
   const order=asset.clips.find(c=>c.tag===tag).order??asset.frames.flatMap((f,i)=>f.tag===tag?[i]:[])
   let elapsed=0;const starts=order.map(i=>{const t=elapsed;elapsed+=asset.frames[i].duration;return t})
   for(const [start,boneId] of [[0,'near-foot'],[4,'far-foot']]){
    const end=start+(tag==='walk'?3:2),joints=[]
    for(let i=start;i<=end;i++){
     const p=await go('skeleton.inspect_pose',{assetId,index:order[i]})
     const b=p.joints.find(j=>j.boneId===boneId)
     assert.ok(b);joints.push([b.x,b.y])
    }
    const vec=vectors[direction],speed=artProof.speed[tag]
    function driftAt(speed){
     const first=joints[0]
     const world=joints.map((j,i)=>j.map((x,d)=>x+vec[d]*speed*(starts[start+i]-starts[start])/1000))
     return Math.max(...world.map(w=>Math.hypot(...w.map((x,d)=>x-first[d]))))
    }
    const record={direction,tag,boneId,start,end,authoredSpeed:speed,authoredJointDrift:driftAt(speed),atLegacyGodotSpeed:tag==='walk'?driftAt(108):undefined,atLegacyPhaserSpeed:tag==='walk'?driftAt(110):undefined,positions:joints}
    if(tag==='walk'){
     const samples=phaser.measurements.find(m=>m.facing===direction).samples
     const onset=samples.filter((s,i)=>i>0&&samples[i-1].frame!==s.frame)
     const windows=[]
     for(let i=0;i+end-start<onset.length;i++)if(onset[i].frame===start&&onset.slice(i,i+end-start+1).every((s,j)=>s.frame===start+j)){
      const w=onset.slice(i,i+end-start+1),world=w.map((s,j)=>[s.x+joints[j][0],s.y+joints[j][1]])
      const drift=Math.max(...world.map(p=>Math.hypot(p[0]-world[0][0],p[1]-world[0][1])))
      windows.push({startTime:w[0].t,drift,sampledPositions:w.map(s=>[s.x,s.y])})
     }
     record.actualPhaserOnsetWindows=windows
     record.maxSampledRuntimeJointDrift=windows.length?Math.max(...windows.map(w=>w.drift)):null
    }
    results.push(record)
   }
  }
 }
 writeFileSync(join(out,'foot-drift-proof.json'),JSON.stringify({sourceUnchanged:true,method:'Exact solved skeleton joint positions + authored timestamp displacement; actual Phaser sampled frame transition positions add same joint offsets, discrete fixed-step/RAF timing (not subframe/visible sole tracking)',results},null,2))
 assert.deepEqual(readFileSync(join(motion,'worker-motion.spriteforge')),source)
 console.log('Authored planted phase max',Math.max(...results.map(r=>r.authoredJointDrift)),'actual sampled Phaser range',results.filter(r=>r.tag==='walk').map(r=>[r.direction,r.boneId,r.maxSampledRuntimeJointDrift]))
}finally{app.close()}
