import test from 'node:test'
import assert from 'node:assert/strict'
import {worldExample,renderWorld} from '../core/terrain-world.js'
import {worldEngineData,worldEngineFiles} from '../core/world-engine-project.js'
import {studio} from '../sdk.js'
import {unzipSync} from 'fflate'
import {png,get} from '../core/raster.js'
test('mixed world exports exact raster and validated graph, with bridge passable center and blocked rail',()=>{
 const world=renderWorld(worldExample),data=worldEngineData(world)
 assert.ok(data.edges.some(([a,b])=>data.nodes[a].level!==data.nodes[b].level))
 assert.ok(data.edges.length>0)
 assert.equal(data.crossings.length,1)
 assert.ok(data.crossings[0].points.length>=24)
 assert.ok(data.crossings[0].points.every(([x,y])=>get(world.routing,x,y)[0]===0))
 assert.ok(data.crossings[0].blocked)
 assert.equal(get(world.routing,...data.crossings[0].blocked)[0],255)
 const route=data.crossings[0].connection
 assert.ok(route,'Example bridge must connect two live graph anchors')
 assert.notEqual(route.nodes[0],route.nodes[1])
 assert.ok(route.points.length>data.crossings[0].points.length)
 for(const [k,id] of route.nodes.entries()){
  const a=data.nodes[id],p=route.points[k===0?0:route.points.length-1]
  assert.equal(a.level,0)
  assert.deepEqual(a.pixel,[p[0],p[1]+data.originY])
  assert.ok(data.edges.some(e=>e.includes(id)))
 }
 for(let i=0;i<route.points.length;i++){
  const [x,y]=route.points[i];assert.equal(get(world.routing,x,y)[0],0)
  if(i){const [u,v]=route.points[i-1];assert.equal(Math.abs(x-u)+Math.abs(y-v),1)}
 }
 // The true bridge remains geometric but cannot silently teleport onto the graph
 // if no edges exist or if its approaches are obstructed.
 const disconnected={...world,metadata:{...world.metadata,links:[]}}
 assert.equal(worldEngineData(disconnected).crossings[0].connection,null)
 for(const target of ['godot','phaser','tiled']){
  const files=worldEngineFiles(world,target)
  assert.deepEqual(files['world.png'],png(world.image))
  assert.deepEqual(files['routing-mask.png'],png(world.routing))
  assert.equal(JSON.parse(Buffer.from(files['runtime.json'])).edges.length,data.edges.length)
  if(target==='tiled'){
   const map=JSON.parse(Buffer.from(files['world.tmj']))
   assert.equal(map.tilesets.length,0)
   assert.equal(map.layers[0].type,'imagelayer')
   assert.equal(map.layers[1].visible,false)
   assert.equal(map.layers[1].objects.length,data.edges.length+data.crossings.length)
  }
 }
})
test('SDK engine export is read-only and supplies native Godot project',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const version=(await app.call('workspace.inspect')).version
 const out=(await app.call('terrain.world.engine_export',{recipe:worldExample,target:'godot'})).result
 const files=unzipSync(Buffer.from(out.data,'base64'))
 assert.ok(files['project.godot']&&files['world.gd']&&files['world.tscn'])
 assert.equal((await app.call('workspace.inspect')).version,version)
})
