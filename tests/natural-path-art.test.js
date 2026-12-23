import test from 'node:test'
import assert from 'node:assert/strict'
import {renderCurvedTrail} from '../core/curved-trail.js'
import {renderWorld} from '../core/terrain-world.js'
import {villageWorld} from '../scripts/fixtures/village-world.js'
import {elevationConnectors} from '../core/elevation-pilot.js'
import {rampLanding,landingStrip} from '../core/world-elevated-paths.js'
import {studio} from '../sdk.js'
import {digest} from '../core/store.js'
import {png} from '../core/raster.js'

import {independentRecipe} from './fixtures/natural-path-art.js'

function compare(r){
 const before=renderWorld(r),after=renderWorld({...r,pathArt:'natural'})
 assert.deepEqual(after.routing.data,before.routing.data)
 assert.deepEqual(after.metadata.links,before.metadata.links)
 assert.deepEqual(after.elevatedPathMask.data,before.elevatedPathMask.data)
 const {worldWidth:w,worldHeight:h,originY:pad}=after.metadata
 const t=renderCurvedTrail({width:w,height:h,seed:r.elevation.seed,paths:r.paths,rendererRevision:2})
 const allowed=new Uint8Array(w*h)
 for(const p of r.paths.flat().filter(p=>p.rampApproach)){
  const c=elevationConnectors(before.recipe.elevation).find(c=>c.x===p.rampApproach[0]&&c.y===p.rampApproach[1])
  for(const [x,y] of landingStrip(rampLanding(c,false)))allowed[y*w+x]=1
 }
 let changed=0
 for(let sy=0;sy<after.metadata.height;sy++)for(let x=0;x<w;x++){
  const i=(sy*w+x)*4,y=sy-pad
  if(after.image.data.readUInt32LE(i)===before.image.data.readUInt32LE(i))continue
  changed++
  assert.ok(after.elevatedPathMask.data[i+3]||(y>=0&&y<h&&(allowed[y*w+x]||t.trail.data[(y*w+x)*4+3])),`changed outside path at ${x},${sy}`)
 }
 assert.ok(changed>500)
 return after
}

test('natural art preserves both path masks and world routing; only path pixels change',()=>{
 const oldVillage=structuredClone(villageWorld);delete oldVillage.pathArt
 compare(oldVillage)
 const p=compare(independentRecipe)
 assert.deepEqual(renderWorld(p.recipe).image.data,p.image.data)
 const reversed=renderWorld({...p.recipe,elevatedPaths:[...p.recipe.elevatedPaths].reverse()})
 assert.deepEqual(reversed.image.data,p.image.data)
 const bad=structuredClone(p.recipe);bad.elevatedPaths[0].points[0].x++
 assert.throws(()=>renderWorld(bad))
})
test('revision three is opt-in with exact alpha and real SDK replay, including editable save',async t=>{
 const r={width:96,height:96,seed:42,paths:[[{x:4,y:16,width:8},{x:50,y:46,width:20},{x:91,y:76,width:16}]]}
 const a=renderCurvedTrail({...r,rendererRevision:2}),b=renderCurvedTrail({...r,rendererRevision:3})
 assert.equal(a.validation.paintedPixels,b.validation.paintedPixels)
 for(let i=3;i<a.trail.data.length;i+=4)assert.equal(a.trail.data[i],b.trail.data[i])
 assert.notEqual(digest(a.trail.data),digest(b.trail.data))
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const p=await app.call('terrain.trail.preview',{recipe:{...r,rendererRevision:3}})
 assert.equal(p.result.data,png(b.image).toString('base64'))
 const s=await app.call('terrain.trail.save',{recipe:{...r,rendererRevision:3}})
 assert.equal((await app.call('render.preview',{assetId:s.result.assetId})).result.data,p.result.data)
})
