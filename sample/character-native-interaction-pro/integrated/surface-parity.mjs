import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdtempSync,rmSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {studio} from '../../../sdk.js'
import {testServer} from '../../../scripts/test-server.js'
const [file,proofFile,outArg]=process.argv.slice(2);assert.ok(file&&proofFile&&outArg)
const out=resolve(outArg);mkdirSync(out,{recursive:true})
const bytes=readFileSync(file),proof=JSON.parse(readFileSync(proofFile)),sha=b=>createHash('sha256').update(b).digest('hex')
assert.equal(sha(bytes),proof.projectHash)
const tmp=mkdtempSync(join(tmpdir(),'native-interaction-parity-')),db=join(tmp,'db.sqlite'),app=studio({database:db}),env={...process.env,SPRITEFORGE_DB:db}
const client=new Client({name:'native-interaction-parity',version:'1'});let server
try{
 const imported=await app.call('project.import_file',{data:bytes.toString('base64')});assert.ok(imported.ok,imported.error?.message);const projectId=imported.result.id
 const go=(t,args={})=>app.call(t,{projectId,...args})
 const version=(await go('workspace.inspect')).version
 const requests=[['export.engine',{engine:'godot',ids:Object.values(proof.group)}],['export.engine',{engine:'phaser',ids:Object.values(proof.group)}],['character.export_direction_set',{assetId:proof.group.down,tags:['idle','walk','run'],columns:8}]]
 server=await testServer(db);await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
 const surfaces=[
  ['SDK',go],
  ['CLI',async(t,args)=>{const p=spawnSync(process.execPath,['cli.js',t,JSON.stringify({projectId,...args})],{env,encoding:'utf8',maxBuffer:24_000_000,timeout:60000});assert.ok(p.status===0||p.status===1,p.stderr);return JSON.parse(p.stdout)}],
  ['REST',async(t,args)=>(await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:t,args:{projectId,...args}})})).json()],
  ['MCP compact lean',async(t,args)=>(await client.callTool({name:'system.invoke',arguments:{tool:t,projectId,args}})).structuredContent]
 ]
 const report=[]
 for(const [t,args] of requests){let baseline;const rows=[]
  for(const [surface,call] of surfaces){const r=await call(t,args);assert.ok(r.ok,surface+': '+r.error?.message);assert.ok(r.result.data);const bin=Buffer.from(r.result.data,'base64');const meta=JSON.parse(JSON.stringify(Object.fromEntries(Object.entries(r.result).filter(([k])=>k!=='data'))));if(!baseline)baseline={bin,meta};else{assert.deepEqual(bin,baseline.bin,surface+' archive bytes');assert.deepEqual(meta,baseline.meta,surface+' metadata')};rows.push({surface,sha256:sha(bin),byteCount:bin.length})}
  report.push({tool:t,target:args.engine??'locomotion',surfaces:rows,exact:true})
 }
 const partial=Object.entries(proof.available).filter(([tag,dirs])=>dirs.length>0&&dirs.length<8).map(([tag])=>tag)
 const rejected=[]
 for(const tag of partial){
  for(const [surface,call]of surfaces){
   let r;try{r=await call('character.export_direction_set',{assetId:proof.group.down,tags:[tag]})}catch(err){assert.equal(surface,'SDK');assert.equal(err.code,'INVALID_ARGUMENT');r={ok:false,error:{message:err.message}}}
   assert.equal(r.ok,false,surface+' falsely invented missing directions for '+tag);assert.match(r.error.message,/Missing/);rejected.push({surface,tag})
  }
 }
 assert.equal((await go('workspace.inspect')).version,version);assert.deepEqual(readFileSync(file),bytes)
 writeFileSync(join(out,'surface-parity.json'),JSON.stringify({sourceHash:sha(bytes),readOnly:true,results:report,partialDirectionRejected:rejected},null,2)+'\n')
 console.log('PASS 4 surfaces: both engine animation packs, locomotion exact; '+rejected.length+' partial direction refusals')
}finally{await client.close();await server?.stop();app.close();rmSync(tmp,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
