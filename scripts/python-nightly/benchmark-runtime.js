// Repeatable measurement of the optional backend, including actual subprocess
// startup and native render; wall-clock numbers are not performance promises.
import { Engine } from '../../core/index.js'
import { readFileSync, writeFileSync } from 'node:fs'
import { performance } from 'node:perf_hooks'
import assert from 'node:assert/strict'
import { Client } from '@modelcontextprotocol/sdk/client/index.js'
import { StdioClientTransport } from '@modelcontextprotocol/sdk/client/stdio.js'

const report={platform:process.platform,node:process.version,measurements:[],compact:[]}
const e=new Engine(':memory:')
try{
 const actorSource='sample/scene-native-cultivation-pro/evidence/scene-cultivation-combined.spriteforge'
 const src=await e.execute('project.import_file',{data:readFileSync(actorSource).toString('base64')})
 assert.ok(src.ok,src.error?.message)
 const projectId=src.result.id,assetId='6daefe06-d4e',frames=[1,2,3,4,5,6,7,8]
 const actor=e.store.load(projectId).p.assets[assetId]
 const pal=new Set()
 for(const index of frames){const b=e.store.render(actor,index).data;for(let i=0;i<b.length;i+=4)if(b[i+3])pal.add(b.subarray(i,i+3).toString('hex'))}
 const approvedPalette=[...pal].map(x=>[0,2,4].map(i=>parseInt(x.slice(i,i+2),16)))
 const m=await e.execute('image.import',{name:'Native 512 map crop for diagnostics',png:readFileSync('sample/python-terrain-qa-pro/native.png').toString('base64')})
 assert.ok(m.ok,m.error?.message)
 const g=await e.execute('image.import',{name:'Controlled noisy grid for diagnostics',png:readFileSync('sample/python-nightly-pro/grid-palette/grid-corrupted-fixture.png').toString('base64')})
 assert.ok(g.ok,g.error?.message)
 const scenarios=[
   ['motion-native-8-frames',{projectId,assetId,frames,options:{mode:'motion',loop:true,binaryAlpha:true}}],
   ['palette-native-8-frames',{projectId,assetId,frames,options:{mode:'palette',approvedPalette,loop:true}}],
   ['grid-controlled-raster',{assetId:g.result.assetId,frames:[0],options:{mode:'grid',scale:5}}],
   ['terrain-native-512',{assetId:m.result.assetId,frames:[0],options:{mode:'terrain',tileSize:32}}],
 ]
 for(const [name,args] of scenarios){
   const times=[],responses=[]
   for(let i=0;i<3;i++){
    const start=performance.now(),r=await e.execute('python_analysis.review',args)
    times.push(Math.round((performance.now()-start)*10)/10)
    assert.ok(r.ok,r.error?.message);responses.push(r.result)
   }
   for(const r of responses)assert.deepEqual(r,responses[0])
   report.measurements.push({name,width:responses[0].analysis.width,height:responses[0].analysis.height,frames:args.frames.length,elapsedMs:times,medianMs:[...times].sort((a,b)=>a-b)[1],resultJsonBytes:Buffer.byteLength(JSON.stringify(responses[0]))})
 }
}finally{e.store.db.close()}
for(const mode of ['0','1']){
 const c=new Client({name:'python-review-size',version:'1'})
 try{
  await c.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:':memory:',SPRITEFORGE_PYTHON_ANALYSIS:mode}}))
  const tools=await c.listTools(), discovery=await c.callTool({name:'system.search',arguments:{namespace:'python_analysis'}})
  report.compact.push({python:mode==='1',directCount:tools.tools.length,catalogueBytes:Buffer.byteLength(JSON.stringify(tools)),namespaceBytes:Buffer.byteLength(JSON.stringify(discovery)),discovered:discovery.structuredContent.result.tools.map(x=>x.name)})
 }finally{await c.close()}
}
assert.equal(report.compact[0].directCount,19);assert.equal(report.compact[0].catalogueBytes,report.compact[1].catalogueBytes)
assert.equal(report.compact[0].discovered.length,0);assert.equal(report.compact[1].discovered.length,3)
writeFileSync(process.argv[2]??'sample/python-nightly-pro/runtime-benchmark.json',JSON.stringify(report,null,2)+'\n')
console.log(JSON.stringify(report,null,2))
