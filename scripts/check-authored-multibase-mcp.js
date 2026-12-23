import assert from 'node:assert/strict'
import {readFile,mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {studio} from '../sdk.js'
import {unzipSync} from 'fflate'

const organic=process.argv.includes('--organic')
const dir=resolve(process.argv.slice(2).find(a=>a!=='--organic')??(organic?'sample/asset-production-pro/pilot9-forest-materials':'sample/asset-production-pro/pilot8-terrain-variants'))
const get=async path=>(await readFile(path)).toString('base64')
let baseTiles
if(organic){
 const m=JSON.parse(await readFile(join(dir,'forest-manifest.json')))
 const boundary=JSON.parse(await readFile(join(dir,'boundary-settings.json'))).forest
 const source=role=>Promise.all(m.materials[role].map(n=>get(join(dir,n+'.png'))))
 const [front,back]=await Promise.all([source('foreground'),source('background')])
 baseTiles={foregroundPng:front[0],backgroundPng:back[0],foregroundVariantPngs:front.slice(1),backgroundVariantPngs:back.slice(1),variants:true,boundary}
}else{
 const config=JSON.parse(await readFile(join(dir,'variants.json')))
 const base=resolve('sample/asset-production-pro/pilot7-terrain')
 baseTiles={foregroundPng:await get(join(base,'desert-flagstone.png')),
  backgroundPng:await get(join(base,'desert-sand.png')),
  foregroundVariantPngs:await Promise.all(config.foreground.map(n=>get(join(dir,n+'.png')))),
  backgroundVariantPngs:await Promise.all(config.background.map(n=>get(join(dir,n+'.png')))),variants:true}
}
const args={baseTiles,grid:Array.from({length:18},(_,y)=>y>3&&y<14?'00011111111111111000':'0'.repeat(20))}
const app=studio({database:':memory:'})
const tmp=await mkdtemp(join(tmpdir(),'spriteforge-multi-textures-'))
const client=new Client({name:'authored-multibase-smoke',version:'1'})
try{
 const expected=(await app.call('tileset.preview',args)).result
 const cli=spawnSync(process.execPath,['cli.js','tileset.preview','-'],{
  input:JSON.stringify(args),encoding:'utf8',maxBuffer:16*1024*1024,env:{...process.env,SPRITEFORGE_DB:join(tmp,'cli.sqlite')}
 })
 assert.equal(cli.status,0,cli.stderr)
 const output=JSON.parse(cli.stdout);assert.ok(output.ok)
 assert.deepEqual(output.result,expected)
 await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],
  env:{...process.env,SPRITEFORGE_DB:join(tmp,'mcp.sqlite')}}))
 async function call(tool,args={}){
  const r=await client.callTool({name:'system.invoke',arguments:{tool,args}})
  assert.ok(!r.isError&&r.structuredContent?.ok,JSON.stringify(r.structuredContent?.error))
  return {result:r.structuredContent.result,image:r.content.find(v=>v.type==='image')?.data}
 }
 const actual=await call('tileset.preview',args)
 assert.equal(actual.image??actual.result.data,expected.data)
 assert.deepEqual(actual.result.tileset,expected.tileset)
 assert.deepEqual(actual.result.map,expected.map)
 assert.deepEqual(actual.result.validation,expected.validation)
 const saved=await call('tileset.save',{...args,name:'Native authored terrain alternatives'})
 const exportResult=await call('tileset.export',{assetId:saved.result.assetId})
 const files=unzipSync(Buffer.from(exportResult.result.data,'base64'))
 assert.deepEqual(Buffer.from(files['preview.png']),Buffer.from(expected.data,'base64'))
 assert.deepEqual(JSON.parse(Buffer.from(files['tileset.json'])),expected.tileset)
 assert.deepEqual(JSON.parse(Buffer.from(files['map.json'])),expected.map)
 if(organic){
  async function sdk(tool,args){return (await app.call(tool,args)).result}
  const local=await sdk('tileset.save',args)
  const paint={points:[[2,2],[3,2]],continuous:true,terrain:1,radius:2}
  for(const stroke of [paint,{points:[[1,1]],terrain:0,mode:'fill'}]){
   await sdk('tilemap.paint',{assetId:local.assetId,...stroke})
   await call('tilemap.paint',{assetId:saved.result.assetId,...stroke})
   const native=await sdk('tileset.preview',{assetId:local.assetId})
   const m=await call('tileset.preview',{assetId:saved.result.assetId})
   assert.equal(m.image??m.result.data,native.data)
   assert.deepEqual(m.result.tileset,native.tileset)
   assert.deepEqual(m.result.map,native.map)
  }
 }
 console.log('SDK, CLI and compact/lean MCP: exact original native terrain PNG, map, atlas metadata, seam validation and ZIP.'+(organic?' Organic contours and shared radius/fill brush verified.':''))
} finally {
 await client.close();app.close();await rm(tmp,{recursive:true,force:true})
}
