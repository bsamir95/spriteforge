import fs from 'node:fs';import assert from 'node:assert/strict'
const read=n=>JSON.parse(fs.readFileSync(new URL(n,import.meta.url))),a=read('art-contact-proof.json'),m=read('../motion/walk-proof.json'),p=read('../art/walk-art-proof.json'),intervals=[]
// Use actual independently observed owner masks; the repeated loop boundary
// uses the actual first frame with the physical root travel of phase 4.
for(const [view,frames]of Object.entries(a.rows))for(const [side,start,end]of [['left',0,2],['right',2,4]]){
 const items=[]
 for(let i=start;i<=end;i++){
  const actual=frames.find(f=>f.position===i%4).sole[side],pose=(i===4?m.loopBoundary:m.frames[i]).views[view].contacts[side]
  assert.equal(pose.planted,true);assert.deepEqual(actual.native,pose.native)
  items.push({known:actual.visible,world:pose.nativeWorld})
 }
 const known=items.filter(i=>i.known),base=known[0]?.world,drift=known.length>1?Math.max(...known.map(i=>Math.hypot(i.world[0]-base[0],i.world[1]-base[1]))):null
 intervals.push({view,side,visible:known.length,unknown:items.length-known.length,measuredDriftPx:drift})
 const rep=p.contact[view].find(x=>x.side===side);assert.equal(rep.visibleSamples,known.length)
 if(drift!==null)assert.ok(Math.abs(rep.maxVisibleMarkerDrift-drift)<1e-8)
}
const out={actualNativeOwnedMarkerIntervals:intervals,totalVisible:intervals.reduce((s,r)=>s+r.visible,0),totalUnknown:intervals.reduce((s,r)=>s+r.unknown,0),maxCardinal:Math.max(...intervals.filter(r=>!r.view.includes('-')&&r.measuredDriftPx!==null).map(r=>r.measuredDriftPx)),maxDiagonal:Math.max(...intervals.filter(r=>r.view.includes('-')&&r.measuredDriftPx!==null).map(r=>r.measuredDriftPx))}
fs.writeFileSync(new URL('compact-wrapped-contact-proof.json',import.meta.url),JSON.stringify(out,null,2)+'\n');console.log({...out,actualNativeOwnedMarkerIntervals:undefined})
