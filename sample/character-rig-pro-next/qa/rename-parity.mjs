// Exact real linked-8 native rig rename parity through actual public surfaces.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdtempSync,rmSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {studio} from '../../../sdk.js'
import {testServer} from '../../../scripts/test-server.js'
import {unzipSync} from 'fflate'
const p=resolve('sample/character-archetype-pro/knight'),out=resolve('sample/character-rig-pro-next/qa')
mkdirSync(out,{recursive:true});const bytes=readFileSync(join(p,'knight.spriteforge')),master=JSON.parse(readFileSync(join(p,'knight-proof.json'))).group,assetId=master.down
const tmp=mkdtempSync(join(tmpdir(),'sf-rename-parity-')),db=join(tmp,'db.sqlite'),app=studio({database:db}),env={...process.env,SPRITEFORGE_DB:db}
const client=new Client({name:'rig-rename-parity',version:'1'});let server
try{
 const imported=await app.call('project.import_file',{data:bytes.toString('base64')});assert.ok(imported.ok,imported.error?.message);const projectId=imported.result.id
 const go=async(t,args={})=>{const r=await app.call(t,{projectId,...args});assert.ok(r.ok,t+': '+r.error?.message);return r}
 const version=async()=>(await go('workspace.inspect')).version
 const snapshot=async()=>Object.fromEntries(await Promise.all(Object.entries(master).map(async([d,id])=>[d,(await go('asset.inspect',{assetId:id})).result.asset])))
 const exported=async()=>unzipSync(Buffer.from((await go('character.export_direction_set',{assetId,tags:['idle','walk'],columns:8})).result.data,'base64'))
 const original=await snapshot(),board=await exported()
 const schema={assetId,boneId:'head',newBoneId:'custom_head',linkedSet:true}
 const verify=async()=>{
  const current=await snapshot()
  for(const [d,a] of Object.entries(current)){
   assert.ok(a.skeleton.bones.some(b=>b.id==='custom_head'));assert.ok(!a.skeleton.bones.some(b=>b.id==='head'))
   assert.deepEqual(a.frames.map(x=>({tag:x.tag,duration:x.duration,event:x.event})),original[d].frames.map(x=>({tag:x.tag,duration:x.duration,event:x.event})))
  }
  const actual=await exported();assert.deepEqual(actual['sheet.png'],board['sheet.png']);assert.deepEqual(JSON.parse(Buffer.from(actual['animations.json'])),JSON.parse(Buffer.from(board['animations.json'])))
 }
 server=await testServer(db);await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
 const calls=[
  ['SDK',async args=>app.call('skeleton.rename_bone',args)],
  ['CLI',async args=>{const p=spawnSync(process.execPath,['cli.js','skeleton.rename_bone',JSON.stringify(args)],{env,encoding:'utf8',maxBuffer:2_000_000});assert.equal(p.status,0,p.stderr);return JSON.parse(p.stdout)}],
  ['REST',async args=>(await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:'skeleton.rename_bone',args})})).json()],
  ['MCP compact lean',async({projectId,expectedVersion,...args})=>(await client.callTool({name:'system.invoke',arguments:{tool:'skeleton.rename_bone',projectId,expectedVersion,args}})).structuredContent],
 ]
 const result=[]
 for(const [name,call] of calls){
  const v=await version(),res=await call({projectId,...schema,expectedVersion:v});assert.ok(res.ok,name+': '+res.error?.message);assert.equal(await version(),v+1);await verify()
  await go('history.undo');assert.deepEqual(await snapshot(),original);assert.deepEqual((await exported())['sheet.png'],board['sheet.png'])
  result.push({surface:name,linkedViews:8,frames:72,oneCommit:true,undoExact:true,pngAndMetadataExact:true})
 }
 assert.deepEqual(readFileSync(join(p,'knight.spriteforge')),bytes)
 writeFileSync(join(out,'rename-parity.json'),JSON.stringify(result,null,2)+'\n');console.log(result)
}finally{await client.close();await server?.stop();app.close();rmSync(tmp,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
