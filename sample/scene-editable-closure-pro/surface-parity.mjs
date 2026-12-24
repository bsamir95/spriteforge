import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdtempSync,rmSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {studio} from '../../sdk.js'
import {testServer} from '../../scripts/test-server.js'
const [file,rootArg,outArg]=process.argv.slice(2);assert.ok(file&&rootArg&&outArg,'PORTABLE ROOT_ID OUT')
const out=resolve(outArg);mkdirSync(out,{recursive:true})
const bytes=readFileSync(file),archive=JSON.parse(bytes),sha=b=>createHash('sha256').update(b).digest('hex')
assert.ok(archive.project.assets[rootArg])
const tmp=mkdtempSync(join(tmpdir(),'sf-editable-selection-parity-')),db=join(tmp,'db.sqlite'),app=studio({database:db}),env={...process.env,SPRITEFORGE_DB:db}
const client=new Client({name:'editable-selection-parity',version:'1'});let server
try{
 const imported=await app.call('project.import_file',{data:bytes.toString('base64')});assert.ok(imported.ok,imported.error?.message);const projectId=imported.result.id
 const go=(tool,args={})=>app.call(tool,{projectId,...args})
 const version=(await go('workspace.inspect')).version,full=(await go('project.export_file')).result
 server=await testServer(db);await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env,maxBufferSize:32*1024*1024}))
 const surfaces=[
  ['SDK',go],
  ['CLI',async(tool,args)=>{const p=spawnSync(process.execPath,['cli.js',tool,JSON.stringify({projectId,...args})],{env,encoding:'utf8',maxBuffer:64_000_000,timeout:90000});assert.ok(p.status===0||p.status===1,p.stderr);return JSON.parse(p.stdout)}],
  ['REST',async(tool,args)=>(await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool,args:{projectId,...args}})})).json()],
  ['MCP compact lean',async(tool,args)=>{const r=await client.callTool({name:'system.invoke',arguments:{tool,projectId,args}});const out=r.structuredContent;if(out.ok){const content=r.content.filter(x=>x.type==='text');assert.equal(content.length,1);assert.ok(content[0].text.length<4096,'lean text must not duplicate archive');const summary=JSON.parse(content[0].text).result.selection;assert.equal(summary.retainedCount,out.result.selection.retainedCount);assert.equal(summary.portableBytes,out.result.selection.portableBytes)}return out}]
 ]
 let baseline;const rows=[]
 for(const [surface,call]of surfaces){
   const res=await call('project.export_file',{assetIds:[rootArg]});assert.ok(res.ok,surface+': '+res.error?.message)
   const data=Buffer.from(res.result.data,'base64'),selection=res.result.selection;assert.ok(selection)
   const meta=JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(res.result).filter(([k])=>k!=='data'))))
   if(!baseline)baseline={data,meta,selection};else{assert.deepEqual(data,baseline.data,surface+' archive differs');assert.deepEqual(meta,baseline.meta,surface+' selection metadata differs')}
   rows.push({surface,sha256:sha(data),bytes:data.length,retained:selection.retainedCount})
 }
 const compact=JSON.parse(baseline.data);assert.equal(Object.keys(compact.project.assets).length,baseline.selection.retainedCount);assert.ok(compact.project.assets[rootArg])
 const reopened=await app.call('project.import_file',{data:baseline.data.toString('base64')})
 assert.ok(reopened.ok)
 assert.equal((await app.call('asset.inspect',{projectId:reopened.result.id,assetId:rootArg})).result.asset.id,rootArg)
 assert.equal((await go('workspace.inspect')).version,version)
 assert.deepEqual((await go('project.export_file')).result,full,'full source export changed')
 assert.deepEqual(readFileSync(file),bytes)
 writeFileSync(join(out,'surface-parity.json'),JSON.stringify({sourceHash:sha(bytes),projectId,rootId:rootArg,selection:baseline.selection,allExact:true,mcpClientBufferBytes:32*1024*1024,defaultMcpSdkBufferBytes:10*1024*1024,sourceFullExportUnchanged:true,readOnly:true,reopened:true,surfaces:rows},null,2)+'\n')
 console.log('PASS: 4 surfaces exact, selection '+baseline.selection.retainedCount+' assets, '+baseline.data.length+' bytes; full original unchanged')
}finally{await client.close();await server?.stop();app.close();rmSync(tmp,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
