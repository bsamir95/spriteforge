import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {studio} from '../sdk.js'
import {captureTerrainMotif,terrainMotifPoints} from '../public/draw-geometry.js'
import {layout,maskAt} from '../core/terrain.js'
import {decode,region} from '../core/raster.js'
import {unzipSync} from 'fflate'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {testServer} from '../scripts/test-server.js'
const fixture=JSON.parse(readFileSync(new URL('./fixtures/terrain-motif-road.json',import.meta.url)))
const b64=name=>readFileSync(new URL('../sample/asset-production-pro/pilot10-quiet-materials/'+name+'.png',import.meta.url)).toString('base64')
const baseTiles={foregroundPng:b64('quiet-track-a'),backgroundPng:b64('quiet-meadow-a'),foregroundVariantPngs:[b64('quiet-track-b'),b64('quiet-track-c')],backgroundVariantPngs:[b64('quiet-meadow-b'),b64('quiet-meadow-c')],variants:true}
const rows=Array.from({length:fixture.size},()=>Array(fixture.size).fill('0'))
for(let y=0;y<fixture.sourceRows.length;y++)for(let x=0;x<fixture.sourceRows[y].length;x++)rows[y+1][x+1]=fixture.sourceRows[y][x]
for(const [x,y] of fixture.linkCells)rows[y][x]='1'
const grid=rows.map(row=>row.join(''))
const motif=captureTerrainMotif(grid,fixture.sourceOrigin,[5,6],true)
const changedGrid=(g,m,origins)=>{const copy=g.map(row=>[...row]);terrainMotifPoints(g,m,origins,(x,y,bit)=>copy[y][x]=String(bit));return copy.map(row=>row.join(''))}
const target=changedGrid(grid,motif,fixture.origins)
const call=app=>async(tool,args={})=>(await app.call(tool,args)).result
const cached=async(go,id)=>(await go('export.asset',{assetId:id,format:'png'})).data
const live=async(go,id)=>(await go('scene.stage.preview',{assetId:id})).data
const arg=(assetId,points=fixture.origins,rows=motif)=>({assetId,points,terrain:{motif:rows}})
async function setup(go){
 const saved=await go('tileset.save',{baseTiles,grid})
 const scene={mapId:saved.assetId,spawn:[0,0],props:[],blocked:[[15,15]]}
 const a=(await go('scene.stage.save',{scene})).assetId,b=(await go('scene.stage.save',{scene:{...scene,spawn:[0,1]}})).assetId
 return {assetId:saved.assetId,atlasId:saved.atlasId,sceneIds:[a,b]}
}
test('semantic motif capture, transparent skip versus erase and invalid overlap leave input untouched',()=>{
 assert.deepEqual(captureTerrainMotif(['010','111','000'],[2,1],[0,0],true),['.1.','111'])
 assert.deepEqual(captureTerrainMotif(['010','111','000'],[2,1],[0,0],false),['010','111'])
 const initial=['111','111','111']
 assert.deepEqual(changedGrid(initial,['0.','.1'],[[1,1]]),['111','101','111'])
 assert.deepEqual(changedGrid(initial,['..','.0'],[[0,0]]),['111','101','111'])
 for(const bad of [[['1','01'],[[0,0]]],[['...'],[[0,0]]],[['1.'],[[2,0]]],[['10'],[[0,0],[1,0]]],[['1'],[[0,0],[0,0]]]]){
  let mutations=0
  assert.throws(()=>terrainMotifPoints(initial,...bad,()=>mutations++))
  assert.equal(mutations,0)
 }
})
test('two reusable road forks: exact preview/one Undo, canonical roles/seams, retain same-role pins, update saved scenes',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close());const go=call(app)
 const {assetId,atlasId,sceneIds}=await setup(go)
 const original=await go('tileset.preview',{assetId})
 const afterAuto=await go('tileset.preview',{assetId,grid:target})
 // A deliberate background alternate is beside a changed pixel but stays background.
 // A deliberate background alternate at a newly painted cell must be removed.
 const affectedChanged=grid.flatMap((r,y)=>[...r].map((v,x)=>[x,y,v,target[y][x]])).filter(([, ,a,b])=>a!==b)
 const [cx,cy]=affectedChanged[0]
 const tile=original.tileset.tiles.find(t=>t.mask===null&&t.id!==original.map.cells[cy*16+cx])
 assert.ok(tile)
 const near=affectedChanged.flatMap(([x,y])=>[[x-1,y],[x+1,y],[x,y-1],[x,y+1]]).find(([x,y])=>grid[y]?.[x]==='0'&&target[y]?.[x]==='0')
 assert.ok(near)
 const nearTile=original.tileset.tiles.find(t=>t.mask===null&&t.id!==original.map.cells[near[1]*16+near[0]])
 await go('tilemap.set_variant',{assetId,x:cx,y:cy,tileId:tile.id})
 await go('tilemap.set_variant',{assetId,x:near[0],y:near[1],tileId:nearTile.id})
 const before=await go('tileset.preview',{assetId}),beforeScenes=await Promise.all(sceneIds.map(id=>cached(go,id)))
 const atlasBefore=await cached(go,atlasId),v=(await app.call('workspace.inspect')).version
 const steps=[{tool:'tilemap.paint',args:arg(assetId),as:'motif'}]
 const review=await go('workflow.preview',{steps})
 assert.ok(review.reviewToken,JSON.stringify(review.validation))
 assert.equal((await app.call('workspace.inspect')).version,v)
 assert.equal((await go('tileset.preview',{assetId})).data,before.data)
 const kept={x:near[0],y:near[1],tileId:nearTile.id}
 const expected=await go('tileset.preview',{assetId,grid:target,variantOverrides:[kept]})
 assert.equal(review.data,expected.data)
 await go('workflow.batch',{steps,reviewToken:review.reviewToken,expectedVersion:v})
 assert.equal((await app.call('workspace.inspect')).version,v+1)
 const after=await go('tileset.preview',{assetId})
 assert.deepEqual(after.map.grid,target);assert.deepEqual(after.map.variantOverrides,[kept])
 assert.equal(after.data,expected.data);assert.equal(after.validation.seams,0)
 assert.equal(after.atlasData,before.atlasData);assert.equal(await cached(go,atlasId),atlasBefore)
 const image=decode(Buffer.from(after.data,'base64')),atlas=decode(Buffer.from(after.atlasData,'base64')),blob=layout('blob47')
 for(let y=0;y<16;y++)for(let x=0;x<16;x++){
   const role=after.tileset.tiles.find(t=>t.id===after.map.cells[y*16+x])
   assert.equal(role.mask,target[y][x]==='1'?blob.masks[blob.lookup[maskAt(target,x,y,after.tileset.recipe.extend)]]:null)
   assert.deepEqual(region(image,x*32,y*32,32,32).data,region(atlas,role.col*32,role.row*32,32,32).data)
 }
 const savedScenes=await Promise.all(sceneIds.map(id=>cached(go,id)))
 for(let i=0;i<sceneIds.length;i++){
  assert.notEqual(savedScenes[i],beforeScenes[i]);assert.equal(savedScenes[i],await live(go,sceneIds[i]))
  for(const engine of ['godot','phaser']){
   const z=unzipSync(Buffer.from((await go('scene.stage.export',{assetId:sceneIds[i],target:engine})).data,'base64')),pre=engine==='phaser'?'assets/':''
   assert.deepEqual(JSON.parse(Buffer.from(z[pre+'map.json'])).cells,after.map.cells)
   assert.deepEqual(JSON.parse(Buffer.from(z[pre+'scene.json'])).blocked,[[15,15]])
   assert.deepEqual(Buffer.from(z[pre+'atlas.png']),Buffer.from(after.atlasData,'base64'))
  }
 }
 await go('history.undo');assert.equal((await go('tileset.preview',{assetId})).data,before.data)
 assert.deepEqual(await Promise.all(sceneIds.map(id=>cached(go,id))),beforeScenes)
 await go('history.redo');assert.equal((await go('tileset.preview',{assetId})).data,after.data)
 assert.deepEqual(await Promise.all(sceneIds.map(id=>cached(go,id))),savedScenes)
 const arc=await go('project.export_file',{assetIds:sceneIds}),id=(await go('project.import_file',{data:arc.data})).id
 assert.equal((await app.call('tileset.preview',{projectId:id,assetId})).result.data,after.data)
 assert.equal((await app.call('scene.stage.preview',{projectId:id,assetId:sceneIds[0]})).result.data,savedScenes[0])
})
test('invalid, stale, approved dependent and blocked spawn motif plans reject atomically',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close());const go=call(app)
 const {assetId,sceneIds}=await setup(go)
 const check=async args=>{
   const v=(await app.call('workspace.inspect')).version,before=await cached(go,assetId),scene=await cached(go,sceneIds[0])
   await assert.rejects(app.call('tilemap.paint',args))
   assert.equal((await app.call('workspace.inspect')).version,v);assert.equal(await cached(go,assetId),before);assert.equal(await cached(go,sceneIds[0]),scene)
 }
 await check(arg(assetId,[[14,14]]));await check({...arg(assetId),radius:1});await check(arg(assetId,[[9,1],[9,1]]))
 await check(arg(assetId,[[2,2],[3,2]],['10']));await check(arg(assetId,[[0,0]],['..']))
 await go('asset.approve',{assetId:sceneIds[0],approved:true,confirm:true})
 await check(arg(assetId))
 await go('asset.approve',{assetId:sceneIds[0],approved:false,confirm:true})
 await go('scene.stage.save',{scene:{mapId:assetId,spawn:[0,0],props:[],blocked:[],terrainCollision:{blockedClass:'1',passable:[]}}})
 await check(arg(assetId,[[0,0]],['1']))
 const v=(await app.call('workspace.inspect')).version,steps=[{tool:'tilemap.paint',args:arg(assetId)}]
 const review=await go('workflow.preview',{steps})
 await go('asset.update',{assetId,patch:{name:'Changed map label'}})
 await assert.rejects(app.call('workflow.batch',{steps,expectedVersion:v,reviewToken:review.reviewToken}))
})
test('actual SDK/CLI/REST/compact MCP stamps reproduce exact map on separate saved copies',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-motif-')),database=join(dir,'db.sqlite'),app=studio({database}),go=call(app)
 let server,mcp;t.after(async()=>{await mcp?.close();await server?.stop();await app.close();rmSync(dir,{recursive:true,force:true})})
 const original=await go('tileset.save',{baseTiles,grid})
 const projectId=(await go('workspace.inspect')).id,ids=[original.assetId]
 for(let i=1;i<4;i++)ids.push((await go('tileset.save',{assetId:original.assetId})).assetId)
 await go('tilemap.paint',arg(ids[0]))
 const env={...process.env,SPRITEFORGE_DB:database}
 const cli=spawnSync(process.execPath,['cli.js','tilemap.paint','-'],{env,input:JSON.stringify({projectId,...arg(ids[1])}),encoding:'utf8',timeout:30000})
 assert.equal(cli.status,0,cli.stderr+cli.stdout)
 server=await testServer(database)
 const rest=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:'tilemap.paint',args:{projectId,...arg(ids[2])}})})
 assert.ok((await rest.json()).ok)
 mcp=new Client({name:'motif-parity',version:'1'})
 await mcp.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
 const r=await mcp.callTool({name:'system.invoke',arguments:{tool:'tilemap.paint',projectId,args:arg(ids[3])}})
 assert.ok(r.structuredContent?.ok,JSON.stringify(r.structuredContent?.error))
 const expected=await go('tileset.preview',{assetId:ids[0]})
 for(const assetId of ids.slice(1)){
  const actual=await go('tileset.preview',{assetId});assert.deepEqual(actual.map.cells,expected.map.cells);assert.equal(actual.data,expected.data)
 }
})
