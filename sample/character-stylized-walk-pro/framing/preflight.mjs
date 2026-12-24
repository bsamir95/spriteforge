// Examine source-model native ray coverage for all 64 original poses. Shift
// all occupied samples uniformly by the candidate integer delta. No source
// model edits. Fresh native render of the new art model remains separate.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {skin} from '../../character-dimensional-walk-pro/art/styled-model.mjs'
import {source} from './reframe.mjs'
const here=new URL('./',import.meta.url),read=name=>readFileSync(new URL(name,here)),sha=b=>createHash('sha256').update(b).digest('hex'),candidate=JSON.parse(read('walk-proof.json')),delta=candidate.framing.delta,records=[]
const allCoords=(v)=>[...v.owner.keys()].map(i=>[i%32,Math.floor(i/32)]).concat(v.outside.map(p=>[p.x,p.y]))
const rank=(coords)=>({minX:Math.min(...coords.map(p=>p[0])),maxX:Math.max(...coords.map(p=>p[0])),minY:Math.min(...coords.map(p=>p[1])),maxY:Math.max(...coords.map(p=>p[1]))})
for(const d of Object.keys(source.directionYaw))for(const f of source.frames){
 const v=skin(d,f.rig),coords=allCoords(v),before=rank(coords),shifted=coords.map(p=>[p[0]+delta[0],p[1]+delta[1]]),after=rank(shifted)
 const out=shifted.filter(([x,y])=>x<0||x>=32||y<0||y>=32)
 assert.ok(v.outside.every(p=>p.x>=-1&&p.x<=32&&p.y>=-1&&p.y<=32),'source scan border violated')
 records.push({direction:d,index:f.index,phase:f.phase,before,after,outsideBefore:v.outside,outsideAfter:out,components:v.connected})
 console.log(d,f.index,'source outside',v.outside.length,'candidate outside',out.length,'rows',before.minY,before.maxY)
}
const flat=records.flatMap(r=>[[r.before.minX,r.before.minY],[r.before.maxX,r.before.maxY]])
const sourceBounds=rank(flat),candidateBounds=rank(flat.map(([x,y])=>[x+delta[0],y+delta[1]]))
const feasibleShiftY={min:-sourceBounds.minY,max:31-sourceBounds.maxY}
const minimumUniformY=feasibleShiftY.min<=0&&feasibleShiftY.max>=0?0:feasibleShiftY.max<0?feasibleShiftY.max:feasibleShiftY.min
assert.ok(feasibleShiftY.min<=feasibleShiftY.max)
assert.equal(delta[1],minimumUniformY,'candidate not minimal')
assert.ok(records.every(r=>r.outsideAfter.length===0),'candidate clipping')
const report={status:'source skin sampled occupancy plus integer translation preflight; fresh candidate renderer still required',shapeScan:'source native skin checks -1..32 inclusive; sample occupancy at border included before translation',sourceBounds,candidateBounds,frames:records.length,minimumUniformY,feasibleShiftY,sourceOutsideSamples:records.flatMap(r=>r.outsideBefore.map(p=>({...p,direction:r.direction,index:r.index}))),candidateOutsideSamples:records.flatMap(r=>r.outsideAfter),records,candidateHash:sha(read('walk-proof.json'))}
writeFileSync(new URL('framing-preflight.json',here),JSON.stringify(report,null,2)+'\n')
console.log(JSON.stringify({...report,records:undefined},null,2))
