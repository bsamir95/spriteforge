import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {testServer} from '../scripts/test-server.js'
import {decode} from '../core/raster.js'
import {digest} from '../core/store.js'

const base=new URL('../sample/reference-to-game-holdouts/',import.meta.url)
const manifest=JSON.parse(readFileSync(new URL('sources.json',base),'utf8'))
const read=data=>decode(Buffer.from(data,'base64'))
const round=n=>Math.round(n*10000)/10000
const tool='reference_style.fit'
function oracle(im,palette=[]){
 let minX=im.w,minY=im.h,maxX=-1,maxY=-1,visible=0,partial=0,inside=0
 const colors=new Set(),matched=new Set(),allowed=new Set(palette)
 for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++){
   const at=(y*im.w+x)*4,alpha=im.data[at+3]
   if(alpha===0)continue
   const rgb='#'+Buffer.from(im.data.subarray(at,at+3)).toString('hex')
   visible++;colors.add(rgb);if(alpha<255)partial++
   minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y)
   if(allowed.has(rgb)){inside++;matched.add(rgb)}
 }
 return {box:visible?{x:minX,y:minY,w:maxX-minX+1,h:maxY-minY+1}:null,
  visible,partial,transparent:im.w*im.h-visible,colors,inside,insideColors:matched.size}
}
function fixture(file){
 const info=manifest.find(entry=>entry.inputPath===file);assert.ok(info,file)
 const bytes=readFileSync(new URL(file,base));assert.equal(digest(bytes),info.sha256,'Pinned external test input changed')
 return {info,bytes,image:decode(bytes)}
}

test('actual licensed external tree and anti-aliased fountain negative-control style fit: JSON transport parity, actor frame evidence and source unchanged',async()=>{
 // Existing attributed QA fixtures only. No third-party art is fetched or claimed as original.
 const tree=fixture('tree.png'),fountain=fixture('complex-fountain.png')
 const treeStats=oracle(tree.image),fountainStats=oracle(fountain.image)
 assert.equal(treeStats.partial,0);assert.ok(fountainStats.partial>0)
 const palette=[...treeStats.colors].slice(0,4)
 assert.ok(palette.length===4&&treeStats.colors.size>palette.length)
 const dir=mkdtempSync(join(tmpdir(),'sf-external-fit-parity-')),database=join(dir,'parity.sqlite')
 const e=new Engine(database),sdk=studio({database}),client=new Client({name:'external-style-fit-qa',version:'1'})
 let server
 const call=(name,args={})=>{const r=e.call(name,args);assert.equal(r.ok,true,name+': '+r.error?.message);return r}
 const snapshot=()=>structuredClone(e.store.load('woodland').p)
 const current=()=>call('workspace.inspect').version
 try{
  call('style.update',{patch:{palette,locked:false,tileSize:16,pixelScale:1,worldScale:32,perspective:'Three-quarter',lighting:'Upper left'}})
  const assetIds=[tree,fountain].map(({bytes,info})=>call('image.import',{name:'External QA '+info.id,png:bytes.toString('base64')}).result.assetId)
  const actor=call('generator.create_character',{name:'Actual QA actor pose',motion:'modular-study',facing:'right'}).result.asset
  assert.ok(actor.frames.length>1)
  const referenceFrame=1,actorPNG=call('render.preview',{assetId:actor.id,frame:referenceFrame}).result.data
  const actorBox=oracle(read(actorPNG)).box
  call('style.update',{patch:{locked:true}})
  const version=current(),before=snapshot()
  const nativePNGs=assetIds.map(assetId=>call('render.preview',{assetId}).result.data)
  const env={...process.env,SPRITEFORGE_DB:database}
  server=await testServer(database)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  for(let index=0;index<2;index++){
    const assetId=assetIds[index],source=[tree,fountain][index],im=read(nativePNGs[index]),stats=oracle(im,palette)
    const args={assetId,referenceAssetId:actor.id,referenceFrame,expectedVersion:version,
      ...(index===1?{sourcePerspective:'Icon illustration',sourceLighting:'Upper LEFT'}:{})}
    const r=call(tool,args).result
    assert.equal(r.status,'human-visual-review-required');assert.equal(r.reviewedVersion,version)
    assert.deepEqual(r.native.bounds,stats.box)
    assert.equal(r.native.width,source.image.w);assert.equal(r.native.height,source.image.h)
    assert.equal(r.native.visiblePixels,stats.visible);assert.equal(r.native.partialAlphaPixels,stats.partial)
    assert.equal(r.native.transparentPixels,stats.transparent);assert.equal(r.native.visibleColors,stats.colors.size)
    assert.equal(r.palette.locked,true);assert.equal(r.palette.paletteColors,palette.length)
    assert.equal(r.palette.insidePixels,stats.inside);assert.equal(r.palette.outsidePixels,stats.visible-stats.inside)
    assert.equal(r.palette.insideColors,stats.insideColors);assert.equal(r.palette.outsideColors,stats.colors.size-stats.insideColors)
    assert.equal(r.palette.membershipRatio,round(stats.inside/stats.visible))
    assert.equal(r.palette.distance.status,'measured')
    assert.ok(r.palette.distance.mean>=0&&r.palette.distance.max>=r.palette.distance.mean)
    assert.ok(r.palette.distance.p95>=0&&r.palette.distance.p95<=r.palette.distance.max)
    assert.equal(r.recorded.evidence,'metadata-only')
    assert.equal(r.declarations.perspective.status,index===1?'mismatch':'unknown')
    assert.equal(r.declarations.lighting.status,index===1?'match':'unknown')
    assert.equal(r.declarations.perspective.evidence,index===1?'user-declared':'not-observed')
    if(index===1){assert.ok(r.warnings.includes('partial-alpha-present'));assert.ok(r.warnings.includes('perspective-mismatch'))}
    else{assert.equal(r.declarations.perspective.source,null);assert.equal(r.declarations.lighting.source,null)}
    assert.deepEqual(r.scale.reference.bounds,actorBox)
    assert.equal(r.scale.reference.frame,referenceFrame)
    assert.equal(r.scale.reference.evidence,'visible-bounds-only')
    assert.deepEqual(r.scale.reference.ratio,{width:round(stats.box.w/actorBox.w),height:round(stats.box.h/actorBox.h)})
    assert.deepEqual(r.scale.boundsInTileCells,{width:round(stats.box.w/16),height:round(stats.box.h/16)})
    assert.ok(!/["](?:aestheticScore|visualScore|qualityScore|score|confidence)["]\s*:/.test(JSON.stringify(r)))
    assert.deepEqual((await sdk.call(tool,args)).result,r)
    const cli=spawnSync(process.execPath,['cli.js',tool,JSON.stringify(args)],{encoding:'utf8',env,maxBuffer:4_000_000})
    assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,r)
    const http=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool,args})})
    assert.equal(http.status,200);assert.deepEqual((await http.json()).result,r)
    const {expectedVersion,...rest}=args
    const remote=await client.callTool({name:'system.invoke',arguments:{tool,args:rest,expectedVersion}})
    assert.equal(remote.structuredContent.ok,true,JSON.stringify(remote.structuredContent.error))
    assert.deepEqual(remote.structuredContent.result,r)
    assert.equal(remote.content.filter(c=>c.type==='image').length,0)
    assert.equal(current(),version);assert.deepEqual(snapshot(),before)
  }
  for(const invalid of [{assetId:assetIds[0],referenceFrame:1},{assetId:assetIds[0],referenceAssetId:actor.id,referenceFrame:239},{assetId:assetIds[0],referenceAssetId:assetIds[0]}]){
    assert.equal(e.call(tool,invalid).ok,false)
    assert.equal(current(),version);assert.deepEqual(snapshot(),before)
  }
  assert.deepEqual(assetIds.map(assetId=>call('render.preview',{assetId}).result.data),nativePNGs)
  assert.equal(call('render.preview',{assetId:actor.id,frame:referenceFrame}).result.data,actorPNG)
  assert.deepEqual(snapshot(),before)
 }finally{
  await client.close()
  await server?.stop()
  await sdk.close()
  e.store.db.close()
  rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})
 }
})
