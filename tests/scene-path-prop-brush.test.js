import test from 'node:test'
import assert from 'node:assert/strict'
import {studio} from '../sdk.js'
import {bitmap,set,png} from '../core/raster.js'
import {brickPair} from '../scripts/fixtures/base-tiles/brick.js'

test('optional visible continuous path exclusion protects anchors and footprints, not canopy, and honors preset and layer visibility',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const call=async(tool,args={})=>(await app.call(tool,args)).result
 const {baseTiles}=brickPair()
 const map=(await call('tileset.save',{baseTiles,grid:Array(4).fill('000000')})).assetId
 const path=await call('terrain.path.save',{recipe:{width:192,height:128,edgeStrength:0,paths:[[{x:0,y:64,width:20},{x:191,y:64,width:20}]]},baseTiles})
 const pathOverlay={assetId:path.assetId,layerId:path.asset.layers[1].id}
 const prop=bitmap(12,24);for(let y=0;y<24;y++)for(let x=0;x<12;x++)set(prop,x,y,[25,100,70,255])
 const assetId=(await call('image.import',{png:png(prop).toString('base64'),name:'Native shrub'})).assetId
 const scene={mapId:map,spawn:[0,0],blocked:[],props:[],pathOverlay}
 const settings={radius:1,requestedCount:1,minSpacing:12,seed:72,maxNeighborDistance:64,allowedTerrain:['0']}
 const member={assetId,anchor:[6,24]}
 const args={scene,members:[member],points:[[96,64]],...settings}
 const ordinary=await call('scene.prop_brush.preview',args)
 assert.equal(ordinary.placed,1)
 assert.equal('pathOverlay' in ordinary.rejected,false)
 assert.deepEqual(await call('scene.prop_brush.preview',{...args,avoidPathOverlay:false}),ordinary)
 const before=(await app.call('workspace.inspect')).version
 const blocked=await call('scene.prop_brush.preview',{...args,avoidPathOverlay:true})
 assert.equal(blocked.placed,0);assert.ok(blocked.rejected.pathOverlay>0)
 assert.equal((await app.call('workspace.inspect')).version,before)
 const foot={...member,collisionFootprints:[{dx:0,dy:-15,width:6,height:8}]}
 const near={...args,points:[[96,84]],avoidPathOverlay:true}
 const footprints=await call('scene.prop_brush.preview',{...near,members:[foot]})
 assert.equal(footprints.placed,0);assert.ok(footprints.memberRejected.pathOverlay>0)
 assert.equal((await call('scene.prop_brush.preview',{...near,members:[member]})).placed,1,'canopy overhang stays eligible')
 const clear=await call('scene.prop_brush.preview',{...near,points:[[96,108]],members:[foot]})
 assert.equal(clear.placed,1)
 const preset=await call('scene.prop_brush_preset.save',{name:'Path safe',members:[member],settings:{...settings,avoidPathOverlay:true}})
 const presetRun=await call('scene.prop_brush_preset.preview',{presetId:preset.preset.id,scene,points:args.points})
 assert.deepEqual(presetRun,blocked)
 const archive=await call('project.export_file'),projectId=(await call('project.import_file',{data:archive.data})).id
 const restored=(await app.call('scene.prop_brush_preset.get',{projectId,presetId:preset.preset.id})).result
 assert.equal(restored.preset.settings.avoidPathOverlay,true)
 await call('layer.update',{...pathOverlay,patch:{visible:false}})
 assert.equal((await call('scene.prop_brush.preview',{...args,avoidPathOverlay:true})).placed,1)
 await call('layer.update',{...pathOverlay,patch:{visible:true,opacity:0.5}})
 assert.equal((await call('scene.prop_brush.preview',{...args,avoidPathOverlay:true})).placed,0)
 const noLayer={...scene};delete noLayer.pathOverlay
 const no=await call('scene.prop_brush.preview',{...args,scene:noLayer,avoidPathOverlay:true})
 assert.equal(no.placed,1);assert.equal(no.rejected.pathOverlay,0)
})
