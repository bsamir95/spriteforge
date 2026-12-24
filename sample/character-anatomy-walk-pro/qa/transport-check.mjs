import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {studio} from '../../../sdk.js'
import {testServer} from '../../../scripts/test-server.js'
const read=n=>readFileSync(process.argv[2]?join(resolve(process.argv[2]),n):new URL('../motion/'+n,import.meta.url)),proof=JSON.parse(read('proof.json')),source=read('worker-motion.spriteforge'),frozen=unzipSync(read('worker-directional.zip'))
const dir=mkdtempSync(join(tmpdir(),'sf-v3-transport-')),database=join(dir,'qa.sqlite'),sdk=studio({database}),client=new Client({name:'character-v3-transport',version:'1'}),env={...process.env,SPRITEFORGE_DB:database}
const sha=x=>createHash('sha256').update(x).digest('hex');let server
try{
 const p=(await sdk.call('project.import_file',{data:source.toString('base64')})).result.id,ver=(await sdk.call('workspace.inspect',{projectId:p})).version
 const req={projectId:p,assetId:proof.group.down,tags:proof.tags,columns:8},expected=(await sdk.call('character.export_direction_set',req)).result;
 const check=r=>{const z=unzipSync(Buffer.from(r.data,'base64'));assert.deepEqual(z['sheet.png'],frozen['sheet.png']);assert.deepEqual(JSON.parse(Buffer.from(z['animations.json'])),JSON.parse(Buffer.from(frozen['animations.json'])));assert.equal(r.metadata.frames.length,104)};check(expected)
 server=await testServer(database);await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
 const cli=spawnSync(process.execPath,['cli.js','character.export_direction_set',JSON.stringify(req)],{env,encoding:'utf8',maxBuffer:8_000_000});assert.equal(cli.status,0,cli.stderr);check(JSON.parse(cli.stdout).result)
 const res=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:'character.export_direction_set',args:req})});assert.equal(res.status,200);check((await res.json()).result)
 const {projectId,...args}=req,m=await client.callTool({name:'system.invoke',arguments:{tool:'character.export_direction_set',projectId,args}});assert.ok(m.structuredContent.ok);check(m.structuredContent.result)
 const pngArgs={projectId:p,assetId:proof.group.down,frame:5},png=(await sdk.call('render.preview',pngArgs)).result.data;assert.equal(sha(Buffer.from(png,'base64')),proof.reports.down.frames.find(f=>f.frame===5).hash)
 assert.equal((await sdk.call('workspace.inspect',{projectId:p})).version,ver);assert.deepEqual(read('worker-motion.spriteforge'),source)
 console.log(JSON.stringify({actualFixture:process.argv[2]??'character-anatomy-walk-pro/motion',transports:['SDK','CLI','REST','compact lean MCP'],nativeSheetSha:sha(frozen['sheet.png']),frames:104,clips:16,readOnly:true,sourceUnchanged:true},null,2))
}finally{await client.close();await server?.stop();sdk.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
