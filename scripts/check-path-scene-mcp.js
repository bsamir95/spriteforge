import assert from 'node:assert/strict'
import {readFile,mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {studio} from '../sdk.js'
const dir=resolve(process.argv[2]??'output/pilot11-path-scene')
const proof=JSON.parse(await readFile(join(dir,'scene-proof.json'),'utf8'))
const tmp=await mkdtemp(join(tmpdir(),'sf-path-scene-'));const database=join(tmp,'test.sqlite')
const app=studio({database});const client=new Client({name:'spriteforge-native-scene-overlay',version:'1'})
try{
 const projectId=(await app.call('project.import_file',{data:(await readFile(join(dir,'alder-glade.spriteforge'))).toString('base64')})).result.id
 const args={projectId,assetId:proof.sceneId}
 const expected=(await app.call('scene.stage.preview',args)).result
 const expectedExport=(await app.call('scene.stage.export',{...args,target:'phaser'})).result
 const env={...process.env,SPRITEFORGE_DB:database}
 const cli=spawnSync(process.execPath,['cli.js','scene.stage.preview','-'],{input:JSON.stringify(args),encoding:'utf8',maxBuffer:16*1024*1024,env})
 assert.equal(cli.status,0,cli.stderr);const parsed=JSON.parse(cli.stdout);assert.ok(parsed.ok);assert.deepEqual(parsed.result,expected)
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
 const call=async(tool,{projectId,...args})=>{
  const r=await client.callTool({name:'system.invoke',arguments:{projectId,tool,args}})
  assert.ok(!r.isError&&r.structuredContent?.ok,JSON.stringify(r.structuredContent?.error))
  return {result:r.structuredContent.result,image:r.content.find(v=>v.type==='image')?.data}
 }
 const actual=await call('scene.stage.preview',args)
 assert.equal(actual.image??actual.result.data,expected.data);assert.deepEqual(actual.result.scene,expected.scene)
 const exported=await call('scene.stage.export',{...args,target:'phaser'})
 assert.equal(exported.result.data,expectedExport.data)
 console.log('SDK, CLI and compact/lean MCP: same stored native scene, RGBA preview and Phaser ZIP byte-exact.')
}finally{await client.close();app.close();await rm(tmp,{recursive:true,force:true})}
