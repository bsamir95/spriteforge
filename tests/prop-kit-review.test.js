import test from 'node:test'
import assert from 'node:assert/strict'
import {Engine} from '../core/index.js'

test('prop kit diagnostic measures opaque visible tile scale, flags metadata/palette and never mutates',t=>{
 const engine=new Engine(':memory:');t.after(()=>engine.store.db.close())
 const call=(tool,args={})=>{const r=engine.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const projectId=call('project.create',{name:'Scale and palette check'}).result.id
 const invoke=(tool,args={})=>call(tool,{projectId,...args})
 invoke('style.update',{patch:{palette:['#58804D','#342A32'],locked:false,pixelScale:1,tileSize:32,worldScale:32,perspective:'Three-quarter'}})
 const add=(name,w,h,points,color)=>{
  const a=invoke('asset.create',{name,width:w,height:h}).result.asset
  invoke('draw.stroke',{assetId:a.id,layerId:a.layers[0].id,kind:'rectangle',filled:true,color,points})
  return a
 }
 const tree=add('Tree',64,80,[[10,4],[45,69]],'#58804d')
 const stone=add('stone',40,32,[[8,6],[31,24]],'#aa7733')
 // Translucent ground shadow must not inflate height/width.
 const shadow=invoke('layer.create',{assetId:tree.id,name:'Shadow'}).result.layerId
 invoke('draw.stroke',{assetId:tree.id,layerId:shadow,kind:'rectangle',filled:true,color:'#342A32',points:[[3,70],[51,76]]})
 invoke('layer.update',{assetId:tree.id,layerId:shadow,patch:{opacity:.35}})
 invoke('asset.update',{assetId:stone.id,patch:{worldScale:16,pixelScale:2}})
 const before=invoke('project.export_file').version
 const review=invoke('quality.review_prop_kit',{items:[{assetId:tree.id,heightTiles:[2,3]},{assetId:stone.id,widthTiles:[1,2]}]})
 assert.equal(review.version,before)
 assert.equal(review.result.validation.status,'Warning')
 assert.equal(review.result.validation.visual,'Human Review Required')
 assert.deepEqual(review.result.items[0].opaqueBounds,{x:10,y:4,width:36,height:66})
 assert.deepEqual(review.result.items[0].visibleTiles,{width:1.125,height:2.063})
 assert.equal(review.result.items[0].partialAlphaPixels,343)
 assert.equal(review.result.items[0].outsidePalettePixels,0)
 assert.ok(review.result.items[1].issues.includes('Visible width outside requested tile range'))
 assert.ok(review.result.items[1].issues.includes('worldScale differs from project'))
 assert.equal(review.result.items[1].outsidePalettePixels,24*19)
 assert.equal(invoke('project.export_file').version,before)
 const repeat=invoke('quality.review_prop_kit',{items:[{assetId:tree.id,heightTiles:[2,3]}]})
 assert.equal(repeat.result.validation.status,'Passed')
 const bad=engine.call('quality.review_prop_kit',{projectId,items:[{assetId:tree.id},{assetId:tree.id}]})
 assert.equal(bad.ok,false)
 assert.equal(invoke('project.export_file').version,before)
})

test('prop kit diagnostic agrees across SDK CLI REST compact MCP',async t=>{
 const {mkdtempSync,rmSync}=await import('node:fs')
 const {tmpdir}=await import('node:os')
 const {join}=await import('node:path')
 const {spawnSync}=await import('node:child_process')
 const {studio}=await import('../sdk.js')
 const {testServer}=await import('../scripts/test-server.js')
 const {Client}=await import('@modelcontextprotocol/sdk/client/index.js')
 const {StdioClientTransport}=await import('@modelcontextprotocol/sdk/client/stdio.js')
 const dir=mkdtempSync(join(tmpdir(),'sf-prop-kit-review-')),database=join(dir,'pixels.sqlite')
 t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5}))
 const sdk=studio({database})
 const projectId=(await sdk.call('project.create',{name:'Scale review transports'})).result.id
 const call=(tool,args={})=>sdk.call(tool,{projectId,...args})
 await call('style.update',{patch:{palette:['#58804D'],locked:true,pixelScale:1,tileSize:32,worldScale:32,perspective:'Three-quarter'}})
 const a=(await call('asset.create',{name:'Small plant',width:32,height:32})).result.asset
 await call('draw.stroke',{assetId:a.id,layerId:a.layers[0].id,kind:'rectangle',filled:true,color:'#58804d',points:[[5,6],[22,29]]})
 const args={projectId,items:[{assetId:a.id,heightTiles:[0.5,1]}]}
 const tool='quality.review_prop_kit',expected=(await sdk.call(tool,args)).result
 const server=await testServer(database),client=new Client({name:'kit-review-proof',version:'1'})
 const env={...process.env,SPRITEFORGE_DB:database}
 try{
  const cli=spawnSync(process.execPath,['cli.js',tool,JSON.stringify(args)],{env,encoding:'utf8',maxBuffer:1_000_000})
  assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,expected)
  const rest=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json','x-studio':'editor'},body:JSON.stringify({tool,args})})
  assert.equal(rest.status,200);assert.deepEqual((await rest.json()).result,expected)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const mcp=await client.callTool({name:'system.invoke',arguments:{projectId,tool,args:{items:args.items}}})
  assert.ok(!mcp.isError,JSON.stringify(mcp));assert.deepEqual(mcp.structuredContent.result,expected)
 }finally{await client.close();await server.stop();sdk.close()}
})

test('actual Alder Trail 7-prop editable scene preserves shared scale, palette, and authored proportion ranges',async t=>{
 const {readFileSync}=await import('node:fs')
 const engine=new Engine(':memory:');t.after(()=>engine.store.db.close())
 const dir='sample/asset-production-pro/pilot3/'
 const load=engine.call('project.import_file',{data:readFileSync(dir+'alder-trail.spriteforge').toString('base64')})
 assert.ok(load.ok,load.error?.message)
 const projectId=load.result.id,manifest=JSON.parse(readFileSync(dir+'manifest.json'))
 const layout=JSON.parse(readFileSync('scripts/fixtures/asset-production/pilot3-layout.json'))
 const roles=new Map(manifest.records.map(r=>[r.role,r.assetId]))
 const items=Object.entries(layout.review).map(([role,range])=>({assetId:roles.get(role),...range}))
 const r=engine.call('quality.review_prop_kit',{projectId,items})
 assert.ok(r.ok,r.error?.message)
 assert.equal(r.result.count,7);assert.equal(r.result.validation.status,'Passed')
 assert.equal(r.result.validation.visual,'Human Review Required')
 assert.deepEqual(r.result,JSON.parse(readFileSync(dir+'kit-review.json')))
 for(const p of r.result.items){
  assert.equal(p.outsidePalettePixels,0)
  assert.deepEqual(p.metadata,{pixelScale:1,tileSize:32,worldScale:32,perspective:'Three-quarter'})
 }
})

test('optional native shape comparison distinguishes recolor, reflection and genuinely different silhouettes',t=>{
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const p=call('project.create',{name:'Native shape proof'}).result.id
 const invoke=(tool,args={})=>call(tool,{projectId:p,...args})
 const add=(name,points,color)=>{
  const a=invoke('asset.create',{name,width:32,height:32}).result.asset
  invoke('draw.stroke',{assetId:a.id,layerId:a.layers[0].id,kind:'polygon',filled:true,color,points})
  return a.id
 }
 const shape=[[3,4],[13,4],[13,20],[3,20]]
 const a=add('original',shape,'#58804d')
 const b=add('recolor',shape,'#638143')
 const c=add('reflected',shape.map(([x,y])=>[31-x,y]),'#58804d')
 const d=add('new shape',[[3,4],[16,6],[19,12],[13,20],[3,20]],'#58804d')
 const r=invoke('quality.review_prop_kit',{items:[{assetId:a},...[b,c,d].map(assetId=>({assetId,shapeReference:a}))]}).result
 assert.equal(r.items[1].shapeComparison.native.exact,true)
 assert.equal(r.items[2].shapeComparison.native.exact,false)
 assert.equal(r.items[2].shapeComparison.reflected.exact,true)
 assert.equal(r.items[3].shapeComparison.native.exact,false)
 assert.equal(r.items[3].shapeComparison.reflected.exact,false)
 assert.ok(r.items[3].shapeComparison.native.changedPositions>0)
})
