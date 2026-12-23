import test from 'node:test'
import assert from 'node:assert/strict'
import {studio} from '../sdk.js'
import {unzipSync} from 'fflate'
import {bitmap,blit,decode,png,set,get} from '../core/raster.js'
import {digest} from '../core/store.js'
import {brickPair} from '../scripts/fixtures/base-tiles/brick.js'

const bytes=s=>Buffer.from(s,'base64')
const unpack=s=>unzipSync(bytes(s.data))
const read=(files,name)=>JSON.parse(Buffer.from(files[name]))
const pngfile=(files,name)=>Buffer.from(files[name])
const recipe={width:192,height:128,seed:97,paths:[[{x:0,y:70,width:20},{x:65,y:70,width:26},{x:130,y:55,width:22},{x:191,y:48,width:17}]]}
async function setup(app){
  const call=async(tool,args)=>(await app.call(tool,args)).result
  const {baseTiles}=brickPair()
  const map=await call('tileset.save',{baseTiles,grid:['000000','001100','000110','000000']})
  const path=await call('terrain.path.save',{recipe,baseTiles})
  const raster=bitmap(12,24)
  for(let y=0;y<24;y++)for(let x=0;x<12;x++)set(raster,x,y,[28,160,220,255])
  const prop=await call('image.import',{name:'Marker',png:png(raster).toString('base64')})
  const scene={mapId:map.assetId,spawn:[0,0],blocked:[[5,2]],props:[{assetId:prop.assetId,x:65,y:80,anchor:[6,24],collision:{width:8,height:8}}]}
  const pathOverlay={assetId:path.assetId,layerId:path.asset.layers[1].id}
  return {call,map,path,pathOverlay,scene,raster}
}
test('native scene compositing and both engine exports preserve untouched ground, props, map cells and collision with a transparent live overlay',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const {call,map,path,pathOverlay,scene,raster}=await setup(app)
 const legacy=unpack(await call('scene.stage.export',{scene}))
 const legacyPhaser=unpack(await call('scene.stage.export',{scene,target:'phaser'}))
 const original=(await call('terrain.path.export',{assetId:path.assetId}))
 const originalPath=pngfile(unpack(original),'path.png')
 const linked={...scene,pathOverlay}
 const version=(await app.call('workspace.inspect')).version
 const preview=await call('scene.stage.preview',{scene:linked})
 assert.equal((await app.call('workspace.inspect')).version,version)
 const expected=blit(blit(bitmap(192,128),decode(pngfile(legacy,'terrain.png'))),decode(originalPath))
 blit(expected,raster,59,56)
 assert.deepEqual(decode(bytes(preview.data)),expected)
 assert.deepEqual(get(expected,65,68),[28,160,220,255])
 const saved=await app.call('scene.stage.save',{scene:linked,expectedVersion:version})
 assert.equal(saved.version,version+1)
 const assetId=saved.result.assetId
 assert.deepEqual((await call('asset.inspect',{assetId})).asset.references,[scene.mapId,scene.props[0].assetId,path.assetId])
 assert.deepEqual(await call('scene.stage.preview',{assetId}),preview)
 const godot=unpack(await call('scene.stage.export',{assetId}))
 const phaser=unpack(await call('scene.stage.export',{assetId,target:'phaser'}))
 const meta=read(godot,'scene.json'),old=read(legacy,'scene.json')
 assert.deepEqual(meta.pathOverlay,{image:'path-overlay.png',width:192,height:128,sha256:digest(originalPath)})
 delete meta.pathOverlay;assert.deepEqual(meta,old)
 for(const name of ['terrain.png','atlas.png','map.json','tileset.json','terrain-editable.tscn','terrain-editable.tres','prop-0.png'])
   assert.deepEqual(godot[name],legacy[name])
 for(const name of ['atlas.png','map.json','tileset.json','prop-0.png'])
   assert.deepEqual(phaser['assets/'+name],legacyPhaser['assets/'+name])
 assert.deepEqual(pngfile(godot,'path-overlay.png'),originalPath)
 assert.deepEqual(pngfile(phaser,'assets/path-overlay.png'),originalPath)
 assert.deepEqual(pngfile(godot,'preview.png'),bytes(preview.data))
 assert.deepEqual(read(phaser,'assets/scene.json'),read(godot,'scene.json'))
 assert.match(Buffer.from(godot['scene-main.gd']).toString(),/ContinuousPathOverlay/)
 assert.match(Buffer.from(phaser['game.js']).toString(),/setDepth\(-9999\)/)
 assert.equal(legacy['path-overlay.png'],undefined)
 assert.equal(legacyPhaser['assets/path-overlay.png'],undefined)
 await call('history.undo',{})
 await assert.rejects(app.call('asset.inspect',{assetId}))
 await call('history.redo',{})
 assert.deepEqual(await call('scene.stage.preview',{assetId}),preview)
 // A source edit is live in previews/export, and recipe replay remains pinned.
 await call('draw.stroke',{...pathOverlay,points:[[0,0],[1,0]],color:'#b77552'})
 const changed=await call('scene.stage.preview',{assetId})
 assert.notEqual(changed.data,preview.data)
 assert.deepEqual(await call('terrain.path.export',{assetId:path.assetId}),original)
 await call('layer.update',{...pathOverlay,patch:{visible:false}})
 assert.deepEqual((await call('scene.stage.preview',{assetId})).data,bytes(await call('scene.stage.preview',{scene}).then(r=>r.data)).toString('base64'))
 await call('layer.update',{...pathOverlay,patch:{visible:true,opacity:0.5}})
 const faded=await call('scene.stage.preview',{assetId});assert.notEqual(faded.data,changed.data)
 assert.ok(decode(pngfile(unpack(await call('scene.stage.export',{assetId})),'path-overlay.png')).data.some((v,i)=>i%4===3&&v===128))
 const file=await call('project.export_file',{})
 const projectId=(await app.call('project.import_file',{data:file.data})).result.id
 assert.deepEqual((await app.call('scene.stage.preview',{projectId,assetId})).result,faded)
 await assert.rejects(app.call('layer.delete',pathOverlay),/still linked/)
 await assert.rejects(app.call('asset.delete',{assetId:path.assetId}),/referenced/)
 const archive=JSON.parse(bytes(file.data));archive.project.assets[assetId].sceneStage.pathOverlay.layerId='missing'
 await assert.rejects(app.call('project.import_file',{data:Buffer.from(JSON.stringify(archive)).toString('base64')}),/existing normal raster/)
 await call('scene.stage.save',{scene,replaceAssetId:assetId})
 assert.deepEqual((await call('scene.stage.preview',{assetId})).scene,scene)
 assert.deepEqual((await call('scene.stage.export',{assetId})).data,(await call('scene.stage.export',{scene})).data)
 await call('layer.delete',pathOverlay)
})
test('bad linked overlay identity, size, opaque ground and schema reject atomic scene save',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const {call,path,pathOverlay,scene}=await setup(app)
 const {baseTiles}=brickPair()
 const small=await call('terrain.path.save',{recipe:{width:32,height:32,paths:[[{x:0,y:10,width:6},{x:31,y:10,width:6}]]},baseTiles})
 const before=await app.call('workspace.inspect')
 for(const [entry,message] of [[{assetId:scene.mapId,layerId:pathOverlay.layerId},/saved continuous/],
  [{...pathOverlay,layerId:path.asset.layers[0].id},/transparent background/],
  [{...pathOverlay,layerId:'missing'},/existing normal/],
  [{assetId:small.assetId,layerId:small.asset.layers[1].id},/dimensions/],
  [{...pathOverlay,x:1},/Unrecognized key|validation/i]]){
    await assert.rejects(app.call('scene.stage.save',{scene:{...scene,pathOverlay:entry}}),message)
 }
 const after=await app.call('workspace.inspect');assert.equal(after.version,before.version);assert.deepEqual(after.result,before.result)
})
