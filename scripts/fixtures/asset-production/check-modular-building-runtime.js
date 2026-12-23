// Independent modular construction / native scene acceptance.
// Usage: CHROMIUM=/path/to/chromium node scripts/fixtures/asset-production/check-modular-building-runtime.js <kit-dir> <output-dir> [--sdk-only]
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises'
import {join,resolve,dirname} from 'node:path'
import {tmpdir} from 'node:os'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {unzipSync} from 'fflate'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {studio} from '../../../sdk.js'
import {decode,png} from '../../../core/raster.js'
const kit=resolve(process.argv[2]??'sample/asset-production-pro/pilot13-buildings'),out=resolve(process.argv[3]??'output/pilot13-building-runtime')
const bytes=s=>Buffer.from(s,'base64'),sha=b=>createHash('sha256').update(b).digest('hex'),json=b=>JSON.parse(Buffer.from(b).toString())
const image=(w,h)=>({w,h,data:Buffer.alloc(w*h*4)})
function composite(dst,src,left,top,opacity=1){
 for(let y=0;y<src.h;y++)for(let x=0;x<src.w;x++){
  const X=left+x,Y=top+y,i=(y*src.w+x)*4
  if(!src.data[i+3])continue
  assert.ok(X>=0&&Y>=0&&X<dst.w&&Y<dst.h,'Source pixels extend beyond destination')
  const j=(Y*dst.w+X)*4,a=src.data[i+3]/255*opacity,b=dst.data[j+3]/255,total=a+b*(1-a)
  if(!total)continue
  for(let k=0;k<3;k++)dst.data[j+k]=Math.round((a*src.data[i+k]+b*(1-a)*dst.data[j+k])/total)
  dst.data[j+3]=Math.round(total*255)
 }
 return dst
}
function local(tool,args,env){const r=spawnSync(process.execPath,['cli.js',tool,'-'],{input:JSON.stringify(args),encoding:'utf8',maxBuffer:16*1024*1024,env});assert.equal(r.status,0,r.stdout+'\n'+r.stderr);const v=JSON.parse(r.stdout);assert.ok(v.ok);return v.result}
function nativeFootprints(c,p){
 assert.ok(c&&[c.width,c.height].every(v=>v>0&&v%2===0),'Native fixture needs even physical footprint dimensions')
 const result=[]
 for(let y=0;y<c.height;y+=64)for(let x=0;x<c.width;x+=64){const width=Math.min(64,c.width-x),height=Math.min(64,c.height-y);result.push({dx:c.x+x+width/2-p[0],dy:c.y+y+height/2-p[1],width,height})}
 assert.ok(result.length<=4);return result
}
const tmp=await mkdtemp(join(tmpdir(),'sf-modular-native-'))
const database=join(tmp,'project.sqlite'),env={...process.env,SPRITEFORGE_DB:database},app=studio({database})
const client=new Client({name:'pilot13-independent-native',version:'1'})
let projectId
try{
 await mkdir(out,{recursive:true})
 const manifest=json(await readFile(join(kit,'module-proof.json')))
 assert.equal(manifest.builds.length,3)
 projectId=(await app.call('project.create',{name:'Native building module independent QA'})).result.id
 const run=(tool,args={})=>app.call(tool,{projectId,...args}),go=async(tool,args={})=>(await run(tool,args)).result
 await go('style.update',{patch:{palette:manifest.palette,locked:true,pixelScale:1,worldScale:32,tileSize:32}})
 const sources=new Map(),sourceArchive=new Map()
 for(const module of manifest.modules){
  const data=(await readFile(join(kit,module.slug+'.sfasset.zip'))).toString('base64')
  const before=await run('editable_asset.preview',{data})
  const restored=await go('editable_asset.restore',{data,fingerprint:before.result.fingerprint,expectedVersion:before.version})
  const asset=(await go('asset.inspect',{assetId:restored.assetId})).asset
  assert.ok(asset.layers.length>0)
  sources.set(module.assetId,{assetId:asset.id,layers:asset.layers,asset,archive:json(unzipSync(bytes(data))['asset.json']),raw:Buffer.from(unzipSync(bytes(data))['pixels.rgba'])})
  sourceArchive.set(asset.id,(await go('editable_asset.export',{assetId:asset.id})).data)
 }
 // Read-time multi-transport fingerprint equality on the exact same database/version.
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
 const mcp=async(tool,args,expectedVersion)=>{
  const r=await client.callTool({name:'system.invoke',arguments:{projectId,tool,args,expectedVersion}})
  assert.ok(!r.isError&&r.structuredContent?.ok,JSON.stringify(r.structuredContent?.error))
  return {...r.structuredContent.result,data:r.content.find(x=>x.type==='image')?.data??r.structuredContent.result.data}
 }
 const builds=[]
 for(const [buildIndex,building] of manifest.builds.entries()){
  const {parts,...shape}=building.recipe
  const recipe={...shape,parts:parts.map(({sourceAssetId,layerIds,...placement})=>{
   const source=sources.get(sourceAssetId);assert.ok(source,sourceAssetId)
   assert.ok(layerIds.every(id=>source.layers.some(l=>l.id===id)))
   return {...placement,sourceAssetId:source.assetId,layerIds}
  })}
  assert.ok(new Set(recipe.parts.map(p=>p.sourceAssetId)).size>=3)
  const before=await run('workspace.inspect')
  const query={recipe,expectedVersion:before.version}
  const reviewed=await run('modular_assembly.preview',query)
  assert.equal(reviewed.version,before.version);assert.equal((await run('workspace.inspect')).version,before.version)
  const cli=local('modular_assembly.preview',{projectId,...query},env)
  assert.deepEqual(cli,reviewed.result,'CLI native preview/fingerprint differ')
  const remote=await mcp('modular_assembly.preview',{recipe},before.version)
  assert.equal(remote.data,reviewed.result.data,'Compact MCP native PNG differs')
  assert.equal(remote.fingerprint,reviewed.result.fingerprint,'Compact MCP fingerprint differs')
  const expected=image(recipe.width,recipe.height)
  for(const part of recipe.parts){
    const source=[...sources.values()].find(s=>s.assetId===part.sourceAssetId),meta=source.archive
    const order=meta.frame.layerOrder??meta.layers.map(l=>l.id)
    const ordered=[...order,...meta.layers.map(l=>l.id).filter(id=>!order.includes(id))].filter(id=>part.layerIds.includes(id))
    for(const id of ordered){
      const layer=meta.layers.find(l=>l.id===id);assert.ok(layer.visible&&layer.opacity>0&&!layer.mask&&layer.blend==='normal')
      const index=meta.blobs.indexOf(layer.pixels),n=meta.width*meta.height*4
      const raw=source.raw.subarray(index*n,(index+1)*n)
      const src={w:meta.width,h:meta.height,data:raw},[ax,ay]=part.sourceAnchor??[0,0]
      composite(expected,src,part.x-ax+layer.x,part.y-ay+layer.y,layer.opacity)
    }
  }
  assert.deepEqual(decode(bytes(reviewed.result.data)).data,expected.data,'Independent native part compositor differs')
  const applied=await run('modular_assembly.apply',{...query,fingerprint:reviewed.result.fingerprint})
  assert.equal(applied.version,before.version+1,'Apply must commit exactly once')
  const asset=(await go('asset.inspect',{assetId:applied.result.assetId})).asset
  assert.deepEqual(asset.pivot,[recipe.pivot[0]/recipe.width,recipe.pivot[1]/recipe.height]);assert.deepEqual(asset.anchor,asset.pivot)
  assert.deepEqual(asset.collision,recipe.collision)
  assert.equal(asset.layers.length,recipe.parts.reduce((n,p)=>n+p.layerIds.length,0))
  const sourceIds=new Set([...sources.values()].flatMap(v=>v.layers.map(l=>l.id)))
  assert.ok(asset.layers.every(l=>!sourceIds.has(l.id)))
  const rendered=await go('render.preview',{assetId:asset.id})
  assert.deepEqual(decode(bytes(rendered.data)).data,expected.data)
  const archive=await go('editable_asset.export',{assetId:asset.id})
  const reopened=await go('editable_asset.preview',{data:archive.data})
  assert.equal(reopened.data,rendered.data);assert.equal(reopened.metadata.layerCount,asset.layers.length)
  assert.deepEqual(decode(await readFile(join(kit,'composition-'+buildIndex+'.png'))).data,expected.data,'Art reference assembly should match native recipe')
  const assetHash=sha(expected.data)
  await writeFile(join(out,'building-'+buildIndex+'.png'),bytes(rendered.data));await writeFile(join(out,'building-'+buildIndex+'.sfasset.zip'),bytes(archive.data))
  builds.push({asset,recipe,assetHash,raster:expected})
 }
 assert.equal(new Set(builds.map(b=>b.assetHash)).size,3,'Three output buildings are not distinct')
 for(const [assetId,data] of sourceArchive)assert.equal((await go('editable_asset.export',{assetId})).data,data,'Source module changed')
 // Native 640x448 authored grass + path material; keep objects well within bounds.
 await go('style.update',{patch:{locked:false}})
 const sample='sample/asset-production-pro/pilot10-quiet-materials'
 const ground=async(name)=>(await readFile(join(sample,name+'.png'))).toString('base64')
 const baseTiles={foregroundPng:await ground('quiet-track-a'),backgroundPng:await ground('quiet-meadow-a')}
 const grid=Array.from({length:14},(_,y)=>Array.from({length:20},(_,x)=>y===10||y===11||x===10&&y>4&&y<10?'1':'0').join(''))
 const terrain=await go('tileset.save',{baseTiles,grid,name:'Native village QA ground'})
 const anchors=[[150,184],[330,224],[512,248]]
 const scene={mapId:terrain.assetId,spawn:[1,12],blocked:[[5,12],[2,3]],props:builds.map(({asset,recipe},i)=>({assetId:asset.id,x:anchors[i][0],y:anchors[i][1],anchor:recipe.pivot,collisionFootprints:nativeFootprints(recipe.collision,recipe.pivot)}))}
 const stageVersion=(await run('workspace.inspect')).version
 const preview=await run('scene.stage.preview',{scene,expectedVersion:stageVersion});assert.equal(preview.version,stageVersion)
 const stage=await go('scene.stage.save',{scene,name:'Three native modular buildings',expectedVersion:stageVersion})
 const layer=(await go('tileset.preview',{assetId:terrain.assetId})).data
 const expectedScene=decode(bytes(layer))
 for(const {assetId,x,y,anchor} of [...scene.props].sort((a,b)=>a.y-b.y))composite(expectedScene,builds.find(b=>b.asset.id===assetId).raster,x-anchor[0],y-anchor[1])
 assert.deepEqual(decode(bytes(preview.result.data)).data,expectedScene.data,'Independent native scene composition differs')
 await writeFile(join(out,'native-scene.png'),bytes(preview.result.data))
 const portable=await go('project.export_file');await writeFile(join(out,'modular-buildings.scene.spriteforge'),bytes(portable.data))
 const imported=(await app.call('project.import_file',{data:portable.data})).result.id
 const goImport=async(tool,args={})=>(await app.call(tool,{projectId:imported,...args})).result
 assert.equal((await goImport('scene.stage.preview',{assetId:stage.assetId})).data,preview.result.data)
 for(const b of builds){
  const replay=await goImport('modular_assembly.preview',{recipe:b.recipe,expectedVersion:(await app.call('workspace.inspect',{projectId:imported})).version})
  assert.equal(sha(decode(bytes(replay.data)).data),b.assetHash,'Reusable recipe failed in reopened project')
  assert.equal(sha(decode(bytes((await goImport('render.preview',{assetId:b.asset.id})).data)).data),b.assetHash)
 }
 const bundles={}
 for(const target of ['godot','phaser']){
  const bundle=await go('scene.stage.export',{assetId:stage.assetId,target});assert.equal(bundle.terrainMode,'tilemap')
  assert.equal((await goImport('scene.stage.export',{assetId:stage.assetId,target})).data,bundle.data)
  const zip=bundles[target]=unzipSync(bytes(bundle.data)),prefix=target==='phaser'?'assets/':''
  const meta=json(zip[prefix+'scene.json']);assert.equal(meta.props.length,3)
  for(const [i,spec] of meta.props.entries()){
   const prop=scene.props[i];assert.deepEqual(spec.anchor,prop.anchor);assert.deepEqual(spec.collisionFootprints,prop.collisionFootprints)
   assert.deepEqual([spec.x,spec.y],[prop.x,prop.y]);assert.equal(sha(decode(Buffer.from(zip[prefix+spec.image])).data),builds[i].assetHash)
  }
  await writeFile(join(out,'modular-native-'+target+'.zip'),bytes(bundle.data))
 }
 assert.deepEqual(json(bundles.godot['scene.json']),json(bundles.phaser['assets/scene.json']))
 const report={builders:builds.map(b=>({name:b.asset.name,dimensions:[b.asset.width,b.asset.height],pivot:b.recipe.pivot,collision:b.recipe.collision,layerCount:b.asset.layers.length,rgbaSha256:b.assetHash})),sources:sourceArchive.size,sourcePreserved:true,renderOracle:true,transportParity:true,portableReplay:true,scenePixels:expectedScene.w*expectedScene.h,sceneHash:sha(expectedScene.data),sceneProps:scene.props.map(x=>({anchor:x.anchor,collisionFootprints:x.collisionFootprints,x:x.x,y:x.y})),runtime:'not run (run Godot and Phaser check scripts on emitted ZIPs)'}
 if(!process.argv.includes('--sdk-only')){
  const godot=spawnSync(process.execPath,['scripts/check-scene-godot.js',join(out,'modular-native-godot.zip')],{env:{...process.env,SPRITEFORGE_SCENE_RUNTIME_ONLY:'1'},encoding:'utf8',timeout:120000,maxBuffer:8*1024*1024})
  await writeFile(join(out,'godot.log'),(godot.stdout??'')+(godot.stderr??''))
  assert.equal(godot.status,0,godot.stdout+'\n'+godot.stderr);assert.match(godot.stdout,/native editable Terrain TileMapLayer/)
  assert.match(godot.stdout,/stops against 6 prop anchors/)
  assert.match(godot.stdout,/3 props plus player share Godot Y-sort/)
  const phaser=spawnSync(process.execPath,['scripts/check-phaser-scene-browser.js',join(out,'modular-native-phaser.zip'),join(out,'phaser'),join(out,'modular-native-godot.zip')],{env:process.env,encoding:'utf8',timeout:120000,maxBuffer:8*1024*1024})
  await writeFile(join(out,'phaser.log'),(phaser.stdout??'')+(phaser.stderr??''))
  assert.equal(phaser.status,0,phaser.stdout+'\n'+phaser.stderr)
  const proof=json(await readFile(join(out,'phaser','harbor-court-phaser-proof.json')))
  assert.equal(proof.props,3);assert.equal(proof.nativePixels,expectedScene.w*expectedScene.h)
  assert.equal(proof.nativePropSamples,12);assert.ok(proof.framebufferYSort&&proof.behindCanopyTraversal&&proof.frontTraversal&&proof.propFootCollision)
  report.runtime={godot:{log:godot.stdout.trim(),headless:true,geometryYSort:true,visualSortNotTested:true},phaser:proof}
 }
 await writeFile(join(out,'modular-native-proof.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2))
}finally{await client.close();app.close();await rm(tmp,{recursive:true,force:true})}
