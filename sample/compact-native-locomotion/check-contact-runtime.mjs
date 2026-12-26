// Actual Phaser fixed-step position samples + measured native visible sole
// pixels. Report only sampled onset windows, not continuous slip-free physics.
import {readFileSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import assert from 'node:assert/strict'
const root=resolve(process.argv[2]??'sample/compact-native-locomotion/proof')
const proof=JSON.parse(readFileSync(join(root,'proof.json'))),runtime=JSON.parse(readFileSync(join(root,'scene/phaser-proof.json')))
const results=[]
for(const m of runtime.measurements){
 const direction=m.facing
 assert.equal(m.seen.length,8);assert.ok(Math.abs(m.measuredSpeed-proof.walkSpeed)<.03)
 const samples=m.samples.filter(s=>s.clip==='walk'),onset=[]
 // First sample may be a partial frame, don't treat it as known onset.
 for(let i=1;i<samples.length;i++)if(samples[i].frame!==samples[i-1].frame)onset.push(samples[i])
 for(const role of ['near','far']){
  const start=role==='near'?0:4,windows=[]
  for(let i=0;i+3<onset.length;i++){
   const w=onset.slice(i,i+4)
   if(!w.every((s,j)=>s.frame===start+j))continue
   const soles=w.map(s=>proof.facts[direction].walk[s.frame].soles[role])
   if(!soles.every(s=>s.sole&&s.solePixels>=2))continue
   const world=w.map((s,i)=>[s.x+soles[i].sole[0]-proof.root[0],s.y+soles[i].sole[1]-proof.root[1]])
   const drift=Math.max(...world.map(p=>Math.hypot(p[0]-world[0][0],p[1]-world[0][1])))
   windows.push({time:w[0].t,world,drift,frameOnsets:w.map(s=>s.t)})
  }
  results.push({direction,role,windows,maxDrift:windows.length?Math.max(...windows.map(w=>w.drift)):null})
 }
}
assert.equal(results.length,8)
writeFileSync(join(root,'scene/actual-visible-contact.json'),JSON.stringify({scope:'actual Phaser walk onset samples, world-position + visible native sole; not continuous no-slip claim; four-direction run scene unsupported',results},null,2)+'\n')
console.log(JSON.stringify(results.map(({direction,role,windows,maxDrift})=>({direction,role,windows:windows.length,maxDrift}))))
