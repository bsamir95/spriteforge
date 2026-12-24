import fs from 'node:fs'
import assert from 'node:assert/strict'
import {makeWalk} from '../../motion/walk-cycle.mjs'
import {skin} from '../styled-model.mjs'
const here=new URL('./',import.meta.url),put=(n,v)=>fs.writeFileSync(new URL(n,here),v)
const m=makeWalk({stepDistance:4,swingLift:1.6,frameMs:100})
assert.deepEqual(m.worldVelocity,[0,10,0]);assert.equal(m.frameCount,8)
put('walk-proof.json',JSON.stringify(m,null,2)+'\n')
// Actual full diagonal skin preflight, reject when any projected native
// volume sample lies outside original 32px cell (no cropped export).
const checks=[]
for(const f of m.frames){const s=skin('down-right',f.rig);checks.push({position:f.index,phase:f.phase,outside:s.outside,connected:s.connected})}
const outside=checks.flatMap(x=>x.outside.map(p=>({...p,position:x.position})))
assert.ok(outside.length>0,'Diagonal needs a separate visual decision if no clipping')
put('diagonal-rejected.json',JSON.stringify({status:'rejected; no diagonal Walk export',canvas:m.frames[0].rig.canvas,anchor:m.frames[0].rig.anchor,sourceRigUnmodified:true,outside,checks},null,2))
console.log('Short-step physical proof generated, diagonal rejected outside',outside)
