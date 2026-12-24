import {readFileSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
const [auditFile,phaserFile,outFile]=process.argv.slice(2),audit=JSON.parse(readFileSync(resolve(auditFile))),phaser=JSON.parse(readFileSync(resolve(phaserFile)))
const speeds={down:[0,1],up:[0,-1],right:[1,0],left:[-1,0]},result=[]
// Explicit authored stance intervals (end inclusive) supplied by the new art
// recipe. No estimate of foot placement in a hidden/overlapped image.
for(const [d,vec] of Object.entries(speeds)){
 const rows=audit.rows.filter(r=>r.d===d&&r.tag==='walk');assert.equal(rows.length,8)
 const m=phaser.measurements.find(v=>v.facing===d);assert.ok(m)
 const axial=['down','up'].includes(d)
 const phases=[[0,axial?2:3,'Near boot'],[4,axial?6:7,'Far boot']]
 const samples=m.samples.filter((s,i,all)=>i>0&&all[i-1].frame!==s.frame)
 for(const [start,end,name] of phases){
  const frames=rows.slice(start,end+1),sole=frames.map(r=>r.sole[name]);const record={direction:d,start,end,layer:name,visibleSolePixels:sole,occludedFrames:frames.filter(r=>!r.sole[name]).map(r=>r.position),runtimeWindows:[]}
  for(let i=0;i+end-start<samples.length;i++)if(samples[i].frame===start&&samples.slice(i,i+end-start+1).every((s,j)=>s.frame===start+j)){
   if(sole.some(s=>!s))continue;const ss=samples.slice(i,i+end-start+1),world=ss.map((x,j)=>[x.x+sole[j].x,x.y+sole[j].y]);const drift=Math.max(...world.map(v=>Math.hypot(v[0]-world[0][0],v[1]-world[0][1])));record.runtimeWindows.push({drift,world,frameOnsets: ss.map(v=>v.t)})
  }
  record.maxVisibleSoleWorldDrift=record.runtimeWindows.length?Math.max(...record.runtimeWindows.map(w=>w.drift)):null; result.push(record)
 }
}
const summary={method:'Bottommost row visible opaque boot pixel centroid, actual Phaser world translation at frame onset; measures a raster proxy, not subframe sole-lock or pure joint drift. Missing/occluded soles explicitly unknown.',results:result};writeFileSync(resolve(outFile),JSON.stringify(summary,null,2));console.log(result.map(({direction,layer,maxVisibleSoleWorldDrift,occludedFrames,runtimeWindows})=>({direction,layer,maxVisibleSoleWorldDrift,occludedFrames,windows:runtimeWindows.length})))
