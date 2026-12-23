import test from 'node:test'
import assert from 'node:assert/strict'
import { studio } from '../sdk.js'
import { renderWorld,worldExample } from '../core/terrain-world.js'
import { organicElevationField } from '../core/elevation-pilot.js'
import { organicSurfaceOwners } from '../core/world-elevated-paths.js'
import { unzipSync } from 'fflate'
import { png } from '../core/raster.js'
const path={level:1,points:[{x:95,y:64,width:12},{x:176,y:72,width:15},{x:176,y:120,width:8,rampTop:[5,4]}]}
const recipe={...worldExample,elevatedPaths:[path]}
test('elevated trail changes only verified visible level-one top pixels and connects to ramp',()=>{
 const base=renderWorld(worldExample),actual=renderWorld(recipe),again=renderWorld(recipe)
 assert.deepEqual(renderWorld({...worldExample,elevatedPaths:[]}).image,base.image)
 assert.deepEqual(actual.image,again.image)
 assert.deepEqual(actual.routing,base.routing)
 assert.deepEqual(actual.metadata.links,base.metadata.links)
 assert.ok(actual.metadata.elevatedPath.paintedPixels>1000)
 const {worldWidth:w,worldHeight:h,originY:pad}=actual.metadata
 const {levels}=organicElevationField(recipe.elevation)
 const grade=(x,y)=>y>=h?0:y>>5===4&&x>>5===5?Math.round((levels[y*w+x]-(y%32)/32)*24):levels[y*w+x]*24
 const owners=organicSurfaceOwners(w,h,pad,grade)
 for(let i=0;i<actual.image.data.length;i+=4){
  if(!actual.elevatedPathMask.data[i+3])assert.equal(actual.image.data.readUInt32LE(i),base.image.data.readUInt32LE(i))
  else {
   const n=owners[i/4];assert.ok(n>=0);assert.equal(levels[n],1)
   assert.equal(+recipe.elevation.heights[Math.floor(n/w/32)][(n%w)>>5],1)
   assert.ok(!(Math.floor(n/w/32)===4&&(n%w)>>5===5))
  }
 }
 for(let x=173;x<179;x++)assert.equal(actual.elevatedPathMask.data[((pad+127-24)*w+x)*4+3],255)
})
test('unsafe crossing, lower ground, slope and misplaced marker fail',()=>{
 for(const p of [
  {level:1,points:[{x:95,y:64,width:12},{x:35,y:64,width:12}]},
  {level:2,points:path.points},
  {level:1,points:[{x:176,y:80,width:8},{x:176,y:139,width:8}]},
  {level:1,points:[{x:95,y:64,width:12,rampTop:[5,4]},{x:110,y:70,width:8}]}
 ])assert.throws(()=>renderWorld({...worldExample,elevatedPaths:[p]}))
})
test('SDK elevated recipe save/open/export exact and rejected edit is read-only',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const call=async(tool,args)=>(await app.call(tool,args)).result
 const start=(await app.call('workspace.inspect')).version
 const p=await call('terrain.world.preview',{recipe})
 const save=await app.call('terrain.world.save',{recipe,fingerprint:p.fingerprint,expectedVersion:start})
 const opened=await call('terrain.world.open',{assetId:save.result.assetId})
 assert.equal(opened.data,p.data)
 const out=await call('terrain.world.export',{recipe}),files=unzipSync(Buffer.from(out.data,'base64'))
 assert.equal(Buffer.from(files['world.png']).toString('base64'),p.data)
 assert.deepEqual(Buffer.from(files['elevated-path-mask.png']),png(renderWorld(recipe).elevatedPathMask))
 const v=(await app.call('workspace.inspect')).version
 await assert.rejects(call('terrain.world.stroke',{recipe,stroke:{kind:'height',height:0,points:[[3,2]]}}))
 assert.equal((await app.call('workspace.inspect')).version,v)
})
