import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,readFileSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {testServer} from '../scripts/test-server.js'
import {decode} from '../core/raster.js'

const fixture=n=>readFileSync(new URL('../sample/reference-visible-surface/'+n,import.meta.url))
const read=s=>decode(Buffer.from(s,'base64'))
test('reviewed CC0 mangrove: 149 explicit colors, 384 exact mask texels, SDK/CLI/REST/MCP parity without project writes',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-mask-capacity-')),database=join(dir,'qa.sqlite')
 const e=new Engine(database),sdk=studio({database}),client=new Client({name:'mask-capacity-qa',version:'1'})
 const env={...process.env,SPRITEFORGE_DB:database},t='material_masks.preview'
 const call=(tool,a={})=>{const r=e.call(tool,a);assert.ok(r.ok,tool+': '+r.error?.message);return r}
 const snap=()=>structuredClone(e.store.load('woodland').p),ver=()=>call('workspace.inspect').version
 let server
 try{
  const original=fixture('mangrove2.png'),raw=decode(original),known=JSON.parse(fixture('organic-proof.json'))
  const colors=known.reviewedColors
  assert.equal(colors.length,149);assert.equal(new Set(colors).size,149)
  const a=call('image.import',{name:'QA reviewed CC0 mangrove',png:original.toString('base64')}).result.asset
  const before=call('render.preview',{assetId:a.id}).result.data,old=snap(),expectedVersion=ver()
  const canonical=read(before);assert.equal(canonical.w,raw.w);assert.equal(canonical.h,raw.h)
  for(let i=0;i<raw.data.length;i+=4){assert.equal(canonical.data[i+3],raw.data[i+3]);if(raw.data[i+3])assert.deepEqual(canonical.data.subarray(i,i+4),raw.data.subarray(i,i+4))}
  const args={assetId:a.id,layerIds:[a.layers[0].id],colors,combine:'replace',expectedVersion}
  const p=call(t,args).result,mask=read(p.mask),overlay=read(p.data),frozen=decode(fixture('mangrove-direct-256-mask.png'))
  assert.deepEqual(mask,frozen)
  const approved=new Set(colors);let selected=0
  for(let i=0;i<raw.data.length;i+=4){
   const [r,g,b,alpha]=raw.data.subarray(i,i+4),hit=alpha===255&&approved.has('#'+raw.data.subarray(i,i+3).toString('hex'))
   assert.equal(hit,alpha===255&&g>r&&r>b)
   assert.equal(mask.data.readUInt32BE(i),hit?0xffffffff:0)
   if(hit)selected++;else assert.deepEqual(overlay.data.subarray(i,i+4),canonical.data.subarray(i,i+4))
  }
  assert.equal(selected,384);assert.equal(p.selectedPixels,384);assert.equal(p.candidatePixels,384);assert.equal(p.protectedPixels,0)
  assert.match(p.fingerprint,/^[0-9a-f]{64}$/)
  assert.deepEqual(snap(),old);assert.equal(ver(),expectedVersion)
  server=await testServer(database)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env}))
  assert.deepEqual((await sdk.call(t,args)).result,p)
  const cli=spawnSync(process.execPath,['cli.js',t,JSON.stringify(args)],{env,encoding:'utf8',maxBuffer:8_000_000})
  assert.equal(cli.status,0,cli.stderr||cli.stdout);assert.deepEqual(JSON.parse(cli.stdout).result,p)
  const resp=await fetch(server.url+'/api/call',{method:'POST',headers:{'content-type':'application/json',connection:'close'},body:JSON.stringify({tool:t,args})})
  assert.equal(resp.status,200);assert.deepEqual((await resp.json()).result,p)
  const {expectedVersion:v,...rest}=args,mcp=await client.callTool({name:'system.invoke',arguments:{tool:t,args:rest,expectedVersion:v}})
  assert.equal(mcp.structuredContent.ok,true,JSON.stringify(mcp.structuredContent.error))
  const images=mcp.content.filter(c=>c.type==='image').map(c=>c.data),result=mcp.structuredContent.result
  assert.equal(images.length,2);assert.deepEqual(new Set(images),new Set([p.data,p.mask]))
  assert.equal(result.data,undefined);assert.equal(result.mask,undefined)
  assert.deepEqual({...result,data:p.data,mask:p.mask},p)
  assert.ok(!mcp.content.filter(c=>c.type==='text').some(c=>images.some(i=>c.text.includes(i.slice(0,140)))))
  assert.deepEqual(snap(),old);assert.equal(ver(),expectedVersion)
  assert.equal(call('render.preview',{assetId:a.id}).result.data,before)
 }finally{await client.close();await server?.stop();await sdk.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})
