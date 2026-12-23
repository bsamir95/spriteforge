// Independent visual-only path mask exclusion. No production code imported for geometry.
import test from 'node:test'
import assert from 'node:assert/strict'
import {studio} from '../sdk.js'
import {unzipSync} from 'fflate'
import {bitmap,decode,png,set} from '../core/raster.js'
import {brickPair} from '../scripts/fixtures/base-tiles/brick.js'

const b64=s=>Buffer.from(s,'base64')
const unpack=r=>unzipSync(b64(r.data))
const rgba=(p,x,y)=>p.data[(y*p.w+x)*4+3]
const around=([x,y])=>[[x,y],[x+1,y],[x-1,y],[x,y+1],[x,y-1]]
const contains=(p,coord)=>rgba(p,...coord)>0
function covered(x,y,foot){
 let taken=[]
 for(let Y=Math.floor(y+foot.dy-foot.height/2);Y<Math.ceil(y+foot.dy+foot.height/2);Y++)
  for(let X=Math.floor(x+foot.dx-foot.width/2);X<Math.ceil(x+foot.dx+foot.width/2);X++)taken.push([X,Y])
 return taken
}

test('opt-in visual path exclusion respects alpha and full local footprints, not canopy or physics, with legacy/default compatibility and preset replay',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const call=async(tool,args={})=>(await app.call(tool,args)).result
 const {baseTiles}=brickPair()
 const map=await call('tileset.save',{baseTiles,grid:Array(6).fill('00000000')})
 const path=await call('terrain.path.save',{recipe:{width:256,height:192,seed:101,paths:[[{x:0,y:88,width:24},{x:90,y:88,width:27},{x:170,y:84,width:23},{x:255,y:84,width:24}]]},baseTiles})
 const pathOverlay={assetId:path.assetId,layerId:path.asset.layers[1].id}
 const p=decode(b64((await call('render.preview',pathOverlay)).data))
 const sprite=bitmap(14,40)
 for(let y=1;y<38;y++)for(let x=1;x<13;x++)set(sprite,x,y,[20,170,110,255])
 const prop=await call('image.import',{name:'Wide canopy no inferred collision',png:png(sprite).toString('base64')})
 const plain={assetId:prop.assetId,anchor:[7,39]}
 const local={...plain,collisionFootprints:[{dx:0,dy:-6,width:9,height:17}]}
 const scene={mapId:map.assetId,spawn:[0,0],blocked:[],props:[]}
 const withPath={...scene,pathOverlay}
 const on=[130,86]
 assert.ok(around(on).every(x=>contains(p,x)),'fixture entirely inside path')
 // Dynamically choose an anchor point whose entire 1px brush disk is clear,
 // but every candidate offset footprint overlaps one visible path pixel.
 let beside
 for(let y=103;y<125&&!beside;y++)for(let x=90;x<161&&!beside;x++){
  const candidates=around([x,y])
  if(candidates.every(v=>!contains(p,v)&&covered(...v,local.collisionFootprints[0]).some(pos=>contains(p,pos))))beside=[x,y]
 }
 assert.ok(beside,'fixture must find clear anchors and overlapping offset collider')
 const defaults={members:[plain],points:[on],radius:1,requestedCount:1,minSpacing:1,seed:47,maxNeighborDistance:64,allowedTerrain:['0']}
 const preview=(extra={})=>call('scene.prop_brush.preview',{scene:withPath,...defaults,...extra})
 const old=await preview({scene}),oldFalse=await preview({scene,avoidPathOverlay:false})
 assert.deepEqual(oldFalse,old,'false preserves legacy response')
 const oldTrue=await preview({scene,avoidPathOverlay:true})
 assert.deepEqual(oldTrue.scene,old.scene,'without overlay opt-in changes no placements')
 assert.equal(oldTrue.data,old.data)
 const normal=await preview(),disabled=await preview({avoidPathOverlay:false})
 assert.deepEqual(disabled,normal,'default false on path-linked scene')
 assert.equal(normal.placed,1)
 const version=(await app.call('workspace.inspect')).version
 const guarded=await preview({avoidPathOverlay:true})
 assert.equal(guarded.placed,0)
 assert.ok(Object.entries(guarded.rejected).some(([key,count])=>/path/i.test(key)&&count>0),'path-only rejected metric')
 assert.equal((await app.call('workspace.inspect')).version,version)
 assert.deepEqual(guarded.scene,withPath)
 // The anchor-only case deliberately allows the opaque 40px canopy to
 // overlap the path. This must NOT be treated as a collision footprint.
 const allowed=await preview({points:[beside],avoidPathOverlay:true})
 assert.equal(allowed.placed,1)
 const only=allowed.added[0]
 assert.ok(!contains(p,[only.x,only.y]))
 assert.ok(Array.from({length:37},(_,i)=>[only.x,only.y-38+i]).some(q=>contains(p,q)),'canopy crosses path visually')
 const noFootprint=await preview({points:[beside],members:[local],avoidPathOverlay:false})
 assert.equal(noFootprint.placed,1)
 const footRejected=await preview({points:[beside],members:[local],avoidPathOverlay:true})
 assert.equal(footRejected.placed,0)
 assert.ok(Object.entries(footRejected.memberRejected).some(([key,count])=>/path/i.test(key)&&count>0),'offset collider path-only metric')
 // Existing manually placed props on the route are not moved or auto-removed.
 const manual={...plain,x:on[0],y:on[1]}
 const existing={...withPath,props:[manual]}
 const manualResult=await preview({scene:existing,points:[beside],avoidPathOverlay:true})
 assert.deepEqual(manualResult.scene.props[0],manual)
 // Save/read of option via preset preserves the live decision, no prop pins change.
 const {members,points,...settings}=defaults
 const {preset}=await call('scene.prop_brush_preset.save',{name:'Avoid current visible path',members,settings:{...settings,avoidPathOverlay:true}})
 const replay=await call('scene.prop_brush_preset.preview',{presetId:preset.id,scene:withPath,points})
 assert.deepEqual(replay,guarded)
 // Partial alpha still occupies visual space. Hidden or opacity zero does not.
 await call('layer.update',{...pathOverlay,patch:{visible:true,opacity:.5}})
 assert.equal((await preview({avoidPathOverlay:true})).placed,0)
 await call('layer.update',{...pathOverlay,patch:{visible:false}})
 assert.equal((await preview({avoidPathOverlay:true})).placed,1)
 await call('layer.update',{...pathOverlay,patch:{visible:true,opacity:0}})
 assert.equal((await preview({avoidPathOverlay:true})).placed,1)
 await call('layer.update',{...pathOverlay,patch:{visible:true,opacity:1}})
 assert.equal((await preview({avoidPathOverlay:true})).placed,0)
 // Live user edit far away from saved path recipe is observed by guard.
 const added=[200,152]
 assert.ok(around(added).every(q=>!contains(p,q)))
 assert.equal((await preview({points:[added],avoidPathOverlay:true})).placed,1)
 await call('draw.stroke',{...pathOverlay,kind:'rectangle',filled:true,color:'#b77552',points:[[198,150],[202,154]]})
 assert.equal((await preview({points:[added],avoidPathOverlay:true})).placed,0)
 // Portable preset+source edit survives repo reopen. Engine exported scene
 // carries original gameplay props/blockers only; never adds path collisions.
 const saved=await call('scene.stage.save',{scene:allowed.scene})
 const engine=unpack(await call('scene.stage.export',{assetId:saved.assetId,target:'godot'}))
 const manifest=JSON.parse(Buffer.from(engine['scene.json']))
 assert.deepEqual(manifest.blocked,[])
 assert.equal(manifest.props.length,1)
 assert.equal(manifest.props[0].collision,undefined)
 assert.equal(manifest.props[0].collisionFootprints,undefined)
 assert.ok(manifest.pathOverlay)
 const file=await call('project.export_file')
 const projectId=(await app.call('project.import_file',{data:file.data})).result.id
 const fresh=(await app.call('scene.prop_brush_preset.preview',{projectId,presetId:preset.id,scene:withPath,points:[added]})).result
 assert.equal(fresh.placed,0)
 assert.ok(fresh.rejected)
})
