import test from 'node:test'
import assert from 'node:assert/strict'
import {worldExample,renderWorld} from '../core/terrain-world.js'
import {waterway} from '../core/waterway-art.js'
import {renderCurvedTrail} from '../core/curved-trail.js'
import {organicElevationField,renderElevation} from '../core/elevation-pilot.js'
import {bitmap} from '../core/raster.js'
import {decorateDryGround} from '../core/world-ground-decor.js'
test('decorated world keeps routing geometry and untouched non-decoration pixels',()=>{
 const old=renderWorld(worldExample),updated=renderWorld({...worldExample,decoration:'meadow'}),again=renderWorld(updated.recipe)
 assert.deepEqual(updated.image.data,again.image.data)
 assert.deepEqual(updated.decorationMask.data,again.decorationMask.data)
 assert.deepEqual(updated.routing.data,old.routing.data)
 assert.deepEqual(updated.metadata.links,old.metadata.links)
 assert.deepEqual(updated.metadata.anchors,old.metadata.anchors)
 assert.ok(Object.values(updated.metadata.decoration.stats).every(n=>n>0))
 const {worldWidth:w,worldHeight:h,originY:pad}=updated.metadata, e=worldExample.elevation
 const water=waterway({...worldExample.water,width:w,height:h,seed:e.seed})
 const trail=renderCurvedTrail({width:w,height:h,seed:e.seed,paths:worldExample.paths,rendererRevision:2})
 const levels=organicElevationField(e).levels,base=renderElevation(e),flat=renderElevation({...e,heights:e.heights.map(r=>'0'.repeat(r.length)),ramps:[]})
 let changed=0
 for(let i=0;i<updated.image.data.length;i+=4){
   assert.equal(old.image.data[i+3],updated.image.data[i+3])
   if(!updated.decorationMask.data[i+3])assert.equal(old.image.data.readUInt32LE(i),updated.image.data.readUInt32LE(i))
   else{
     const x=(i/4)%w,y=Math.floor(i/4/w)-pad,n=y*w+x,b=n*4
     assert.ok(y>=0&&y<h)
     assert.equal(levels[n],0);assert.equal(e.heights[y>>5][x>>5],'0')
     assert.equal(base.image.data.readUInt32LE(i),flat.image.data.readUInt32LE(i))
     assert.equal(water.mask.data[b],0);assert.equal(water.deckMask.data[b],0);assert.equal(trail.trail.data[b+3],0)
     if(old.image.data.readUInt32LE(i)!==updated.image.data.readUInt32LE(i))changed++
   }
 }
 assert.ok(changed>500)
})
test('fully forbidden ground never receives decorative pixels',()=>{
 const w=128,h=128,pad=0,eligible=new Uint8Array(w*h),wet=new Uint8Array(w*h).fill(1)
 const img=bitmap(w,h)
 const r=decorateDryGround(img,{w,h,pad,seed:1,eligible,wet})
 assert.equal(Object.values(r.stats).reduce((a,b)=>a+b),0)
 assert.ok(r.mask.data.every(n=>n===0))
})
