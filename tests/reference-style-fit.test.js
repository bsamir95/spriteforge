import test from 'node:test'
import assert from 'node:assert/strict'
import {Engine} from '../core/index.js'
import {measureReferencePalette} from '../core/reference-style-fit.js' // standalone registration until integrated
import {bitmap,set,png,decode,bounds} from '../core/raster.js'

test('exact visible RGB membership and perceptual distances count partial alpha and ignore hidden RGB',()=>{
 const im=bitmap(4,2)
 for(let i=0;i<5;i++)set(im,i%4,Math.floor(i/4),[0,0,0,255])
 set(im,1,1,[255,255,255,127]);set(im,2,1,[255,0,0,0])
 const r=measureReferencePalette(im,['#000000'])
 assert.equal(r.visiblePixels,6);assert.equal(r.partialAlphaPixels,1);assert.equal(r.transparentPixels,2);assert.equal(r.visibleColors,2)
 assert.equal(r.palette.insidePixels,5);assert.equal(r.palette.outsidePixels,1);assert.equal(r.palette.outsideColors,1)
 assert.equal(r.palette.membershipRatio,.8333)
 assert.equal(r.palette.distance.status,'measured');assert.equal(r.palette.distance.mean,16.6667)
 assert.equal(r.palette.distance.max,100);assert.equal(r.palette.distance.p95,100)
})
test('exact palette counts survive distance budget without expensive all-color matching',()=>{
 const im=bitmap(128,128)
 for(let i=0;i<im.w*im.h;i++){im.data.writeUIntBE(i,i*4,3);im.data[i*4+3]=255}
 const r=measureReferencePalette(im,['#000000','#000001','#000002'])
 assert.equal(r.visibleColors,16384);assert.equal(r.palette.insideColors,3);assert.equal(r.palette.insidePixels,3)
 assert.equal(r.palette.outsideColors,16381);assert.equal(r.palette.outsidePixels,16381)
 assert.deepEqual(r.palette.distance,{status:'abstain',method:'OKLab×100',reason:'distinct-color-budget',limit:8192})
})
test('style fit requires human review even when metadata matches; reports user declarations, visible tile scale and exact grid without writes',()=>{
 const e=new Engine(':memory:')
 try{
  const call=(name,args={})=>{const r=e.call(name,args);assert.ok(r.ok,r.error?.message);return r}
  call('style.update',{patch:{palette:['#ac946a','#446488'],locked:false,tileSize:16,pixelScale:1,worldScale:32,perspective:'Three-quarter',lighting:'Upper left'}})
  const raw=bitmap(20,20)
  for(let y=0;y<12;y++)for(let x=0;x<12;x++)if((x>>2)+(y>>2)<4){
   const c=((x>>2)+(y>>2))%2?[172,148,106,255]:[68,100,136,255];set(raw,x+4,y+4,c)
  }
  const imported=call('image.import',{name:'Scale candidate',png:png(raw).toString('base64')}).result.asset
  const compare=bitmap(8,16)
  for(let y=0;y<8;y++)for(let x=0;x<4;x++)set(compare,x+2,y+4,[68,100,136,255])
  const ref=call('image.import',{name:'Scale reference',png:png(compare).toString('base64')}).result.asset
  const version=call('workspace.inspect').version
  const fit=call('reference_style.fit',{assetId:imported.id,referenceAssetId:ref.id})
  const r=fit.result
  assert.equal(fit.version,version);assert.equal(r.status,'human-visual-review-required')
  assert.deepEqual(r.native.bounds,{x:4,y:4,w:12,h:12})
  assert.equal(r.palette.outsidePixels,0);assert.equal(r.palette.distance.mean,0)
  assert.equal(r.recorded.pixelScaleStatus,'match');assert.equal(r.recorded.evidence,'metadata-only')
  assert.equal(r.declarations.perspective.status,'unknown');assert.equal(r.declarations.lighting.status,'unknown')
  assert.deepEqual(r.scale.boundsInTileCells,{width:.75,height:.75})
  assert.deepEqual(r.scale.reference.ratio,{width:3,height:1.5})
  assert.deepEqual(r.grid.candidates.map(c=>c.scale),[4,2])
  assert.equal(r.grid.status,'ambiguous')
  const declared=call('reference_style.fit',{assetId:imported.id,sourcePerspective:'Side view',sourceLighting:'upper LEFT'})
  assert.equal(declared.result.declarations.perspective.status,'mismatch')
  assert.equal(declared.result.declarations.lighting.status,'match')
  assert.ok(declared.result.warnings.includes('perspective-mismatch'))
  assert.equal(call('workspace.inspect').version,version)
  assert.equal(call('render.preview',{assetId:imported.id}).result.data,png(raw).toString('base64'))
 }finally{e.store.db.close()}
})
test('animated actor is compared only at the explicit selected frame, not inferred from clip',()=>{
 const e=new Engine(':memory:')
 try{
  const call=(name,args={})=>{const r=e.call(name,args);assert.ok(r.ok,r.error?.message);return r}
  const prop=call('asset.create',{name:'Prop dimension reference',width:16,height:16}).result.asset
  call('draw.stroke',{assetId:prop.id,kind:'rectangle',filled:true,color:'#ac946a',points:[[2,2],[9,9]]})
  const actor=call('generator.create_character',{name:'Actor fixed pose',motion:'modular-study',facing:'right'}).result.asset
  assert.ok(actor.frames.length>1)
  const {result}=call('reference_style.fit',{assetId:prop.id,referenceAssetId:actor.id,referenceFrame:1})
  assert.equal(result.scale.reference.frame,1)
  const im=decode(Buffer.from(call('render.preview',{assetId:actor.id,frame:1}).result.data,'base64'))
  assert.deepEqual(result.scale.reference.bounds,bounds(im))
  assert.equal(e.call('reference_style.fit',{assetId:actor.id}).ok,false)
  assert.equal(e.call('reference_style.fit',{assetId:prop.id,referenceAssetId:actor.id,referenceFrame:239}).ok,false)
 }finally{e.store.db.close()}
})
test('style fit JSON is identical across SDK, CLI and compact lean MCP without a write',async()=>{
 const {mkdtempSync,rmSync}=await import('node:fs'),{tmpdir}=await import('node:os'),{join}=await import('node:path')
 const {spawnSync}=await import('node:child_process'),{studio}=await import('../sdk.js')
 const {Client}=await import('@modelcontextprotocol/sdk/client/index.js'),{StdioClientTransport}=await import('@modelcontextprotocol/sdk/client/stdio.js')
 const dir=mkdtempSync(join(tmpdir(),'sf-style-fit-')),database=join(dir,'parity.sqlite'),e=new Engine(database)
 const sdk=studio({database}),client=new Client({name:'style-fit-parity',version:'1'})
 try{
  const call=(name,args={})=>{const r=e.call(name,args);assert.ok(r.ok,r.error?.message);return r}
  const image=bitmap(16,16)
  for(let y=2;y<14;y++)for(let x=3;x<12;x++)set(image,x,y,[172,148,106,255])
  const a=call('image.import',{name:'Fit parity source',png:png(image).toString('base64')})
  const args={assetId:a.result.assetId,expectedVersion:a.version,sourcePerspective:'Side view'}
  const expected=call('reference_style.fit',args).result
  assert.deepEqual((await sdk.call('reference_style.fit',args)).result,expected)
  const env={...process.env,SPRITEFORGE_DB:database}
  const cli=spawnSync(process.execPath,['cli.js','reference_style.fit',JSON.stringify(args)],{env,encoding:'utf8'})
  assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,expected)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  const {expectedVersion,...rest}=args
  const remote=await client.callTool({name:'system.invoke',arguments:{tool:'reference_style.fit',args:rest,expectedVersion}})
  assert.ok(!remote.isError,JSON.stringify(remote.structuredContent?.error))
  assert.deepEqual(remote.structuredContent.result,expected);assert.equal(remote.content.filter(c=>c.type==='image').length,0)
  assert.equal(call('workspace.inspect').version,a.version)
 }finally{await client.close();sdk.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})
