import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {unzipSync} from 'fflate'
import {studio} from '../sdk.js'
import {decode,region} from '../core/raster.js'

const dir=new URL('../sample/asset-production-pro/pilot10-quiet-materials/',import.meta.url)
const b64=async name=>(await readFile(new URL(name+'.png',dir))).toString('base64')
const grid=['00000000','01111100','01111100','01111100','00000000','00000000']
const bytes=b=>Buffer.from(b,'base64')
const asJson=b=>JSON.parse(Buffer.from(b))
test('native manual same-role variants preview, exact IDs and pixels, export/import, paint clearing and Undo',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const go=async(tool,args={})=>(await app.call(tool,args)).result
 const baseTiles={foregroundPng:await b64('quiet-track-a'),backgroundPng:await b64('quiet-meadow-a'),foregroundVariantPngs:[await b64('quiet-track-b'),await b64('quiet-track-c')],backgroundVariantPngs:[await b64('quiet-meadow-b'),await b64('quiet-meadow-c')],variants:true}
 const initial=await go('tileset.preview',{baseTiles,grid})
 const role=(x,y,p=initial)=>p.tileset.tiles.find(t=>t.id===p.map.cells[y*grid[0].length+x])
 const at=(x,y)=>y*grid[0].length+x
 const choices=(x,y)=>initial.tileset.tiles.filter(t=>t.mask===role(x,y).mask&&t.material===role(x,y).material&&t.id!==role(x,y).id)
 const primary={x:3,y:2,tileId:choices(3,2)[0].id}
 const distant={x:7,y:5,tileId:choices(7,5)[0].id}
 const variantOverrides=[primary,distant]
 const before=await app.call('workspace.inspect')
 const p=await go('tileset.preview',{baseTiles,grid,variantOverrides:[distant,primary]})
 assert.deepEqual(p.map.variantOverrides,variantOverrides)
 assert.equal((await app.call('workspace.inspect')).version,before.version)
 assert.equal(p.atlasData,initial.atlasData);assert.equal(p.validation.seams,0)
 const changed=p.map.cells.map((id,i)=>id===initial.map.cells[i]?0:i).filter(Boolean)
 assert.deepEqual(changed,[at(primary.x,primary.y),at(distant.x,distant.y)])
 const atlas=decode(bytes(p.atlasData)),im=decode(bytes(p.data)),orig=decode(bytes(initial.data))
 for(let y=0;y<grid.length;y++)for(let x=0;x<grid[0].length;x++){
  const selected=p.map.cells[at(x,y)], tile=p.tileset.tiles.find(t=>t.id===selected)
  assert.deepEqual(region(im,x*32,y*32,32,32).data,region(atlas,tile.col*32,tile.row*32,32,32).data)
  if(selected===initial.map.cells[at(x,y)])assert.deepEqual(region(im,x*32,y*32,32,32).data,region(orig,x*32,y*32,32,32).data)
 }
 for(const bad of [[primary,primary],[{...primary,tileId:48}],[{...primary,x:31}],[{...primary,tileId:47}]]){
  await assert.rejects(app.call('tileset.save',{baseTiles,grid,variantOverrides:bad}))
  assert.equal((await app.call('workspace.inspect')).version,before.version)
 }
 const {assetId}=await go('tileset.save',{baseTiles,grid,variantOverrides})
 const reopen=()=>go('tileset.preview',{assetId})
 assert.deepEqual(await reopen(),p)
 const zip=await go('tileset.export',{assetId});const files=unzipSync(bytes(zip.data))
 assert.deepEqual(asJson(files['map.json']).cells,p.map.cells)
 assert.deepEqual(asJson(files['map.json']).variantOverrides,variantOverrides)
 assert.equal(Buffer.from(files['preview.png']).toString('base64'),p.data)
 const tiled=asJson(files['tiled.tmj']);assert.deepEqual(tiled.layers[0].data,p.map.cells.map(id=>id+1))
 const scene={mapId:assetId,spawn:[0,0],props:[],blocked:[]}
 for(const target of ['godot','phaser']){
  const packageFiles=unzipSync(bytes((await go('scene.stage.export',{scene,target})).data))
  const prefix=target==='phaser'?'assets/':''
  assert.deepEqual(asJson(packageFiles[prefix+'map.json']).cells,p.map.cells)
  assert.deepEqual(asJson(packageFiles[prefix+'map.json']).variantOverrides,variantOverrides)
  assert.equal(Buffer.from(packageFiles[prefix+'atlas.png']).toString('base64'),p.atlasData)
  if(target==='godot')assert.equal(Buffer.from(packageFiles['terrain.png']).toString('base64'),p.data)
 }
 const restored=(await go('tileset.import',{data:zip.data})).assetId
 assert.deepEqual(await go('tileset.preview',{assetId:restored}),p)
 const portable=await go('project.export_file');const projectId=(await go('project.import_file',{data:portable.data})).id
 assert.deepEqual((await app.call('tileset.preview',{assetId,projectId})).result,p)
 const version=(await app.call('workspace.inspect')).version
 await go('tilemap.set_variant',{assetId,x:primary.x,y:primary.y,tileId:null})
 assert.equal((await app.call('workspace.inspect')).version,version+1)
 assert.deepEqual((await reopen()).map.variantOverrides,[distant])
 await go('history.undo');assert.deepEqual(await reopen(),p)
 await go('tilemap.paint',{assetId,points:[[3,1]],terrain:0})
 const repaint=await reopen();assert.deepEqual(repaint.map.variantOverrides,[distant])
 assert.equal(repaint.map.cells[at(distant.x,distant.y)],distant.tileId)
 await go('history.undo');assert.deepEqual(await reopen(),p)
 const stale=await go('tileset.preview',{assetId,grid:grid.map((row,i)=>i===1?'01101100':row)})
 assert.deepEqual(stale.map.variantOverrides,[distant])
 await go('tilemap.set_variant',{assetId,x:primary.x,y:primary.y,tileId:null})
 await go('tilemap.set_variant',{assetId,x:distant.x,y:distant.y,tileId:null})
 assert.deepEqual(await reopen(),initial)
})

test('manual variant IDs and pixels agree across SDK, CLI, REST and compact lean MCP', async t=>{
 const {mkdtemp,rm}=await import('node:fs/promises'),{join}=await import('node:path'),{tmpdir}=await import('node:os')
 const {spawnSync}=await import('node:child_process')
 const {Client}=await import('@modelcontextprotocol/sdk/client/index.js')
 const {StdioClientTransport}=await import('@modelcontextprotocol/sdk/client/stdio.js')
 const {testServer}=await import('../scripts/test-server.js')
 const temp=await mkdtemp(join(tmpdir(),'variant-parity-')),database=join(temp,'app.sqlite')
 const app=studio({database});let server,mcp
 t.after(async()=>{await mcp?.close();await server?.stop();await app.close();await rm(temp,{recursive:true,force:true,maxRetries:5})})
 const baseTiles={foregroundPng:await b64('quiet-track-a'),backgroundPng:await b64('quiet-meadow-a'),foregroundVariantPngs:[await b64('quiet-track-b')],backgroundVariantPngs:[await b64('quiet-meadow-b')],variants:true}
 const saved=await app.call('tileset.save',{baseTiles,grid})
 const assetId=saved.result.assetId,projectId=saved.projectId
 const tileId=saved.result.tileset.tiles.find(v=>v.mask===255&&v.id!==saved.result.map.cells[19]).id
 const params={assetId,variantOverrides:[{x:3,y:2,tileId}]}
 const expected=(await app.call('tileset.preview',{projectId,...params})).result
 server=await testServer(database)
 mcp=new Client({name:'tile-variant-parity',version:'1'})
 const env={...process.env,SPRITEFORGE_DB:database}
 await mcp.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
 const cli=spawnSync(process.execPath,['cli.js','tileset.preview','-'],{input:JSON.stringify({projectId,...params}),env,encoding:'utf8',timeout:20000,maxBuffer:4*1024*1024})
 assert.equal(cli.status,0,cli.stderr+cli.stdout)
 const response=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool:'tileset.preview',args:{projectId,...params}})})
 assert.ok(response.ok)
 const viaMcp=await mcp.callTool({name:'system.invoke',arguments:{tool:'tileset.preview',projectId,args:params}})
 assert.ok(!viaMcp.isError&&viaMcp.structuredContent?.ok,JSON.stringify(viaMcp.structuredContent?.error))
 const fromMcp=viaMcp.structuredContent.result
 assert.equal(fromMcp.atlasData,undefined)
 const mcpImage=fromMcp.data??viaMcp.content.find(v=>v.type==='image')?.data
 for(const actual of [JSON.parse(cli.stdout).result,(await response.json()).result,{...fromMcp,data:mcpImage}]){
  assert.deepEqual(actual.map,expected.map);assert.equal(actual.data,expected.data)
 }
})
