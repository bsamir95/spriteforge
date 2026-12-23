import {test} from 'node:test'
import assert from 'node:assert/strict'
import {normalizeBuildingPlan} from '../core/building-footprint.js'
import {renderBuilding,BUILDING_PALETTE} from '../core/building-render.js'
import {bitmap,blit,bounds,png,get,color} from '../core/raster.js'
import {createHash} from 'node:crypto'
const room=(id,x,y,width,height,roof='gable-x',wallHeight=34,kind='room')=>({id,x,y,width,height,roof,wallHeight,kind})
const render=(rooms,appearance={},lock=undefined)=>renderBuilding(normalizeBuildingPlan({width:8,height:8,rooms}),appearance,lock)
function composite(v){const im=bitmap(v.width,v.height);for(const l of v.layers)blit(im,l.image,0,0);return im}
function hash(v){return createHash('sha256').update(png(composite(v))).digest('hex')}
function inspect(v,allowed=Object.values(BUILDING_PALETTE)){
 const im=composite(v),palette=new Set(allowed.map(p=>p.slice(1).toLowerCase())),bb=bounds(im)
 assert.equal(v.layers.length,5);assert.ok(bb.x>0&&bb.y>0&&bb.x+bb.w<v.width&&bb.y+bb.h<v.height)
 for(const l of v.layers){assert.equal(l.image.w,v.width);assert.equal(l.image.h,v.height)}
 for(let i=0;i<im.data.length;i+=4){const a=im.data[i+3];assert.ok(a===0||a===255);if(a)assert.ok(palette.has(im.data.subarray(i,i+3).toString('hex')))}
 // All geometry layers excluding the background contact shade are mutually
 // visible-only, preventing layer-order occlusion errors across mixed roofs.
 for(let i=3;i<im.data.length;i+=4)assert.ok(v.layers.slice(1).filter(l=>l.image.data[i]!==0).length<=1)
 assert.ok(v.pivot[0]>=0&&v.pivot[0]<v.width&&v.pivot[1]>=0&&v.pivot[1]<v.height)
 return im
}
function enclosedAlphaHoles(im){
 const visited=new Uint8Array(im.w*im.h),q=[0];visited[0]=1
 for(let i=0;i<q.length;i++){
  const n=q[i],x=n%im.w,y=Math.floor(n/im.w)
  for(const [u,v] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(u>=0&&u<im.w&&v>=0&&v<im.h){const k=v*im.w+u;if(!visited[k]&&!im.data[k*4+3]){visited[k]=1;q.push(k)}}
 }
 let holes=0;for(let n=0;n<visited.length;n++)if(!visited[n]&&!im.data[n*4+3])holes++;return holes
}
test('native five roof modes give distinct deterministic geometry and locked palette',()=>{
 const roofs=['gable-x','gable-y','hip','shed','flat'],hashes=[]
 for(const roof of roofs){
  const rooms=[room('main',0,0,4,3,roof)],v=render(rooms,{seed:2}),w=render(rooms,{seed:2})
  assert.equal(hash(v),hash(w));assert.equal(enclosedAlphaHoles(inspect(v)),0);assert.ok(bounds(v.layers[2].image))
  assert.equal(v.metadata.roofGroups.length,1);assert.equal(v.metadata.roofGroups[0].roof,roof)
  hashes.push(hash(v))
 }
 assert.equal(new Set(hashes).size,5)
 const lock=['#233344','#614f46','#927765','#cbbda5','#d8e0ce'],v=render([room('main',0,0,4,3)],{seed:8},lock)
 inspect(v,lock)
 assert.notEqual(hash(v),hash(render([room('main',0,0,4,3)],{seed:8})))
})
test('same-roof adjoining rooms render union with no internal walls or seam',()=>{
 const whole=render([room('whole',0,0,4,3)]),split=render([room('left',0,0,2,3),room('right',2,0,2,3)])
 assert.equal(split.metadata.roofGroups.length,1)
 assert.equal(split.metadata.enclosedWallFaces,14)
 assert.equal(split.metadata.enclosedWallFaces,whole.metadata.enclosedWallFaces)
 assert.equal(hash(split),hash(whole))
 const L=render([room('wide',0,0,4,2,'hip'),room('wing',2,2,2,2,'hip')])
 assert.equal(L.metadata.roofGroups.length,1);assert.equal(L.metadata.roofGroups[0].cells.length,12);inspect(L)
 assert.notEqual(hash(L),hash(whole))
})
test('mixed roof wing, porch and terrace are real layers/metadata; enclosed collision retains logical union',()=>{
 const rooms=[room('main',0,0,4,2,'gable-x',34),room('wing',3,2,1,2,'gable-y',30),room('porch',1,2,2,1,'shed',27,'porch'),room('deck',0,2,1,1,'flat',12,'terrace')]
 const v=render(rooms,{seed:7,cellSize:16,facade:'timber'});inspect(v)
 assert.equal(v.metadata.roomCount,4);assert.equal(v.metadata.roofGroups.length,3)
 assert.ok(bounds(v.layers[4].image));assert.ok(bounds(v.layers[3].image))
 assert.equal(v.metadata.logicalCollisionRects.reduce((sum,q)=>sum+q.width*q.height,0),10)
 const door=v.metadata.openings.find(o=>o.kind==='door');assert.equal(door.side,'s');assert.equal(door.roomId,'main');assert.equal(door.nativeHeight,29);assert.ok(door.nativeWidth<=16)
 assert.deepEqual(v.metadata.doorFoot,door.foot)
 assert.ok(v.collisionRects.length>0);assert.ok(v.collisionRects.every(r=>r.width<=64&&r.width%2===0&&r.height===8&&r.x>=0&&r.y>=0))
 assert.equal(v.metadata.collisionMode,'projected-row-strips')
 const mainOnly=render(rooms.slice(0,1),{seed:7,cellSize:16,facade:'timber'});assert.notEqual(hash(v),hash(mainOnly))
})
test('appearance keeps pixel scale, no clipping, changed seed/style and rejects unsupported values',()=>{
 const rooms=[room('main',1,1,5,3,'hip',39)],a=render(rooms,{seed:1,cellSize:24}),b=render(rooms,{seed:2,cellSize:24}),c=render(rooms,{seed:1,cellSize:16,facade:'stone'})
 inspect(a);inspect(b);inspect(c);assert.notEqual(hash(a),hash(b));assert.notEqual(hash(a),hash(c));assert.ok(a.width>c.width)
 assert.throws(()=>render(rooms,{cellSize:32}),/appearance/)
 assert.throws(()=>render(rooms,{roofPitch:16}),/appearance/)
 assert.throws(()=>render(rooms,{palette:{roof:'red'}}),/color/)
 assert.throws(()=>render(rooms,{},[]),/palette/)
})

test('raised enclosed roof join preserves facade above adjacent lower porch or room',()=>{
 const main=room('high',0,0,2,1,'flat',44)
 for(const kind of ['room','porch']){
  const low=room('low',0,1,1,1,'flat',14,kind),v=render([main,low]),im=inspect(v)
  // Independent projected sample at the exposed shared wall above the low
  // roof and above the door lintel: x=8, y=24, z=35 world pixels.
  const [ox,oy]=v.metadata.projection.offset,px=8-24/4+ox,py=24/2-35+oy
  assert.deepEqual(get(v.layers[1].image,px,py),color(BUILDING_PALETTE.plaster))
  assert.deepEqual(get(im,px,py),color(BUILDING_PALETTE.plaster))
  assert.equal(get(v.layers[2].image,px,py)[3],0)
  assert.equal(v.metadata.openings.find(o=>o.kind==='door').nativeHeight,29)
  // Open porches are intentionally porous; enclosed-enclosed joins
  // must have no silhouette holes.
  if(kind==='room')assert.equal(enclosedAlphaHoles(im),0)
 }
 const lowRoom=render([room('small',0,0,2,2,'flat',24)])
 assert.equal(lowRoom.metadata.openings.find(o=>o.kind==='door').nativeHeight,19)
})
