import test from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { spawnSync } from 'node:child_process'
import { unzipSync } from 'fflate'
import { studio } from '../sdk.js'
import { decode,get } from '../core/raster.js'
import { testServer } from '../scripts/test-server.js'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const small = {version:1,elevation:{version:1,heights:Array(4).fill('0000'),rise:12,seed:31,ramps:[],rock:'granite',relief:'organic'}}
const large = {
  version:1,
  elevation:{...small.elevation,seed:91,rise:18,heights:Array.from({length:24},(_,y)=>Array.from({length:24},(_,x)=> x>=3&&x<=8&&y>=3&&y<=7?'1':'0').join('')),ramps:[[5,7]]},
  water:{rivers:[[[0,620,48],[230,620,44],[490,620,50],[767,620,42]]],lakes:[[[530,370],[630,350],[690,410],[630,468],[530,440]]],bridges:[{from:[390,565],to:[390,681],width:24}]},
  paths:[[{x:36,y:450,width:18},{x:240,y:480,width:26},{x:390,y:535,width:20}]],
}
function validatePreview(res, recipe) {
  const bytes=Buffer.from(res.data,'base64'), image=decode(bytes)
  const {metadata:m}=res
  const w=recipe.elevation.heights[0].length*32,h=recipe.elevation.heights.length*32
  assert.equal(m.worldWidth,w);assert.equal(m.worldHeight,h)
  assert.equal(m.originY,recipe.elevation.rise*3)
  assert.equal(image.w,w);assert.equal(image.h,h+m.originY)
  assert.equal(m.width,image.w);assert.equal(m.height,image.h)
  assert.equal(res.fingerprint,sha(bytes))
  for(let i=3;i<image.data.length;i+=4)assert.ok(image.data[i]===0||image.data[i]===255,'pixel alpha must remain crisp')
  for(const a of m.anchors) {
    assert.ok(a.x>=0&&a.y>=0&&a.x<w/32&&a.y<h/32)
    assert.equal(a.level,+recipe.elevation.heights[a.y][a.x])
    assert.ok(a.pixel[0]>=0&&a.pixel[1]>=0&&a.pixel[0]<image.w&&a.pixel[1]<image.h)
    assert.equal(get(image,...a.pixel)[3],255,'anchor projects to visible terrain')
  }
  for(const [[x,y],[u,v]] of m.links) {
    assert.equal(Math.abs(x-u)+Math.abs(y-v),1,'only cardinal edges')
    const a=+recipe.elevation.heights[y][x],b=+recipe.elevation.heights[v][u]
    assert.ok(a===b||((x===u&&v===y+1&&a===b+1)&&recipe.elevation.ramps.some(([rx,ry])=>rx===x&&ry===y)),'height changes require authored ramp')
  }
  return bytes
}
function validateZip(res, preview, recipe) {
 const files=unzipSync(Buffer.from(res.data,'base64'))
 for(const f of ['world.png','routing-mask.png','world.json'])assert.ok(files[f],f)
 assert.equal(Buffer.from(files['world.png']).toString('base64'),preview.data)
 const mask=decode(Buffer.from(files['routing-mask.png']))
 assert.equal(mask.w,recipe.elevation.heights[0].length*32)
 assert.equal(mask.h,recipe.elevation.heights.length*32)
 for(let i=0;i<mask.data.length;i+=4){
   const k=mask.data[i];assert.ok(k===0||k===255);assert.equal(mask.data[i+1],k);assert.equal(mask.data[i+2],k);assert.equal(mask.data[i+3],255)
 }
 return {files,mask}
}

test('world acceptance: default and independent 4x4/24x24 recipes, bounds, seed, export and real overlap rejection',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const call=async(tool,args={})=>(await app.call(tool,args)).result
 const before=await app.call('workspace.inspect')
 const example=(await call('terrain.world.example')).recipe
 for(const [name,recipe] of [['example',example],['small',small],['large',large]]){
   const a=await call('terrain.world.preview',{recipe})
   const b=await call('terrain.world.preview',{recipe:a.recipe})
   const pixels=validatePreview(a,recipe)
   assert.equal(a.data,b.data);assert.equal(a.fingerprint,b.fingerprint)
   const {mask}=validateZip(await call('terrain.world.export',{recipe}),a,recipe)
   for(const [[x,y],[u,v]] of a.metadata.links)for(let i=0;i<=32;i++)assert.equal(get(mask,x*32+16+(u-x)*i,y*32+16+(v-y)*i)[0],0,'graph edge must remain clear for its full segment')
   if(name==='large'){
      assert.equal(get(mask,260,620)[0],255,'river is blocked away from the bridge')
      assert.equal(get(mask,390,620)[0],0,'bridge deck center spans river')
      assert.equal(get(mask,400,545)[0],0,'dry landing approach')
   }
   if(process.env.SPRITEFORGE_WORLD_PROOF_DIR)await writeFile(join(process.env.SPRITEFORGE_WORLD_PROOF_DIR,name+'.png'),pixels)
   const shifted={...recipe,elevation:{...recipe.elevation,seed:recipe.elevation.seed+1}}
   assert.notEqual(sha(pixels),sha(Buffer.from((await call('terrain.world.preview',{recipe:shifted})).data,'base64')))
 }
 const illegal={...large,water:{rivers:[[[10,130,32],[300,130,32]]],lakes:[]}}
 await assert.rejects(call('terrain.world.preview',{recipe:illegal}))
 const malformed={...small,elevation:{...small.elevation,heights:['0000','000','0000','0000']}}
 await assert.rejects(call('terrain.world.preview',{recipe:malformed}))
 const after=await app.call('workspace.inspect');assert.equal(after.version,before.version);assert.deepEqual(after.result,before.result)
})

test('world acceptance: SDK, CLI, REST and compact MCP preview/export byte parity',async t=>{
 const dir=await mkdtemp(join(tmpdir(),'spriteforge-world-qa-')),db=join(dir,'qa.sqlite')
 const env={...process.env,SPRITEFORGE_DB:db}
 const app=studio({database:db}),client=new Client({name:'world-acceptance',version:'1.0.0'})
 let server;t.after(async()=>{await client.close();await server?.stop();await app.close();await rm(dir,{recursive:true,force:true,maxRetries:5})})
 const projectId=(await app.call('project.create',{name:'World Acceptance'})).result.id
 const recipe=(await app.call('terrain.world.example',{projectId})).result.recipe
 const args={recipe,projectId}
 const version=(await app.call('workspace.inspect',{projectId})).version
 server=await testServer(db)
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact'],env}))
 for(const tool of ['terrain.world.preview','terrain.world.export']){
    const sdk=(await app.call(tool,args)).result
    const cli=spawnSync(process.execPath,['cli.js',tool,'-'],{env,input:JSON.stringify(args),encoding:'utf8',timeout:30000,maxBuffer:16*1024*1024})
    assert.equal(cli.status,0,cli.stderr+cli.stdout)
    // spawnSync and heavy rendering pause the event loop between transports.
    // Use a fresh HTTP socket per request, consume its complete body before
    // the next expensive subprocess, and report the exact failed route.
    const rest=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json','connection':'close'},body:JSON.stringify({tool,args}),signal:AbortSignal.timeout(60000)})
    const restBody=await rest.text()
    assert.ok(rest.ok,tool+' REST '+rest.status+' '+restBody)
    const restResult=JSON.parse(restBody).result
    const mcp=await client.callTool({name:'system.invoke',arguments:{projectId,tool,args:{recipe}}})
    assert.ok(!mcp.isError&&mcp.structuredContent?.ok,JSON.stringify(mcp.structuredContent?.error))
    const fromMcp={...mcp.structuredContent.result}
    if(tool.endsWith('preview'))fromMcp.data=fromMcp.data??mcp.content.find(v=>v.type==='image')?.data
    for(const received of [JSON.parse(cli.stdout).result,restResult,fromMcp]){
       if(tool.endsWith('preview')){
          assert.equal(received.data,sdk.data);assert.equal(received.fingerprint,sdk.fingerprint);assert.deepEqual(received.metadata,sdk.metadata)
       }else assert.deepEqual(unzipSync(Buffer.from(received.data,'base64')),unzipSync(Buffer.from(sdk.data,'base64')))
    }
 }
 assert.equal((await app.call('workspace.inspect',{projectId})).version,version)
})

test('world acceptance: reviewed save/open, atomic rejected stroke and one undo',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const example=(await app.call('terrain.world.example')).result.recipe
 const preview=await app.call('terrain.world.preview',{recipe:example})
 const before=await app.call('workspace.inspect')
 // River at x=430, y=195: elevating that water cell must fail atomically.
 await assert.rejects(app.call('terrain.world.stroke',{recipe:example,stroke:{kind:'height',height:1,points:[[13,6]]}}))
 assert.equal((await app.call('workspace.inspect')).version,before.version)
 const edit=await app.call('terrain.world.stroke',{recipe:example,stroke:{kind:'height',height:1,points:[[0,0]]}})
 assert.equal(edit.result.changedCells,1)
 assert.notEqual(edit.result.data,preview.result.data)
 assert.equal((await app.call('workspace.inspect')).version,before.version)
 const args={recipe:edit.result.recipe,fingerprint:edit.result.fingerprint,name:'Reviewed world',expectedVersion:before.version}
 await assert.rejects(app.call('terrain.world.save',{...args,fingerprint:'0'.repeat(64)}))
 const save=await app.call('terrain.world.save',args)
 assert.equal(save.version,before.version+1)
 const opened=await app.call('terrain.world.open',{assetId:save.result.assetId})
 assert.equal(opened.result.data,edit.result.data)
 assert.deepEqual(opened.result.recipe,edit.result.recipe)
 await app.call('history.undo')
 await assert.rejects(app.call('terrain.world.open',{assetId:save.result.assetId}))
})
