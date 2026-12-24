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
const [file,outArg,mode='carry']=process.argv.slice(2);assert.ok(['carry','field'].includes(mode));assert.ok(file&&outArg);const out=resolve(outArg);mkdirSync(out,{recursive:true})
const bytes=readFileSync(file),archive=JSON.parse(bytes),saved=Object.values(archive.project.assets).find(a=>a.sceneStage?.player?.[mode]);assert.ok(saved)
const tmp=mkdtempSync(join(tmpdir(),'sf-carry-parity-')),db=join(tmp,'db.sqlite'),app=studio({database:db}),env={...process.env,SPRITEFORGE_DB:db}
const client=new Client({name:'carry-surface-parity',version:'1'});let server
const sha=b=>createHash('sha256').update(b).digest('hex')
try {
 const imported=await app.call('project.import_file',{data:bytes.toString('base64')});assert.ok(imported.ok,imported.error?.message);const projectId=imported.result.id
 const go=async(t,args={})=>{const r=await app.call(t,{projectId,...args});assert.ok(r.ok,t+': '+r.error?.message);return r}
 const version=(await go('workspace.inspect')).version
 const requests=[['scene.stage.preview',{assetId:saved.id}],['scene.stage.export',{assetId:saved.id,target:'godot'}],['scene.stage.export',{assetId:saved.id,target:'phaser'}]]
 server=await testServer(db);await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
 const surfaces=[['SDK',async(t,args)=>app.call(t,{projectId,...args})],['CLI',async(t,args)=>{const p=spawnSync(process.execPath,['cli.js',t,JSON.stringify({projectId,...args})],{env,encoding:'utf8',maxBuffer:16_000_000});assert.equal(p.status,0,p.stderr);return JSON.parse(p.stdout)}],['REST',async(t,args)=>(await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:t,args:{projectId,...args}})})).json()],['MCP compact lean',async(t,args)=>{const m=await client.callTool({name:'system.invoke',arguments:{tool:t,projectId,args}}),r=m.structuredContent;if(t==='scene.stage.preview'){const images=m.content.filter(v=>v.type==='image');assert.equal(images.length,1);assert.equal(r.result.data,undefined);assert.ok(!m.content.filter(v=>v.type==='text').some(v=>v.text.includes('iVBORw0KGgo')));return {...r,result:{...r.result,data:images[0].data}}}return r}]]
 const report=[]
 for(const [t,args] of requests){const rows=[];let baseline
  for(const [surface,call] of surfaces){const res=await call(t,args);assert.ok(res.ok,surface+': '+res.error?.message);const r=res.result;assert.ok(r.data);const bin=Buffer.from(r.data,'base64');const metadata=Object.fromEntries(Object.entries(r).filter(([key])=>key!=='data'));if(!baseline)baseline={bin,metadata};else{assert.deepEqual(bin,baseline.bin,surface+' '+t+' pixels/zip');assert.deepEqual(metadata,baseline.metadata)}rows.push({surface,sha256:sha(bin),byteCount:bin.length})}
  report.push({tool:t,target:args.target??null,surfaces:rows,exact:true})
 }
 assert.equal((await go('workspace.inspect')).version,version);assert.deepEqual(readFileSync(file),bytes)
 writeFileSync(join(out,'surface-parity.json'),JSON.stringify({sourceHash:sha(bytes),readOnly:true,results:report},null,2)+'\n');console.log('PASS all 4 surfaces: preview and both engine exports exact')
}finally{await client.close();await server?.stop();app.close();rmSync(tmp,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
