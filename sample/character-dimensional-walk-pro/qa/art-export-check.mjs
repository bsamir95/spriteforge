import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {studio} from '../../../sdk.js'
import {testServer} from '../../../scripts/test-server.js'
const short=process.argv.includes('--short'),read=n=>readFileSync(new URL((short?'../art/short-step/':'../art/')+n,import.meta.url)),proof=JSON.parse(read('walk-art-proof.json')),src=read('styled-walk.spriteforge'),sha=b=>createHash('sha256').update(b).digest('hex')
const tmp=mkdtempSync(join(tmpdir(),'sf-walk-art-')),db=join(tmp,'art.sqlite'),app=studio({database:db}),client=new Client({name:'native-walk-art-qa',version:'1'}),env={...process.env,SPRITEFORGE_DB:db};let server
try{
 assert.equal(sha(src),proof.projectHash)
 const imported=await app.call('project.import_file',{data:src.toString('base64')});assert.ok(imported.ok);const projectId=imported.result.id
 const args={projectId,assetId:proof.group.down,tags:['idle','walk'],columns:8},sdk=await app.call('character.export_direction_set',args);assert.ok(sdk.ok,sdk.error?.message)
 const z=unzipSync(Buffer.from(sdk.result.data,'base64')),meta=JSON.parse(Buffer.from(z['animations.json'])),prior=unzipSync(read('styled-walk-directional.zip'))
 assert.deepEqual(z['sheet.png'],prior['sheet.png']);assert.deepEqual(meta,JSON.parse(Buffer.from(prior['animations.json'])))
 assert.equal(meta.frames.length,36);assert.deepEqual(meta.cell,[32,32]);assert.equal(meta.directions.length,4)
 const compare=x=>{const a=unzipSync(Buffer.from(x.data,'base64'));assert.deepEqual(a['sheet.png'],z['sheet.png']);assert.deepEqual(JSON.parse(Buffer.from(a['animations.json'])),meta)}
 const cli=spawnSync(process.execPath,['cli.js','character.export_direction_set',JSON.stringify(args)],{env,encoding:'utf8',maxBuffer:5_000_000});assert.equal(cli.status,0,cli.stderr);compare(JSON.parse(cli.stdout).result)
 server=await testServer(db);const http=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:'character.export_direction_set',args})});assert.equal(http.status,200);compare((await http.json()).result)
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}));const {projectId:pid,...rest}=args,m=await client.callTool({name:'system.invoke',arguments:{tool:'character.export_direction_set',projectId:pid,args:rest}});assert.ok(m.structuredContent.ok);compare(m.structuredContent.result)
 assert.deepEqual(read('styled-walk.spriteforge'),src)
 const result={nativeCanvas:[32,32],directions:meta.directions,totalFrames:meta.frames.length,walkFrames:32,idleFrames:4,sdkCliRestMcpExact:true,sourceUnchanged:true,sha256:sha(z['sheet.png'])}
 console.log(result);writeFileSync(new URL(short?'art-export-short-proof.json':'art-export-proof.json',import.meta.url),JSON.stringify(result,null,2)+'\n')
}finally{await client.close();await server?.stop();app.close();rmSync(tmp,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
