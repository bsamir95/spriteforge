import assert from 'node:assert/strict'
import {readFile,mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {studio} from '../sdk.js'
import {unzipSync} from 'fflate'
const dir=resolve(process.argv[2]??'sample/asset-production-pro/pilot10-quiet-materials')
const recipe=JSON.parse(await readFile(join(dir,'route.json'),'utf8'))
const source=stem=>Promise.all(['a','b','c'].map(async k=>(await readFile(join(dir,stem+'-'+k+'.png'))).toString('base64')))
const [front,back]=await Promise.all([source('quiet-track'),source('quiet-meadow')])
const baseTiles={foregroundPng:front[0],backgroundPng:back[0],foregroundVariantPngs:front.slice(1),backgroundVariantPngs:back.slice(1)}
const args={recipe,baseTiles}
const app=studio({database:':memory:'})
const temp=await mkdtemp(join(tmpdir(),'spriteforge-curved-path-'))
const client=new Client({name:'spriteforge-native-curve',version:'1'})
try{
 const expected=(await app.call('terrain.path.preview',args)).result
 const cli=spawnSync(process.execPath,['cli.js','terrain.path.preview','-'],{input:JSON.stringify(args),encoding:'utf8',maxBuffer:16*1024*1024,env:{...process.env,SPRITEFORGE_DB:join(temp,'cli.sqlite')}})
 assert.equal(cli.status,0,cli.stderr);const got=JSON.parse(cli.stdout);assert.ok(got.ok)
 assert.deepEqual(got.result,expected)
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:join(temp,'mcp.sqlite')}}))
 async function call(tool,args={}){
  const r=await client.callTool({name:'system.invoke',arguments:{tool,args}})
  assert.ok(!r.isError&&r.structuredContent?.ok,JSON.stringify(r.structuredContent?.error))
  return {result:r.structuredContent.result,image:r.content.find(v=>v.type==='image')?.data}
 }
 const actual=await call('terrain.path.preview',args)
 assert.equal(actual.image??actual.result.data,expected.data)
 assert.deepEqual(actual.result.recipe,expected.recipe)
 assert.deepEqual(actual.result.validation,expected.validation)
 assert.deepEqual(actual.result.metadata,expected.metadata)
 const saved=await call('terrain.path.save',{...args,name:'Native curved path from MCP'})
 const aid=saved.result.assetId??saved.result.asset?.id
 const replay=await call('terrain.path.preview',{assetId:aid})
 assert.equal(replay.image??replay.result.data,expected.data)
 const exported=await call('terrain.path.export',{assetId:aid})
 const actualFiles=unzipSync(Buffer.from(exported.result.data,'base64'))
 const expectedExport=(await app.call('terrain.path.export',args)).result
 const expectedFiles=unzipSync(Buffer.from(expectedExport.data,'base64'))
 for(const key of ['ground.png','path.png','composite.png','path.json'])assert.deepEqual(Buffer.from(actualFiles[key]),Buffer.from(expectedFiles[key]))
 console.log('SDK, CLI, compact/lean MCP: exact original native curve, pinned source, geometry, RGBA layers, ZIP.')
}finally{await client.close();app.close();await rm(temp,{recursive:true,force:true})}
