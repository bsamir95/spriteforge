// Actual authored building components, manual recipe vs mutually-typed native sockets.
// CHROMIUM is not needed. Run from repo root with optional kit and output paths.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {tmpdir} from 'node:os'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {studio} from '../../../sdk.js'
import {decode} from '../../../core/raster.js'
const kit=resolve(process.argv[2]??'sample/asset-production-pro/pilot13-buildings'),out=resolve(process.argv[3]??'output/pilot13-modular-sockets')
const tmp=await mkdtemp(join(tmpdir(),'sf-native-sockets-')),database=join(tmp,'project.sqlite'),app=studio({database})
const client=new Client({name:'actual-hawthorn-sockets',version:'1'})
const sha=s=>createHash('sha256').update(decode(Buffer.from(s,'base64')).data).digest('hex')
const manifest=JSON.parse(await readFile(join(kit,'module-proof.json'),'utf8')),original=manifest.builds[0].recipe
const component=(kind,sockets)=>({kind,sockets:sockets.map(([name,point,accept])=>({name,point,accepts:[accept]}))})
const descriptors={
 'wall-plaster':component('village-wall',[
 ['entry',[58,94],'village-door'],['windows',[34,72],'village-window'],['eaves',[64,47],'village-roof']]),
 'door-cottage':component('village-door',[['base',[58,94],'village-wall']]),
 'windows-paired':component('village-window',[['mount',[34,72],'village-wall']]),
 'roof-gable':component('village-roof',[['base',[64,47],'village-wall'],['chimney',[95,27],'village-chimney']]),
 'chimney-detail':component('village-chimney',[['base',[95,27],'village-roof']])
}
try{
 await mkdir(out,{recursive:true})
 const projectId=(await app.call('project.create',{name:'Actual native Hawthorn typed connectors'})).result.id
 const run=(tool,args={})=>app.call(tool,{projectId,...args}),go=async(tool,args={})=>(await run(tool,args)).result
 const ver=async()=>(await run('workspace.inspect')).version
 await go('style.update',{patch:{palette:manifest.palette,locked:true,pixelScale:1,worldScale:32,tileSize:32}})
 const restored=new Map(),sourcePixels=new Map()
 for(const part of original.parts){
  const mod=manifest.modules.find(m=>m.assetId===part.sourceAssetId);assert.ok(mod)
  const data=(await readFile(join(kit,mod.slug+'.sfasset.zip'))).toString('base64'),before=await run('editable_asset.preview',{data})
  const result=await go('editable_asset.restore',{data,fingerprint:before.result.fingerprint,expectedVersion:before.version})
  restored.set(part.sourceAssetId,{id:result.assetId,slug:mod.slug})
  sourcePixels.set(result.assetId,(await go('render.preview',{assetId:result.assetId})).data)
 }
 const manual={...original,parts:original.parts.map(p=>({...p,sourceAssetId:restored.get(p.sourceAssetId).id}))}
 const before=await go('modular_assembly.preview',{recipe:manual,expectedVersion:await ver()})
 assert.equal(sha(before.data),sha((await readFile(join(kit,'composition-0.png'))).toString('base64')))
 for(const {id,slug} of restored.values())if(descriptors[slug]){
   const v=await ver()
   const r=await run('modular_component.register',{assetId:id,definition:descriptors[slug],expectedVersion:v})
   assert.equal(r.version,v+1);assert.equal((await go('render.preview',{assetId:id})).data,sourcePixels.get(id))
   const stored=(await go('asset.inspect',{assetId:id})).asset.modularComponent
   assert.equal(stored.kind,descriptors[slug].kind)
   // Actual .sfasset ZIP must retain descriptor and native image.
   const archive=await go('editable_asset.export',{assetId:id})
   const meta=JSON.parse(Buffer.from(unzipSync(Buffer.from(archive.data,'base64'))['asset.json']).toString())
   assert.deepEqual(meta.modularComponent,stored)
   const pre=await run('editable_asset.preview',{data:archive.data})
   const copy=await go('editable_asset.restore',{data:archive.data,expectedVersion:pre.version,fingerprint:pre.result.fingerprint})
   assert.deepEqual((await go('asset.inspect',{assetId:copy.assetId})).asset.modularComponent,stored)
   assert.equal((await go('render.preview',{assetId:copy.assetId})).data,sourcePixels.get(id))
 }
 const partIndex=Object.fromEntries(original.parts.map((p,i)=>[restored.get(p.sourceAssetId).slug,i])), wall=partIndex['wall-plaster'],roof=partIndex['roof-gable']
 const rules={
  'door-cottage':{parentPart:wall,parentSocket:'entry',socket:'base'},
  'windows-paired':{parentPart:wall,parentSocket:'windows',socket:'mount'},
  'roof-gable':{parentPart:wall,parentSocket:'eaves',socket:'base'},
  'chimney-detail':{parentPart:roof,parentSocket:'chimney',socket:'base'}
 }
 const socketRecipe={...manual,parts:manual.parts.map(({x,y,sourceAnchor,...part},i)=>{
   const rule=rules[restored.get(original.parts[i].sourceAssetId).slug]
   return rule?{...part,attachment:rule}:{...part,x,y,...(sourceAnchor?{sourceAnchor}:{})}
 })}
 const version=await ver(),review=await go('modular_assembly.preview',{recipe:socketRecipe,expectedVersion:version})
 assert.equal(await ver(),version);assert.equal(review.data,before.data,'Native actual attached cottage must match explicit placements')
 assert.equal(review.metrics.pixelSha256,before.metrics.pixelSha256)
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:database}}))
 const peer=await client.callTool({name:'system.invoke',arguments:{tool:'modular_assembly.preview',projectId,expectedVersion:version,args:{recipe:socketRecipe}}})
 assert.ok(peer.structuredContent?.ok&&!peer.isError,JSON.stringify(peer.structuredContent?.error))
 const images=peer.content.filter(c=>c.type==='image')
 assert.equal(images.length,1);assert.equal(images[0].data,review.data)
 assert.equal(peer.structuredContent.result.fingerprint,review.fingerprint)
 // Wrong parent kind and unregistered source both fail before any writes.
 const wrong=structuredClone(socketRecipe),door=partIndex['door-cottage']
 wrong.parts[door].attachment.parentSocket='eaves'
 await assert.rejects(go('modular_assembly.preview',{recipe:wrong,expectedVersion:version}),/compatibility/)
 assert.equal(await ver(),version)
 const unknown=structuredClone(socketRecipe)
 unknown.parts[door].attachment.parentPart=partIndex['ground-shadow']
 await assert.rejects(go('modular_assembly.preview',{recipe:unknown,expectedVersion:version}),/registered custom/)
 assert.equal(await ver(),version)
 const saved=await run('modular_assembly.apply',{recipe:socketRecipe,expectedVersion:version,fingerprint:review.fingerprint})
 assert.equal(saved.version,version+1)
 assert.equal((await go('render.preview',{assetId:saved.result.assetId})).data,review.data)
 for(const [id,pixels] of sourcePixels)assert.equal((await go('render.preview',{assetId:id})).data,pixels)
 const file=await go('project.export_file'),imported=(await app.call('project.import_file',{data:file.data})).result.id
 const importedVersion=(await app.call('workspace.inspect',{projectId:imported})).version
 assert.equal((await app.call('modular_assembly.preview',{projectId:imported,recipe:socketRecipe,expectedVersion:importedVersion})).result.data,review.data)
 await writeFile(join(out,'socket-cottage.png'),Buffer.from(review.data,'base64'));await writeFile(join(out,'socket-cottage.spriteforge'),Buffer.from(file.data,'base64'))
 const report={rgbaSha256:sha(review.data),size:[original.width,original.height],typedModules:Object.keys(descriptors).length,attachments:Object.keys(rules).length,manualAndSocketPixelExact:true,incompatibleRejected:true,unregisteredRejected:true,archiveDescriptorAndPixelsPreserved:true,portableReplay:true,mcpOnePng:true,revisionDelta:1}
 await writeFile(join(out,'socket-proof.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2))
}finally{await client.close();app.close();await rm(tmp,{recursive:true,force:true})}
