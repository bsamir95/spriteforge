// Independent actual render ownership of each planted sole marker.
// Distinguishes exact landmapped pixel, boot mask, and unmeasurable occlusion.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {framePlacements} from '../../../core/layer-placement.js'
import {bitmap,blit,png} from '../../../core/raster.js'
const here=new URL('./',import.meta.url),read=n=>fs.readFileSync(new URL(n,here)),put=(n,b)=>fs.writeFileSync(new URL(n,here),b),sha=b=>createHash('sha256').update(b).digest('hex')
const bytes=read('styled-walk.spriteforge'),proof=JSON.parse(read('walk-art-proof.json')),motion=JSON.parse(read('../framing/walk-proof.json'));assert.equal(sha(bytes),proof.projectHash)
const e=new Engine(':memory:'),call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+JSON.stringify(r.error));return r.result}
const id=call('project.import_file',{data:bytes.toString('base64')}).id,p=e.store.load(id).p
try{
 let actualFrames=0,fullyVisible=0,partiallyOccluded=0,notAtMarker=0,fullyHidden=0,samples=[]
 for(const d of proof.dirs){const a=p.assets[proof.group[d]]
  for(const r of proof.records[d].frames.filter(x=>x.tag==='walk')){
   const frame=a.frames[r.frame],im=e.store.render(a,r.frame),combined=bitmap(32,32),owner=new Array(1024).fill(null),isolated={}
   for(const {layer:l,over}of framePlacements(a,frame)){if(!l.visible||l.opacity*(over.opacity??1)===0)continue
    const t=e.store.render(a,r.frame,l.id);isolated[l.name]=[]
    for(let i=0;i<1024;i++)if(t.data[4*i+3]){assert.equal(t.data[4*i+3],255);owner[i]=l.name;isolated[l.name].push([i%32,Math.floor(i/32)])}
    blit(combined,t,0,0)
   }
   assert.deepEqual(combined.data,im.data);assert.equal(sha(png(im)),r.hash);actualFrames++
   for(const side of ['left','right']){
    const marker=motion.frames[r.position].views[d].contacts[side];if(!marker.planted)continue
    const role=r.sole[side].expectedRole,[x,y]=marker.native,actual=owner[y*32+x],mask=owner.flatMap((n,i)=>n===role?[[i%32,Math.floor(i/32)]]:[])
    const exactVisible=actual===role,isolatedCount=isolated[role].length
    assert.equal(exactVisible,r.sole[side].visible);assert.equal(actual,r.sole[side].owner)
    if(mask.length===0)fullyHidden++
    if(exactVisible){if(mask.length===isolatedCount)fullyVisible++;else partiallyOccluded++}
    else notAtMarker++
    const centroid=mask.length?[mask.reduce((n,p)=>n+p[0],0)/mask.length,mask.reduce((n,p)=>n+p[1],0)/mask.length]:null
    const bottomY=mask.length?Math.max(...mask.map(x=>x[1])):null,bottom=mask.filter(x=>x[1]===bottomY),bottomCentroid=bottom.length?[bottom.reduce((n,p)=>n+p[0],0)/bottom.length,bottomY]:null
    samples.push({direction:d,position:r.position,frame:r.frame,side,role,markerNative:marker.native,markerOwner:actual,actualVisibleMarker:exactVisible,visibleMask:mask,individualLayerPixels:isolatedCount,visibleBootPixels:mask.length,occludedPixels:isolatedCount-mask.length,visibleBootCentroid:centroid,bottomEdgeCentroid:bottomCentroid,physicalWorld:marker.world,nativeMarkerWorld:exactVisible?marker.nativeWorld:null,reason:exactVisible?null:actual?'other visible layer owns physical sole coordinate':'no visible pixel at physical sole coordinate'})
   }
  }
 }
 const intervals=[]
 for(const d of proof.dirs)for(const {side,start,end}of [{side:'left',start:0,end:4},{side:'right',start:4,end:8}]){
  const items=samples.filter(s=>s.direction===d&&s.side===side&&s.position>=start&&s.position<=end);if(end===8){const first=samples.find(s=>s.direction===d&&s.side===side&&s.position===0),loop=motion.loopBoundary.views[d].contacts[side];assert.deepEqual(first.markerNative,loop.native);items.push({...first,position:8,physicalWorld:loop.world,nativeMarkerWorld:first.actualVisibleMarker?loop.nativeWorld:null,reusedActualFrame:1})}const known=items.filter(s=>s.actualVisibleMarker),origin=known[0]?.nativeMarkerWorld
  intervals.push({direction:d,side,start,end,known:known.length,unknown:items.length-known.length,maxNativeVisibleMarkerDrift:known.length>=2?Math.max(...known.map(s=>Math.hypot(s.nativeMarkerWorld[0]-origin[0],s.nativeMarkerWorld[1]-origin[1]))):null,physicalWorldDrift:items.length?Math.max(...items.map(s=>Math.hypot(s.physicalWorld[0]-items[0].physicalWorld[0],s.physicalWorld[1]-items[0].physicalWorld[1]))):null})
 }
 put('foot-visibility-proof.json',JSON.stringify({sourceHash:sha(bytes),actualFrames,samples: samples.length,cardinal:proof.cardinal,fullyVisible,partiallyOccluded,notAtMarker,fullyHidden,intervals,visibleMaskSamples:samples,note:'Actual ownership via per-frame layer rendering and composite reconstruction. Visible marker exact physical sole native pixel only. Bottom/centroid reported separately as geometric proxies, not validated ground contact when marker hidden. Frame-onset pixel quantization may drift; no claim of subframe contact.'},null,2))
 console.log({actualFrames,samples:samples.length,fullyVisible,partiallyOccluded,notAtMarker,fullyHidden,intervals})
}finally{e.store.db.close()}
