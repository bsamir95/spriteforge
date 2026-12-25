// Default local-only API; no external provider or user workspace.
import {strict as assert} from 'node:assert'
import {execFileSync} from 'node:child_process'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
const out=resolve(process.argv[2]??'output/mcp-final-audit');mkdirSync(out,{recursive:true})
for(const k of Object.keys(process.env))if(k==='OPENAI_API_KEY'||k.startsWith('SPRITEFORGE_'))delete process.env[k]
Object.assign(process.env,{SPRITEFORGE_DB:':memory:',SPRITEFORGE_PLUGINS:'',SPRITEFORGE_PYTHON_ANALYSIS:'0'})
const {list,tools}=await import('../../core/index.js')
const {studio}=await import('../../sdk.js')
const {testServer}=await import('../../scripts/test-server.js')
const server=await testServer(':memory:',['server.js'])
const sdk=studio({database:':memory:'})
const normal=x=>JSON.parse(JSON.stringify(x))
const registered=normal(list())
const cliList=execFileSync(process.execPath,['cli.js','list'],{encoding:'utf8'}).trim().split('\n')
const cliHelp=JSON.parse(execFileSync(process.execPath,['cli.js','help'],{encoding:'utf8',maxBuffer:16*1024*1024}))
const restList=await (await fetch(server.url+'/api/tools')).json()
assert.deepEqual(cliList,registered.map(x=>x.name))
assert.deepEqual(cliHelp,registered)
assert.deepEqual(restList,registered)
const rows=[]
try{
 const before=(await sdk.call('workspace.inspect')).version
 const restBefore=await (await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool:'workspace.inspect'})})).json()
 for(const d of registered){
  const invalid={__mcp_audit_unrecognized__:true}
  const resp=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool:d.name,args:invalid})})
  const body=await resp.json()
  assert.equal(resp.status,400,d.name);assert.equal(body.ok,false,d.name);assert.equal(body.tool,d.name)
  let sdkCode
  try{await sdk.call(d.name,invalid);assert.fail('SDK unexpectedly resolved '+d.name)}
  catch(e){sdkCode=e.code}
  assert.equal(sdkCode,body.error.code,d.name)
  const effect=tools.get(d.name).effect
  assert.equal(d.annotations.readOnlyHint,['read','preview'].includes(effect))
  assert.equal(d.annotations.destructiveHint,!['read','preview','external-read'].includes(effect))
  assert.equal(d.annotations.openWorldHint,['external','external-read','dispatch'].includes(effect))
  rows.push({name:d.name,cliListed:true,cliHelpExact:true,restDescriptorExact:true,restInvalidCode:body.error.code,sdkInvalidCode:sdkCode,annotationsMatchDeclaredEffect:true})
 }
 assert.equal((await sdk.call('workspace.inspect')).version,before)
 const restAfter=await (await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({tool:'workspace.inspect'})})).json()
 assert.equal(restAfter.version,restBefore.version)
 const summary={count:rows.length,fullDescriptorSha256:createHash('sha256').update(JSON.stringify(registered)).digest('hex'),cliHelpBytes:Buffer.byteLength(JSON.stringify(cliHelp)),restListBytes:Buffer.byteLength(JSON.stringify(restList)),allInvalidReject:true,readOnlyWorkspaceVersionPreserved:true}
 writeFileSync(join(out,'surface-parity-matrix.json'),JSON.stringify(rows,null,2)+'\n')
 writeFileSync(join(out,'surface-parity-summary.json'),JSON.stringify(summary,null,2)+'\n')
 console.log(JSON.stringify(summary,null,2))
}finally{sdk.close();await server.stop()}
