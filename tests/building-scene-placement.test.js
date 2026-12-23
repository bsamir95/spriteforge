import test from 'node:test'
import assert from 'node:assert/strict'
import { bitmap,set,png } from '../core/raster.js'
import { digest } from '../core/store.js'
import { buildingPlacement,extendedFootprints } from '../core/building-scene-placement.js'
import { sceneSchema,prepareSceneProp } from '../core/scene-stage.js'
import { sceneGodotProjectFiles } from '../core/scene-godot-project.js'
import { scenePhaserProjectFiles } from '../core/scene-phaser-project.js'
import { tools } from '../core/registry.js'

function fixture(){
  // Explicit synthetic provenance fixture: geometry contract only, not a claim of generated artwork.
  const image=bitmap(128,96);set(image,20,20,[150,80,45,255])
  const collisionRects=[{x:4,y:32,width:85,height:7},...Array.from({length:4},(_,i)=>({x:10+i*5,y:42+i*7,width:21,height:7}))]
  const pivot=[64,81]
  const meta={schemaVersion:1,recipe:{name:'Fixture',plan:{width:1,height:1,rooms:[{id:'room',x:0,y:0,width:1,height:1,roof:'flat'}]}},
    originalWidth:128,originalHeight:96,originalPivot:pivot,collisionRects,originalPixelSha256:digest(image.data),
    style:{perspective:'Three-quarter',pixelScale:1,worldScale:32,lighting:'Upper left',shadow:'Lower right',locked:false,palette:[]}}
  const asset={id:'b',width:128,height:96,pivot:[.5,81/96],frames:[{}],buildingConstruction:meta}
  const ctx={p:{assets:{b:asset}},store:{render:()=>image}}
  return {ctx,asset,image,meta}
}
test('Native placement returns exact canonical rectangles, half-center positions, no writes, rejects staleness',()=>{
  const {ctx,asset,image,meta}=fixture()
  const tool=tools.get('building_constructor.placement')
  assert.equal(tool.effect,'read')
  const {prop}=tool.run(ctx,{assetId:'b',x:160,y:180})
  assert.deepEqual(prop,buildingPlacement(ctx,asset,160,180))
  assert.deepEqual(prop.anchor,[64,81])
  assert.equal(prop.collisionFootprints.length,5)
  assert.ok(extendedFootprints(prop.collisionFootprints))
  assert.deepEqual(prop.collisionFootprints.map(b=>({x:b.dx+64-b.width/2,y:b.dy+81-b.height/2,width:b.width,height:b.height})),meta.collisionRects)
  const scene={mapId:'map',spawn:[0,0],props:[prop],blocked:[]}
  assert.deepEqual(sceneSchema.parse(scene),scene)
  assert.deepEqual(prepareSceneProp(ctx,scene,320,320,prop,0).collisionFootprints,prop.collisionFootprints)
  assert.throws(()=>prepareSceneProp(ctx,scene,320,320,{...prop,anchor:[64,80]},0),/exactly match/)
  const forged=structuredClone(prop);forged.collisionFootprints[0].dx+=.5
  assert.throws(()=>prepareSceneProp(ctx,scene,320,320,forged,0),/exactly match/)
  assert.throws(()=>prepareSceneProp(ctx,scene,320,320,{...prop,x:5},0),/outside the map/)
  asset.pivot=[.5,.5]
  assert.throws(()=>buildingPlacement(ctx,asset,160,180),/pivot changed/)
  asset.pivot=[.5,81/96]
  set(image,20,20,[1,2,3,255])
  assert.throws(()=>prepareSceneProp(ctx,scene,320,320,prop,0),/pixels, size or pivot changed/)
  delete asset.buildingConstruction
  assert.throws(()=>prepareSceneProp(ctx,scene,320,320,prop,0),/4 collision/)
})
test('Legacy runtime retains 4/64 integer checks; expanded runtime uses 32/256 half-centers',()=>{
  const {ctx,asset,image}=fixture(),prop=buildingPlacement(ctx,asset,160,180)
  const godot=(extended)=>sceneGodotProjectFiles({explicitPropAnchors:true,multiPropFootprints:true,extendedPropFootprints:extended})['scene-main.gd']
  assert.match(godot(false),/local_boxes.size\(\) > 4/)
  assert.match(godot(false),/box.width > 64/)
  assert.match(godot(true),/local_boxes.size\(\) > 32/)
  assert.match(godot(true),/box.width > 256/)
  const phaser=(p)=>scenePhaserProjectFiles({manifest:{props:[{...p,image:'prop-0.png'}]},tileset:{},map:{},atlas:png(image),props:{'prop-0.png':png(image)}})['game.js'].toString()
  const simple={...prop,collisionFootprints:[{dx:0,dy:0,width:5,height:5}]}
  assert.match(phaser(simple),/length <= 4/)
  assert.match(phaser(prop),/length <= 32/)
  assert.match(phaser(prop),/Number.isInteger\(2\*n\)/)
})
