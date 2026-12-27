import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {studio} from '../sdk.js'
import {bitmap,set,png,decode,region} from '../core/raster.js'
import {unzipSync} from 'fflate'

const grid=['00000000','01111100','01111100','01111100','00000000','00000000']
const dir=new URL('../sample/asset-production-pro/pilot10-quiet-materials/',import.meta.url)
const b64=name=>readFileSync(new URL(name+'.png',dir)).toString('base64')
const baseTiles={foregroundPng:b64('quiet-track-a'),backgroundPng:b64('quiet-meadow-a'),foregroundVariantPngs:[b64('quiet-track-b')],backgroundVariantPngs:[b64('quiet-meadow-b')],variants:true}
const bytes=b=>Buffer.from(b,'base64')
const image=async(call,id)=>(await call('export.asset',{assetId:id,format:'png'})).data
const live=async(call,id)=>(await call('scene.stage.preview',{assetId:id})).data
const inspect=async(call,id)=>(await call('asset.inspect',{assetId:id})).asset
const setup=async call=>{
 const saved=await call('tileset.save',{baseTiles,grid})
 const mapId=saved.assetId,scene={mapId,spawn:[0,0],props:[],blocked:[]}
 const id=(await call('scene.stage.save',{scene})).assetId
 const tileId=saved.tileset.tiles.find(t=>t.mask===255&&t.id!==saved.map.cells[19]).id
 return {mapId,atlasId:saved.atlasId,id,scene,variant:{assetId:mapId,x:3,y:2,tileId},before:await call('tileset.preview',{assetId:mapId})}
}
const pngFrom=async(call,id)=>decode(bytes(await image(call,id)))
function exactOneCell(before,after){
 let changed=0
 for(let y=0;y<grid.length;y++)for(let x=0;x<grid[0].length;x++){
  const equal=region(before,x*32,y*32,32,32).data.equals(region(after,x*32,y*32,32,32).data)
  if(x===3&&y===2)assert.ok(!equal,'selected cell should change')
  else assert.ok(equal,'unrelated cell changed at '+x+','+y)
  if(!equal)changed++
 }
 assert.equal(changed,1)
}
test('manual variant refreshes every dependent scene exactly; saved and live exports, undo, redo and unrelated content remain consistent',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const full=(...args)=>app.call(...args),call=async(...args)=>(await full(...args)).result
 const f=await setup(call),{id,mapId,atlasId,variant,before}=f
 const r=bitmap(4,4);for(let y=0;y<4;y++)for(let x=0;x<4;x++)set(r,x,y,[64,90,50,255])
 const propId=(await call('image.import',{png:png(r).toString('base64'),name:'Native prop'})).assetId
 const second={...f.scene,spawn:[1,0],props:[{assetId:propId,x:32,y:24,anchor:[2,4],collision:{width:4,height:4}}],blocked:[[7,5]]}
 const id2=(await call('scene.stage.save',{scene:second})).assetId
 const unrelated=await setup(call)
 const capture=async i=>({image:await image(call,i),live:await live(call,i),meta:await inspect(call,i)})
 const base=await Promise.all([id,id2].map(capture)),outside=await capture(unrelated.id)
 const originals=await Promise.all([atlasId,propId,mapId].map(i=>image(call,i)))
 assert.ok(base.every(b=>b.image===b.live))
 const version=(await full('workspace.inspect')).version
 await full('tilemap.set_variant',{...variant,expectedVersion:version})
 assert.equal((await full('workspace.inspect')).version,version+1)
 const after=await Promise.all([id,id2].map(capture))
 for(let i=0;i<2;i++){
  assert.notEqual(after[i].live,base[i].live)
  assert.equal(after[i].image,after[i].live)
  exactOneCell(decode(bytes(base[i].image)), decode(bytes(after[i].image)))
  assert.deepEqual(after[i].meta.sceneStage,base[i].meta.sceneStage)
  assert.deepEqual(after[i].meta.references,base[i].meta.references)
  assert.equal(after[i].meta.version,base[i].meta.version+1)
 }
 assert.deepEqual(await capture(unrelated.id),outside)
 assert.equal(await image(call,atlasId),originals[0]);assert.equal(await image(call,propId),originals[1])
 const terrain=await call('tileset.preview',{assetId:mapId})
 assert.deepEqual(terrain.map.grid,grid);assert.deepEqual(terrain.map.variantOverrides,[{x:3,y:2,tileId:variant.tileId}]);assert.equal(terrain.validation.seams,0)
 assert.equal(terrain.atlasData,before.atlasData)
 exactOneCell(decode(bytes(originals[2])),await pngFrom(call,mapId))
 for(const target of ['godot','phaser']){
  const files=unzipSync(bytes((await call('scene.stage.export',{assetId:id2,target})).data)),prefix=target==='phaser'?'assets/':''
  const m=JSON.parse(Buffer.from(files[prefix+'map.json']))
  assert.deepEqual(m.variantOverrides,terrain.map.variantOverrides);assert.deepEqual(m.cells,terrain.map.cells)
  if(target==='godot')assert.deepEqual(Buffer.from(files['preview.png']),bytes(after[1].image))
 }
 await assert.rejects(full('tilemap.set_variant',{...variant,expectedVersion:version}),/version|changed|conflict/i)
 await call('history.undo');assert.deepEqual(await Promise.all([id,id2].map(i=>image(call,i))),base.map(e=>e.image));assert.deepEqual(await call('tileset.preview',{assetId:mapId}),before)
 await call('history.redo');assert.deepEqual(await Promise.all([id,id2].map(i=>image(call,i))),after.map(e=>e.image))
 assert.deepEqual(await Promise.all([id,id2].map(i=>live(call,i))),after.map(e=>e.live))
 await call('tilemap.set_variant',{...variant,tileId:null})
 assert.deepEqual(await Promise.all([id,id2].map(i=>image(call,i))),base.map(e=>e.image))
 assert.deepEqual(await call('tileset.preview',{assetId:mapId}),before)
})
test('approved and edited/relocked dependencies reject variant atomically; raster no-op does not overwrite them',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const full=(...args)=>app.call(...args),call=async(...args)=>(await full(...args)).result
 const {id,mapId,scene,variant}=await setup(call),id2=(await call('scene.stage.save',{scene})).assetId
 const snapshot=async()=>({version:(await full('workspace.inspect')).version,map:await call('tileset.preview',{assetId:mapId}),cached:await Promise.all([id,id2].map(i=>image(call,i)))})
 await call('asset.approve',{assetId:id2,approved:true,confirm:true})
 const approved=await snapshot(),dependentVersion=(await inspect(call,id2)).version
 await assert.rejects(full('tilemap.set_variant',variant),/approved/i);assert.deepEqual(await snapshot(),approved)
 await call('tilemap.set_variant',{...variant,tileId:null})
 assert.equal(await image(call,id2),approved.cached[1]);assert.equal((await inspect(call,id2)).version,dependentVersion)
 await call('asset.approve',{assetId:id2,approved:false,confirm:true})
 const layerId=(await inspect(call,id2)).layers[0].id
 await call('layer.update',{assetId:id2,layerId,patch:{locked:false}})
 const unlocked=await snapshot();await assert.rejects(full('tilemap.set_variant',variant),/custom edits/i);assert.deepEqual(await snapshot(),unlocked)
 await call('draw.stroke',{assetId:id2,layerId,points:[[0,0]],color:'#ff00ff'})
 await call('layer.update',{assetId:id2,layerId,patch:{locked:true}})
 const relocked=await snapshot();await assert.rejects(full('tilemap.set_variant',variant),/stale or customized/);assert.deepEqual(await snapshot(),relocked)
})
test('real CLI variant on persistent project refreshes SDK cache with one revision and portable round trip',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-linked-variant-')),database=join(dir,'db.sqlite'),app=studio({database})
 t.after(async()=>{await app.close();rmSync(dir,{recursive:true,force:true,maxRetries:5})})
 const full=(...args)=>app.call(...args),call=async(...args)=>(await full(...args)).result
 const {id,variant}=await setup(call),before=await image(call,id),version=(await full('workspace.inspect')).version
 const cli=spawnSync(process.execPath,['cli.js','tilemap.set_variant',JSON.stringify({...variant,expectedVersion:version})],{env:{...process.env,SPRITEFORGE_DB:database},encoding:'utf8',timeout:20000,maxBuffer:4_000_000})
 assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.equal(JSON.parse(cli.stdout).version,version+1)
 const after=await image(call,id);assert.notEqual(after,before);assert.equal(await live(call,id),after)
 const {id:projectId}=await call('project.import_file',{data:(await call('project.export_file',{assetIds:[id]})).data})
 assert.equal((await full('render.preview',{assetId:id,projectId})).result.data,after)
 assert.equal((await full('scene.stage.preview',{assetId:id,projectId})).result.data,after)
})
