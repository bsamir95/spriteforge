import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'
import { studio } from '../sdk.js'

const [outArg,...fixtures]=process.argv.slice(2)
assert.ok(outArg&&fixtures.length,'Usage: node scripts/check-vision-material-packet.js output-dir image.png [...]')
const out=resolve(outArg)
mkdirSync(out,{recursive:true})
const database=join(out,'packets.sqlite')
const sdk=studio({database})
const client=new Client({name:'reference-vision-packet-check',version:'1'})
const save=(name,data)=>writeFileSync(join(out,name),Buffer.isBuffer(data)?data:Buffer.from(data,'base64'))
try{
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:database}}))
 const {id:projectId}=(await sdk.call('project.create',{name:'Visual material packet validation'})).result
 const run=(tool,args={})=>sdk.call(tool,{projectId,...args})
 for(const [i,file] of fixtures.entries()){
   const name='sample-'+(i+1)
   const src=readFileSync(file)
   const {asset}= (await run('image.import',{name,png:src.toString('base64')})).result
   const args={assetId:asset.id,layerId:asset.layers[0].id}
   const packet=await run('material_regions.analysis_packet',args)
   const remote=await client.callTool({name:'system.invoke',arguments:{projectId,tool:'material_regions.analysis_packet',args}})
   assert.equal(remote.isError??false,false,JSON.stringify(remote.structuredContent?.error))
   assert.equal(remote.content.find(x=>x.type==='image')?.data,packet.result.data)
   save(name+'-packet.png',packet.result.data)
   save(name+'-original.png',src)
   const {data,...meta}=packet.result
   save(name+'-packet.json',Buffer.from(JSON.stringify({...meta,source:basename(file)},null,2)))
   const labelPath=join(out,name+'-suggestions.json')
   if(existsSync(labelPath)){
     const labels=JSON.parse(readFileSync(labelPath,'utf8'))
     const userImageBefore=(await run('render.preview',{assetId:asset.id})).result.data
     const reviewArgs={...args,fingerprint:meta.fingerprint,labels}
     const review=await run('material_regions.review_labels',{...reviewArgs,expectedVersion:packet.version})
     const remoteReview=await client.callTool({name:'system.invoke',arguments:{projectId,expectedVersion:packet.version,
       tool:'material_regions.review_labels',args:reviewArgs}})
     assert.equal(remoteReview.isError??false,false,JSON.stringify(remoteReview.structuredContent?.error))
     assert.equal(remoteReview.content.find(x=>x.type==='image')?.data,review.result.data)
     assert.deepEqual(remoteReview.structuredContent.result.regions,review.result.regions)
     assert.equal(review.version,packet.version)
     assert.equal((await run('render.preview',{assetId:asset.id})).result.data,userImageBefore)
     assert.equal((await run('asset.inspect',{assetId:asset.id})).result.asset.hasSelection,false)
     save(name+'-review.png',review.result.data)
     const {data,...result}=review.result
     save(name+'-review.json',Buffer.from(JSON.stringify(result,null,2)))
     console.log(name,'client labels:',result.assigned+'/'+result.regions.length,'remaining unknown:',result.regions.length-result.assigned)
   } else console.log(name,'packet regions:',meta.regions.length)
 }
 save('Vision-Review.spriteforge',(await run('project.export_file')).result.data)
} finally {
 await client.close()
 sdk.close()
}
