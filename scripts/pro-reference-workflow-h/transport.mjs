import assert from 'node:assert/strict'
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {studio} from '../../sdk.js'
import {Engine} from '../../core/index.js'
const bytes=await readFile('sample/pro-reference-workflow-h/bell-stand.png')
const dir=await mkdtemp(join(tmpdir(),'sf-h-multipart-')),database=join(dir,'qa.sqlite')
const env={...process.env,SPRITEFORGE_DB:database},e=new Engine(database),sdk=studio({database}),client=new Client({name:'H-part-review',version:'1'})
const run=(name,args)=>{const r=e.call(name,args);assert.ok(r.ok,r.error?.message);return r}
const samples=[]
try{
 const projectId=run('project.create',{name:'H new bell transport'}).result.id
 const call=(name,args={})=>run(name,{projectId,...args})
 const {asset}=call('image.import',{name:'Native bell',png:bytes.toString('base64')}).result
 const assetId=asset.id,layerId=asset.layers[0].id,source=call('render.preview',{assetId}).result.data
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
 async function parity(name,args){
  const expectedVersion=call('workspace.inspect').version,full={projectId,...args,expectedVersion}
  const r=run(name,full).result
  assert.deepEqual((await sdk.call(name,full)).result,r)
  const cli=spawnSync(process.execPath,['cli.js',name,JSON.stringify(full)],{env,encoding:'utf8',maxBuffer:4_000_000})
  assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,r)
  const m=await client.callTool({name:'system.invoke',arguments:{tool:name,args,projectId,expectedVersion}})
  assert.ok(m.structuredContent.ok,JSON.stringify(m.structuredContent.error))
  assert.deepEqual(m.content.filter(c=>c.type==='image').map(c=>c.data),[r.data])
  const {data,...meta}=r;assert.deepEqual(m.structuredContent.result,meta)
  assert.equal(call('workspace.inspect').version,expectedVersion)
  samples.push({tool:name,sdk:true,cli:true,mcpCompactLeanOneImage:true,metadataExact:true,noWrites:true})
  return r
 }
 const parts=[]
 for(const [name,x,y,width,height] of [['Lower bronze bell',15,26,19,16],['Roof canopy',3,2,42,16]]){
  call('selection.create_mask',{assetId,mode:'rectangle',x,y,width,height})
  const p=await parity('reference_component.capture_selection',{assetId,layerId})
  parts.push({name,mask:p.data,sourceFingerprint:p.sourceFingerprint})
 }
 const r=await parity('reference_component.multi_preview',{assetId,layerId,parts})
 assert.equal(call('render.preview',{assetId}).result.data,source)
 await writeFile(resolve(process.argv[2]??'output/h-reference-transport.json'),JSON.stringify({samples,selected:r.selectedPixels,residual:r.residualPixels,sourceUnchanged:true},null,2)+'\n')
 console.log('PASS native bell 3 actual SDK/CLI/compact lean MCP calls')
}finally{await client.close();await sdk.close();e.store.db.close();await rm(dir,{recursive:true,force:true})}
