// Actual native four-view export parity for each tile footprint. No animation
// quality claim: these exports are the neutral authoring source.
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {studio} from '../../../sdk.js'
import {testServer} from '../../../scripts/test-server.js'
const dir=new URL('../',import.meta.url),read=n=>readFileSync(new URL(n,dir)),rig=JSON.parse(read('qa/native-rig-proof.json')),sha=b=>createHash('sha256').update(b).digest('hex'),out=[]
for(const profile of rig.profiles){const tmp=mkdtempSync(join(tmpdir(),'sf-balanced-parity-')),db=join(tmp,'profile.sqlite'),app=studio({database:db}),client=new Client({name:'native-balanced-profile',version:'1'}),env={...process.env,SPRITEFORGE_DB:db};let server
 try{const data=read(profile.projectFile),r=await app.call('project.import_file',{data:data.toString('base64')});assert.ok(r.ok);const projectId=r.result.id,assetId=profile.group.dressed.set.down,asset=(await app.call('asset.inspect',{projectId,assetId})).result.asset,tag=asset.frames[0].tag||'Idle',args={projectId,assetId,tags:[tag],columns:1};const result=await app.call('character.export_direction_set',args);assert.ok(result.ok,result.error?.message);const expected=result.result,z=unzipSync(Buffer.from(expected.data,'base64'));assert.deepEqual(expected.metadata.cell,profile.canvas);assert.equal(expected.metadata.frames.length,4);
 const compare=x=>{const a=unzipSync(Buffer.from(x.data,'base64'));assert.deepEqual(a['sheet.png'],z['sheet.png']);assert.deepEqual(JSON.parse(Buffer.from(a['animations.json'])),JSON.parse(Buffer.from(z['animations.json'])))}
 const cli=spawnSync(process.execPath,['cli.js','character.export_direction_set',JSON.stringify(args)],{env,encoding:'utf8',maxBuffer:5_000_000});assert.equal(cli.status,0,cli.stderr);compare(JSON.parse(cli.stdout).result)
 server=await testServer(db);const http=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:'character.export_direction_set',args})});assert.equal(http.status,200);compare((await http.json()).result)
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}));const {projectId:pid,...mcpArgs}=args,m=await client.callTool({name:'system.invoke',arguments:{tool:'character.export_direction_set',projectId:pid,args:mcpArgs}});assert.ok(m.structuredContent.ok);compare(m.structuredContent.result);assert.deepEqual(read(profile.projectFile),data)
 out.push({id:profile.id,canvas:profile.canvas,frames:4,anchor:profile.anchor,sha256:sha(z['sheet.png']),sdkCliRestMcpExact:true,sourceUnchanged:true})
 }finally{await client.close();await server?.stop();app.close();rmSync(tmp,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
}
console.log(JSON.stringify(out,null,2))
