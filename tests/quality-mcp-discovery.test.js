import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
const frozen=JSON.parse(readFileSync(new URL('./fixtures/quality-mcp-discovery-8326359.json',import.meta.url)))
const protection=[['protected_regions.save','write'],['protected_regions.preview','read'],['protected_regions.list','read']]
const material=[['reference_style.preview','read'],['material_ramp.preview','read'],['reference_style.apply','write'],['material_ramp.apply','write']]
const routes=new Map([
 ...['protect selected region','protect selected pixels','seçilən sahəni qoru'].map(q=>[q,protection]),
 ...['change material tones','material tonlarını dəyiş'].map(q=>[q,material]),
])
test('actual compact lean MCP discovers protected selection and reviewed material edits in EN/AZ without unrelated rank changes or project writes',{timeout:120000},async()=>{
 const dir=mkdtempSync(join(tmpdir(),'sf-quality-discovery-')),db=join(dir,'qa.sqlite')
 const e=new Engine(db), c=new Client({name:'quality-discovery',version:'1'})
 try{
  const before=e.store.load('woodland')
  await c.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:db}}))
  assert.equal((await c.listTools()).tools.length,19)
  async function search(args){
   const r=await c.callTool({name:'system.search',arguments:args})
   assert.ok(!r.isError);assert.equal(r.content.length,1)
   const value=r.structuredContent.result, text=JSON.parse(r.content[0].text).result
   assert.deepEqual(text.tools.map(({name,effect})=>({name,effect})),value.tools.map(({name,effect})=>({name,effect})))
   assert.deepEqual(value,e.call('system.search',args).result)
   assert.ok(Buffer.byteLength(r.content[0].text)<4096,JSON.stringify({args,text:Buffer.byteLength(r.content[0].text),wire:Buffer.byteLength(JSON.stringify(r))}))
   return {tools:value.tools.map(t=>[t.name,t.effect]),value,bytes:Buffer.byteLength(JSON.stringify(r))}
  }
  for(const row of frozen.rows){
   const r=await search({query:row.query}),expected=routes.get(row.query)??row.tools
   assert.deepEqual(r.tools,expected,row.query)
   assert.equal(r.value.total,expected.length)
   if(routes.has(row.query))assert.ok(r.bytes<3100,row.query)
   else assert.equal(r.bytes,row.bytes,row.query)
   console.log(JSON.stringify({query:row.query,oldWire:row.bytes,newWire:r.bytes,top:r.tools[0]??null}))
  }
  for(const q of ['protect selected area','seçilmiş sahəni qoru','protect current selection'])assert.deepEqual((await search({query:q})).tools,protection)
  for(const q of ['change selected material tones','seçimdə material tonlarını dəyiş'])assert.deepEqual((await search({query:q})).tools,material.filter(x=>x[0].startsWith('material_ramp.')))
  assert.deepEqual((await search({query:'protect selected pixels',effect:'read'})).tools,protection.slice(1))
  const found=await search({query:'material tonlarını dəyiş',namespace:'material_ramp',effect:'write'})
  assert.deepEqual(found.tools,[material[3]])
  assert.deepEqual((await search({query:'change material tones',offset:2,limit:1})).tools,[material[2]])
  for(const [id,effect,required] of [['protected_regions.save','write','name'],['reference_style.apply','write','fingerprint'],['material_ramp.apply','write','fingerprint']]){
   const r=await c.callTool({name:'system.describe',arguments:{tool:id}})
   const txt=JSON.parse(r.content[0].text).result
   assert.equal(txt.name,id);assert.equal(txt.effect,effect);assert.ok((txt.required??txt.inputSchema.required).includes(required))
   if(id!=='protected_regions.save')assert.match(r.structuredContent.result.description,/preview fingerprint and project version/)
  }
  assert.deepEqual(e.store.load('woodland'),before)
 }finally{await c.close();e.store.db.close();rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50})}
})
