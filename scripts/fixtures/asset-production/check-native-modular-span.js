// Existing authored fence modules, independent typed repeat/count proof.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {studio} from '../../../sdk.js'
import {decode} from '../../../core/raster.js'
const kit=resolve(process.argv[2]??'sample/asset-production-pro/pilot13-village-fence'),out=resolve(process.argv[3]??'output/pilot14-native-span')
const tmp=await mkdtemp(join(tmpdir(),'sf-native-span-')),database=join(tmp,'project.sqlite'),app=studio({database})
const client=new Client({name:'actual-native-fence-span',version:'1'})
const manifest=JSON.parse(await readFile(join(kit,'fence-kit-proof.json'),'utf8'))
const sha=s=>createHash('sha256').update(decode(Buffer.from(s,'base64')).data).digest('hex')
try{
 await mkdir(out,{recursive:true})
 const projectId=(await app.call('project.import_file',{data:(await readFile(join(kit,'village-fence-kit.spriteforge'))).toString('base64')})).result.id
 const run=(tool,args={})=>app.call(tool,{projectId,...args}),go=async(tool,args={})=>(await run(tool,args)).result
 const ver=async()=>(await run('workspace.inspect')).version
 const post=manifest.items.find(x=>x.slug==='fence-post'),rail=manifest.items.find(x=>x.slug==='fence-rail-east')
 const postDef={kind:'fence-post',sockets:[{name:'base',point:[6,22],accepts:['fence-rail']}]}
 const railDef={kind:'fence-rail',sockets:[{name:'west',point:[0,22],accepts:['fence-post','fence-rail']},{name:'east',point:[32,22],accepts:['fence-post','fence-rail']}]}
 const original=new Map()
 for(const [m,definition] of [[post,postDef],[rail,railDef]]){
   original.set(m.assetId,(await go('render.preview',{assetId:m.assetId})).data)
   await go('modular_component.register',{assetId:m.assetId,definition,expectedVersion:await ver()})
 }
 const part=m=>({sourceAssetId:m.assetId,layerIds:m.operations.map(o=>o.layerId)})
 const recipeFor=count=>({name:'Native '+count+' bay fence',width:12+count*32,height:42,pivot:[6+count*16,35],
   collision:{x:6,y:33,width:count*32,height:4},category:'Village fence compositions',count,
   tracks:[{origin:[0,13],step:[32,0],start:{...part(post),outSocket:'base'},repeat:{...part(rail),inSocket:'west',outSocket:'east'},end:{...part(post),inSocket:'base'}}]})
 const version=await ver(),results=[]
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:database}}))
 for(const count of [1,3,6]){
   const recipe=recipeFor(count),query={recipe,expectedVersion:version},preview=await go('modular_span.preview',query)
   assert.equal(await ver(),version);assert.equal(preview.tracks[0].count,count)
   const manual={...recipe,parts:[{...part(post),x:0,y:13},...Array.from({length:count},(_,i)=>({...part(rail),x:6+i*32,y:13})),{...part(post),x:count*32,y:13}]}
   delete manual.count;delete manual.tracks
   const independent=await go('modular_assembly.preview',{recipe:manual,expectedVersion:version})
   assert.equal(independent.data,preview.data);assert.equal(preview.expandedRecipe.parts.length,count+2)
   assert.deepEqual(preview.tracks[0].repeatIndices.map(i=>preview.partPlacements[i].origin),
     Array.from({length:count},(_,i)=>[6+i*32,13]))
   const cli=spawnSync(process.execPath,['cli.js','modular_span.preview','-'],{input:JSON.stringify({projectId,...query}),encoding:'utf8',maxBuffer:16*1024*1024,env:{...process.env,SPRITEFORGE_DB:database}})
   assert.equal(cli.status,0,cli.stderr);const peer=JSON.parse(cli.stdout).result
   assert.equal(peer.data,preview.data);assert.equal(peer.fingerprint,preview.fingerprint)
   const mcp=await client.callTool({name:'system.invoke',arguments:{tool:'modular_span.preview',projectId,expectedVersion:version,args:{recipe}}})
   assert.ok(mcp.structuredContent?.ok&&!mcp.isError,JSON.stringify(mcp.structuredContent?.error))
   const media=mcp.content.filter(c=>c.type==='image');assert.equal(media.length,1);assert.equal(media[0].data,preview.data)
   assert.equal(mcp.structuredContent.result.fingerprint,preview.fingerprint)
   await writeFile(join(out,'span-'+count+'.png'),Buffer.from(preview.data,'base64'))
   results.push({count,recipe,preview})
 }
 const selected=results[1]
 const wrong=structuredClone(selected.recipe);wrong.tracks[0].step=[31,0]
 await assert.rejects(go('modular_span.preview',{recipe:wrong,expectedVersion:version}),/socket delta/)
 await assert.rejects(go('modular_span.apply',{recipe:results[0].recipe,expectedVersion:version,fingerprint:selected.preview.fingerprint}),/changed/)
 const many=structuredClone(selected.recipe);many.count=7
 await assert.rejects(go('modular_span.preview',{recipe:many,expectedVersion:version}),/24 layers/)
 assert.equal(await ver(),version)
 const saved=await run('modular_span.apply',{recipe:selected.recipe,expectedVersion:version,fingerprint:selected.preview.fingerprint})
 assert.equal(saved.version,version+1)
 const id=saved.result.assetId,a=(await go('asset.inspect',{assetId:id})).asset
 assert.equal(a.layers.length,(selected.count+2)*3);assert.equal(new Set(a.layers.map(x=>x.id)).size,a.layers.length)
 assert.deepEqual(a.collision,selected.recipe.collision);assert.deepEqual(a.pivot,[selected.recipe.pivot[0]/a.width,selected.recipe.pivot[1]/a.height])
 assert.equal((await go('render.preview',{assetId:id})).data,selected.preview.data)
 await assert.rejects(go('modular_span.apply',{recipe:selected.recipe,expectedVersion:version,fingerprint:selected.preview.fingerprint}),error=>error.code==='CONFLICT')
 for(const [id,pixels]of original)assert.equal((await go('render.preview',{assetId:id})).data,pixels)
 const file=await go('project.export_file'),imported=(await app.call('project.import_file',{data:file.data})).result.id
 const iv=(await app.call('workspace.inspect',{projectId:imported})).version
 const replay=(await app.call('modular_span.preview',{projectId:imported,recipe:selected.recipe,expectedVersion:iv})).result
 assert.equal(replay.data,selected.preview.data)
 await writeFile(join(out,'span.spriteforge'),Buffer.from(file.data,'base64'))
 const report={counts:results.map(({count,preview})=>({count,rgbaSha256:sha(preview.data),parts:preview.expandedRecipe.parts.length})),manualCoordinatesExact:true,sdkCliMcpOnePngParity:true,invalidStepRejected:true,mismatchedFingerprintRejected:true,overLayerBudgetRejected:true,staleVersionRejected:true,revisionDelta:1,sourcesUnchanged:true,portableReplay:true,layerCount:a.layers.length}
 await writeFile(join(out,'span-proof.json'),JSON.stringify(report,null,2)+'\n');console.log(report)
}finally{await client.close();app.close();await rm(tmp,{recursive:true,force:true})}
