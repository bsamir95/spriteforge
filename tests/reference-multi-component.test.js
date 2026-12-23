import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {bitmap,blit,decode,get,png,region} from '../core/raster.js'
import {marketCart} from './fixtures/reference-multi-prop.js'

const chosen=[
 {name:'Canopy fabric and trim',regionIds:['region-586','region-457']},
 {name:'Timber panel',regionIds:['region-1548']},
 {name:'Wheel rims',regionIds:['region-2735','region-2705','region-2863','region-2833']}
]
const decode64=s=>decode(Buffer.from(s,'base64'))
function start(t,database=':memory:'){
 const e=new Engine(database);t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const art=marketCart(),a=call('image.import',{name:'Apothecary cart',png:png(art).toString('base64')}).result.asset
 const input={assetId:a.id,layerId:a.layers[0].id,mode:'color-family'}
 function packet(parts=chosen){
  const p=call('material_regions.analysis_packet',input)
  return {...input,packetFingerprint:p.result.fingerprint,parts,expectedVersion:p.version}
 }
 const select=(x,y,width=1,height=1)=>call('selection.create_mask',{assetId:a.id,mode:'rectangle',x,y,width,height})
 return {e,call,art,a,input,packet,select}
}
test('reviewed 3-part extraction makes one exact editable copy, preserves unknown residual, protection and one Undo',t=>{
 const {e,call,a,art,input,packet,select}=start(t)
 select(25,49);const protection=call('protected_regions.save',{assetId:a.id,name:'Keep axle'}).result.regions
 select(6,8,4,4)
 const source=call('asset.inspect',{assetId:a.id}).result,opts=packet()
 const before=call('render.preview',{assetId:a.id}).result.data
 const review=call('reference_component.multi_preview',opts)
 assert.equal(review.version,opts.expectedVersion)
 assert.equal(call('workspace.inspect').version,opts.expectedVersion)
 assert.deepEqual(review.result.parts.map(p=>p.name),chosen.map(p=>p.name))
 assert.ok(review.result.residualPixels>0)
 assert.equal(review.result.layout.cells.length,5)
 const sheet=decode64(review.result.data)
 const tiles=review.result.layout.cells.map(c=>region(sheet,c.x,c.y,c.width,c.height))
 assert.deepEqual(tiles[0].data,art.data)
 const rebuilt=bitmap(art.w,art.h)
 for(const image of tiles.slice(1))blit(rebuilt,image)
 assert.deepEqual(rebuilt.data,art.data)
 for(let y=0;y<art.h;y++)for(let x=0;x<art.w;x++)
   assert.ok(tiles.slice(1).filter(p=>get(p,x,y)[3]).length<=1)
 const added=call('reference_component.multi_apply',{...opts,fingerprint:review.result.fingerprint})
 assert.equal(added.version,review.version+1)
 assert.notEqual(added.result.assetId,a.id)
 const copyId=added.result.assetId
 assert.equal(added.result.asset.layers.length,4)
 assert.equal(call('render.preview',{assetId:copyId}).result.data,before)
 assert.deepEqual(call('asset.inspect',{assetId:a.id}).result,source)
 assert.deepEqual(call('protected_regions.list',{assetId:copyId}).result.regions,protection)
 assert.equal(call('render.preview',{assetId:copyId,layerId:input.layerId}).result.data,png(tiles[1]).toString('base64'))
 for(const [i,p] of added.result.parts.entries()){
   assert.equal(call('render.preview',{assetId:copyId,layerId:p.layerId}).result.data,png(tiles[i+2]).toString('base64'))
 }
 assert.deepEqual(e.store.load('woodland').p.assets[copyId].frames[0].overrides,{})
 call('history.undo')
 assert.equal(e.call('asset.inspect',{assetId:copyId}).ok,false)
 assert.deepEqual(call('asset.inspect',{assetId:a.id}).result,source)
})
test('editable archive round-trip keeps separate parts and subsequent edits do not alter source or siblings',t=>{
 const {e,call,a,packet}=start(t)
 const opts=packet(),review=call('reference_component.multi_preview',opts)
 const added=call('reference_component.multi_apply',{...opts,fingerprint:review.result.fingerprint}).result
 const zip=call('editable_asset.export',{assetId:added.assetId})
 const p=call('editable_asset.preview',{data:zip.result.data})
 const restored=call('editable_asset.restore',{data:zip.result.data,fingerprint:p.result.fingerprint,expectedVersion:p.version}).result
 assert.equal(restored.asset.layers.length,4)
 assert.equal(call('render.preview',{assetId:restored.assetId}).result.data,call('render.preview',{assetId:a.id}).result.data)
 const prior=restored.asset.layers.map(l=>call('render.preview',{assetId:restored.assetId,layerId:l.id}).result.data)
 const roof=restored.asset.layers[1]
 call('draw.stroke',{assetId:restored.assetId,layerId:roof.id,kind:'rectangle',filled:true,color:'#77aabb',points:[[12,10],[13,10]]})
 const after=restored.asset.layers.map(l=>call('render.preview',{assetId:restored.assetId,layerId:l.id}).result.data)
 assert.notEqual(after[1],prior[1])
 assert.deepEqual(after.filter((_,i)=>i!==1),prior.filter((_,i)=>i!==1))
 assert.equal(call('render.preview',{assetId:a.id}).result.data,p.result.data)
})
test('invalid groups, stale packet or names, protection/overlap and entire extraction fail atomically',t=>{
 const {e,call,a,input,packet,select}=start(t)
 const opts=packet(),preview=call('reference_component.multi_preview',opts)
 const checkReject=(tool,args,pattern)=>assert.match(e.call(tool,args).error.message,pattern)
 const bad=[[[chosen[0],chosen[0]],/unique/],[[chosen[0],{...chosen[1],regionIds:[chosen[0].regionIds[0]]}],/once/],
  [[chosen[0],{...chosen[1],regionIds:['region-99999']}],/reviewed packet/]]
 for(const [parts,pattern] of bad)checkReject('reference_component.multi_preview',{...opts,parts},pattern)
 checkReject('reference_component.multi_preview',{...opts,packetFingerprint:'0'.repeat(64)},/packet changed/)
 checkReject('reference_component.multi_apply',{...opts,fingerprint:preview.result.fingerprint,parts:[{...chosen[0],name:'Changed'},...chosen.slice(1)]},/review changed/)
 assert.equal(call('workspace.inspect').version,preview.version)
 select(12,10);call('protected_regions.save',{assetId:a.id,name:'Fixed seam'})
 checkReject('reference_component.multi_preview',packet(),/protection/)
 const r=call('protected_regions.list',{assetId:a.id}).result.regions[0]
 call('protected_regions.remove',{assetId:a.id,regionId:r.id})
 const overlay=call('layer.create',{assetId:a.id,name:'Overlay'}).result.layerId
 call('draw.stroke',{assetId:a.id,layerId:overlay,kind:'rectangle',filled:true,color:'#ffffff80',points:[[12,10],[12,10]]})
 checkReject('reference_component.multi_preview',packet(),/overlaps another visible layer|obscured/)
 // Separate two-color asset, no third pixel group may remain unknown.
 const simple=bitmap(16,16);for(let y=3;y<8;y++)for(let x=3;x<13;x++)simple.data.set(x<8?[190,60,70,255]:[40,150,185,255],(y*16+x)*4)
 const b=call('image.import',{name:'Two-color panel',png:png(simple).toString('base64')}).result.asset
 const req={assetId:b.id,layerId:b.layers[0].id,mode:'color-family'},p=call('material_regions.analysis_packet',req)
 checkReject('reference_component.multi_preview',{...req,expectedVersion:p.version,packetFingerprint:p.result.fingerprint,parts:p.result.regions.map((r,i)=>({name:'part '+i,regionIds:[r.id]}))},/residual source/)
})
test('SDK and compact/lean stdio MCP return the exact one PNG contact sheet without binary duplication',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'multi-reference-')),database=join(dir,'ref.sqlite')
 const {call,packet}=start(t,database);t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50}))
 const opts=packet(),expected=call('reference_component.multi_preview',opts).result
 const sdk=studio({database}),client=new Client({name:'multi-part-QA',version:'1'})
 try{
  assert.deepEqual((await sdk.call('reference_component.multi_preview',opts)).result,expected)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:database}}))
  const {expectedVersion,...args}=opts
  const r=await client.callTool({name:'system.invoke',arguments:{tool:'reference_component.multi_preview',args,expectedVersion}})
  assert.equal(r.isError??false,false,JSON.stringify(r.structuredContent??r.content))
  assert.deepEqual(r.content.filter(c=>c.type==='image').map(c=>c.data),[expected.data])
  assert.deepEqual(r.structuredContent.result.parts,expected.parts)
  assert.ok(!('data' in r.structuredContent.result))
 }finally{await client.close();sdk.close()}
})
