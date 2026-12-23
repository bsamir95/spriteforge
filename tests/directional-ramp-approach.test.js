import test from 'node:test'
import assert from 'node:assert/strict'
import {renderWorld,worldExample} from '../core/terrain-world.js'
import {organicElevationField,organicGrade,elevationConnectors} from '../core/elevation-pilot.js'
import {organicSurfaceOwners,rampLanding,landingStrip} from '../core/world-elevated-paths.js'
const e={version:1,heights:['0000000000','0011111100','0011111100','0000000000','0000000000','0000000000'],seed:81,rise:24,relief:'organic',artRevision:2,ramps:[],lateralRamps:[{x:2,y:2,direction:'west'},{x:7,y:2,direction:'east'}]}
const base={version:1,elevation:e,paths:[]}
function points(c,high){
 const l=rampLanding(c,high),[x,y]=l.endpoint
 return {x,y,width:8,[high?'rampTop':'rampApproach']:[c.x,c.y]}
}
const connectors=elevationConnectors(e)
const raised={level:1,points:connectors.map(c=>points(c,true))}
const ground=connectors.map(c=>{const p=points(c,false);return [p,{x:p.x+(c.direction==='west'?-32:32),y:p.y,width:12}]})
test('east and west raised and lower landings remain contiguous on owned flat pixels',()=>{
 const blank=renderWorld(base),recipe={...base,paths:ground,elevatedPaths:[raised]},actual=renderWorld(recipe)
 const {worldWidth:w,worldHeight:h,originY:pad}=actual.metadata
 const field=organicElevationField(e),grade=organicGrade(e,field),owners=organicSurfaceOwners(w,h,pad,grade)
 for(const c of connectors)for(const high of [true,false]){
  let changed=0
  for(const [x,y] of landingStrip(rampLanding(c,high))){
   const screen=(y+pad-grade(x,y))*w+x
   assert.equal(owners[screen],y*w+x);assert.equal(field.levels[y*w+x],high?1:0)
   assert.equal(actual.image.data[screen*4+3],255)
   if(high)assert.equal(actual.elevatedPathMask.data[screen*4+3],255)
   if(actual.image.data.readUInt32LE(screen*4)!==blank.image.data.readUInt32LE(screen*4))changed++
  }
  assert.ok(changed>30,'Expected visible continuation in each landing strip')
 }
 assert.deepEqual(actual.metadata.links,blank.metadata.links)
 assert.deepEqual(actual.routing,blank.routing)
 assert.deepEqual(actual.image,renderWorld(recipe).image)
})
test('wrong direction coordinates and unsafe level remain rejected',()=>{
 const valid={...base,paths:ground,elevatedPaths:[raised]}
 const occluded={...base,elevation:{...e,heights:e.heights.map((row,y)=>y===3?'0002200000':row)},elevatedPaths:[raised]}
 assert.throws(()=>renderWorld(occluded),/occluded or overlaps a face/)
 for(const mutation of [
  r=>r.paths[0][0].x++,
  r=>r.paths[0][0].rampApproach=[7,2],
  r=>r.elevatedPaths[0].points[0].y++,
  r=>r.elevatedPaths[0].level=2,
  r=>r.paths[0][0].width=16,
  r=>r.elevatedPaths[0].points[0].x=65
 ]){
  const r=structuredClone(valid);mutation(r);assert.throws(()=>renderWorld(r))
 }
})
