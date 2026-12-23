import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
import {Engine} from '../core/index.js'
import {studio} from '../sdk.js'
import {bitmap,blit,decode,get,inPolygon,png,region} from '../core/raster.js'
import {marketCart} from './fixtures/reference-multi-prop.js'
const polygon=[[9,42],[25,42],[25,47],[40,47],[40,42],[56,42],[56,58],[9,58]]
const parts=[{name:'Canopy',materialHint:'fabric',regionIds:['region-586','region-457'],geometry:[
 {shape:'rect',op:'add',x:0,y:0,width:64,height:23},{shape:'rect',op:'subtract',x:12,y:12,width:2,height:2}
]},{name:'Wheel and axle assembly',materialHint:'unknown',geometry:[{shape:'polygon',op:'add',points:polygon}]}]
const decode64=s=>decode(Buffer.from(s,'base64'))
function start(t,database=':memory:'){
 const e=new Engine(database);t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const art=marketCart(),a=call('image.import',{name:'Apothecary cart',png:png(art).toString('base64')}).result.asset
 const input={assetId:a.id,layerId:a.layers[0].id,mode:'color-family'}
 const packet=()=>call('reference_vision.packet',input).result
 const request=(p=packet(),groups=parts)=>({...input,packetFingerprint:p.packetFingerprint,expectedVersion:p.reviewedVersion,parts:groups})
 return {e,call,a,art,input,packet,request}
}
test('local packet source, coordinates and numbered evidence bind a reviewed additive/subtractive proposal to exact editable masks',t=>{
 const {e,call,a,art,input,packet,request}=start(t)
 const before=call('asset.inspect',{assetId:a.id}).result,p=packet(),opts=request(p)
 assert.equal(p.reviewedVersion,call('workspace.inspect').version)
 assert.equal(p.width,64);assert.equal(p.height,64)
 const sheet=decode64(p.data),src=p.layout.source
 assert.deepEqual(p.regions.map((r,i)=>r.number),p.regions.map((_,i)=>i+1))
 for(let y=0;y<64;y++)for(let x=0;x<64;x++)assert.deepEqual(get(sheet,src.x+x*src.scale,src.y+y*src.scale),get(art,x,y))
 const r=call('reference_vision.review',opts)
 assert.equal(r.version,p.reviewedVersion)
 assert.equal(call('workspace.inspect').version,r.version)
 assert.ok(r.result.omittedTransparentPixels>0)
 assert.ok(r.result.residualPixels>0)
 assert.deepEqual(r.result.parts.map(p=>p.materialHint),['fabric','unknown'])
 const atlas=decode64(r.result.data)
 const tiles=r.result.layout.cells.map(cell=>region(atlas,cell.x,cell.y,cell.width,cell.height))
 for(let y=0;y<64;y++)for(let x=0;x<64;x++){
  const pixel=get(art,x,y),top=y<23&&!(x>=12&&x<14&&y>=12&&y<14),low=inPolygon(polygon,x+.5,y+.5)
  assert.deepEqual(get(tiles[2],x,y),top?pixel:[0,0,0,0])
  assert.deepEqual(get(tiles[3],x,y),low?pixel:[0,0,0,0])
  assert.deepEqual(get(tiles[1],x,y),top||low?[0,0,0,0]:pixel)
 }
 const rebuilt=bitmap(64,64);for(const i of tiles.slice(1))blit(rebuilt,i)
 assert.deepEqual(rebuilt.data,art.data)
 assert.equal(e.call('reference_vision.apply',{...opts,fingerprint:r.result.fingerprint}).ok,false)
 const saved=call('reference_vision.apply',{...opts,fingerprint:r.result.fingerprint,approved:true})
 assert.equal(saved.version,r.version+1)
 assert.equal(saved.result.asset.layers.length,3)
 assert.deepEqual(call('asset.inspect',{assetId:a.id}).result,before)
 assert.equal(call('render.preview',{assetId:saved.result.assetId}).result.data,png(art).toString('base64'))
 const copy=e.store.load('woodland').p.assets[saved.result.assetId]
 assert.ok(copy.layers.every(l=>!l.nativeMaterial&&!l.materialHint))
 assert.ok(!copy.materialExamples)
 assert.equal(saved.result.parts[0].name,'Canopy')
 call('history.undo')
 assert.equal(e.call('asset.inspect',{assetId:saved.result.assetId}).ok,false)
 assert.deepEqual(call('asset.inspect',{assetId:a.id}).result,before)
})

test('malformed labels, polygons, dimensions, overlap and stale proposals fail read-only',t=>{
 const {e,call,a,packet,request}=start(t)
 const p=packet(),opts=request(p),good=call('reference_vision.review',opts)
 const bad=[
  [{...parts[0],materialHint:'plutonium'},/invalid|option/i],
  [{...parts[0],regionIds:['region-99999']},/unknown region id/i],
  [{name:'nothing'},/requires a region/i],
  [{name:'blank',geometry:[{shape:'rect',op:'add',x:0,y:0,width:2,height:2}]},/visible pixel/i],
  [{name:'offscreen',geometry:[{shape:'rect',op:'add',x:60,y:60,width:8,height:8}]},/leaves the native canvas/i],
  [{name:'crossed',geometry:[{shape:'polygon',op:'add',points:[[0,0],[20,20],[0,20],[20,0]]}]},/self-intersects/i],
  [{name:'duplicate',geometry:[{shape:'polygon',op:'add',points:[[0,0],[20,20],[0,0]]}]},/duplicate vertices/i],
  [{...parts[1],name:'Other overlapping part'},/overlap/i],
 ]
 for(const [first,pattern] of bad)assert.match(e.call('reference_vision.review',{...opts,parts:[first,parts[1]]}).error.message,pattern)
 assert.equal(e.call('reference_vision.review',{...opts,packetFingerprint:'0'.repeat(64)}).error.code,'CONFLICT')
 assert.equal(e.call('reference_vision.apply',{...opts,parts:[{...parts[0],materialHint:'unknown'},parts[1]],approved:true,fingerprint:good.result.fingerprint}).error.code,'CONFLICT')
 assert.equal(call('workspace.inspect').version,good.version)
 call('selection.create_mask',{assetId:a.id,mode:'rectangle',x:12,y:10,width:1,height:1})
 assert.equal(e.call('reference_vision.review',opts).error.code,'CONFLICT')
 const updated=call('workspace.inspect').version
 assert.equal(e.call('reference_vision.review',{...opts,expectedVersion:updated}).error.code,'CONFLICT')
})

test('packet marks protected and visible overlap; local review cannot silently clip unsafe pixels',t=>{
 const {e,call,a,input,packet,request}=start(t)
 call('selection.create_mask',{assetId:a.id,mode:'rectangle',x:12,y:10,width:1,height:1})
 const guard=call('protected_regions.save',{assetId:a.id,name:'Guard'}).result.regionId
 const p=packet(),g=p.layout.grid,sheet=decode64(p.data)
 assert.deepEqual(get(sheet,g.originX+12*g.scale+Math.floor(g.scale/2),g.originY+10*g.scale+Math.floor(g.scale/2)),[242,85,166,255])
 assert.ok(p.unsafePixels>=1)
 assert.match(e.call('reference_vision.review',request(p)).error.message,/protection/)
 const safe=[{...parts[0],geometry:[...parts[0].geometry,{shape:'rect',op:'subtract',x:12,y:10,width:1,height:1}]},parts[1]]
 const out=call('reference_vision.review',request(p,safe)).result
 const image=decode64(out.data),cell=out.layout.cells[2]
 assert.equal(get(image,cell.x+12,cell.y+10)[3],0)
 call('protected_regions.remove',{assetId:a.id,regionId:guard})
 const over=call('layer.create',{assetId:a.id,name:'Obstruction'}).result.layerId
 call('draw.stroke',{assetId:a.id,layerId:over,kind:'rectangle',filled:true,color:'#ffffff80',points:[[12,10],[12,10]]})
 const q=packet()
 assert.ok(q.unsafePixels>=1)
 assert.match(e.call('reference_vision.review',request(q)).error.message,/overlaps another visible layer/)
})

test('SDK and compact/lean native MCP packet and JSON review return one image, no duplicated base64',async t=>{
 const dir=mkdtempSync(join(tmpdir(),'ref-vision-')),database=join(dir,'vision.sqlite')
 const {call,input,packet,request}=start(t,database);t.after(()=>rmSync(dir,{recursive:true,force:true,maxRetries:5,retryDelay:50}))
 const p=packet(),opts=request(p),review=call('reference_vision.review',opts).result
 const sdk=studio({database}),client=new Client({name:'vision-local-qa',version:'1'})
 try{
  assert.deepEqual((await sdk.call('reference_vision.review',opts)).result,review)
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:database}}))
  const {expectedVersion,...args}=opts
  for(const [tool,params,want] of [['reference_vision.packet',input,p],['reference_vision.review',args,review]]){
   const got=await client.callTool({name:'system.invoke',arguments:{tool,args:params,expectedVersion}})
   assert.equal(got.isError??false,false,JSON.stringify(got.structuredContent))
   assert.deepEqual(got.content.filter(c=>c.type==='image').map(c=>c.data),[want.data])
   assert.ok(!('data' in got.structuredContent.result))
   assert.ok(!('mask' in got.structuredContent.result))
  }
 }finally{await client.close();sdk.close()}
})

test('explicit omitProtected subtracts only reviewed guards and binds opt-in to fingerprint',t=>{
 const {e,call,a,art,packet,request}=start(t)
 const p0=packet(),opts0=request(p0)
 const strict0=call('reference_vision.review',opts0).result
 const opt0=call('reference_vision.review',{...opts0,omitProtected:true}).result
 assert.equal(opt0.omittedProtectedPixels,0)
 assert.equal(opt0.data,strict0.data)
 assert.notEqual(opt0.fingerprint,strict0.fingerprint)
 assert.equal(e.call('reference_vision.apply',{...opts0,approved:true,omitProtected:true,fingerprint:strict0.fingerprint}).error.code,'CONFLICT')
 call('selection.create_mask',{assetId:a.id,mode:'rectangle',x:12,y:10,width:1,height:1})
 const guard=call('protected_regions.save',{assetId:a.id,name:'Fixed edge'}).result.regionId
 const p=packet(),opts=request(p)
 assert.ok(p.regions.some(r=>r.protectedPixels>0))
 assert.match(e.call('reference_vision.review',opts).error.message,/protection/)
 const v=call('reference_vision.review',{...opts,omitProtected:true})
 assert.equal(v.version,p.reviewedVersion)
 assert.equal(v.result.omittedProtectedPixels,1)
 assert.equal(v.result.uniqueOmittedProtectedPixels,1)
 assert.deepEqual(v.result.parts.map(p=>p.omittedProtectedPixels),[1,0])
 assert.equal(v.result.omitProtected,true)
 const sheet=decode64(v.result.data),rem=v.result.layout.cells[1],canopy=v.result.layout.cells[2]
 assert.deepEqual(get(sheet,rem.x+12,rem.y+10),get(art,12,10))
 assert.equal(get(sheet,canopy.x+12,canopy.y+10)[3],0)
 const saved=call('reference_vision.apply',{...opts,omitProtected:true,approved:true,fingerprint:v.result.fingerprint})
 const id=saved.result.assetId
 assert.equal(call('render.preview',{assetId:id}).result.data,png(art).toString('base64'))
 assert.deepEqual(call('protected_regions.list',{assetId:id}).result.regions.map(p=>p.id),[guard])
 assert.deepEqual(get(decode64(call('render.preview',{assetId:id,layerId:saved.result.residualLayerId}).result.data),12,10),get(art,12,10))
 call('history.undo')
 assert.equal(e.call('asset.inspect',{assetId:id}).ok,false)
 // A guard cannot hide overlap or partial-alpha errors in the same pixels.
 const overlay=call('layer.create',{assetId:a.id,name:'Overlap guard'}).result.layerId
 call('draw.stroke',{assetId:a.id,layerId:overlay,kind:'rectangle',filled:true,color:'#ffffff80',points:[[12,10],[12,10]]})
 assert.match(e.call('reference_vision.review',{...request(),omitProtected:true}).error.message,/overlaps another visible layer/)
})
