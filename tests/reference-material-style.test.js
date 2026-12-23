import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Engine} from '../core/index.js'
import {bitmap,color,decode,get,hex,png,set} from '../core/raster.js'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'

const common=['#393939','#727272','#a4a4a4','#d0d0d0']
const ramps={wood:['#67432d','#936044','#bd8756','#e3c18a'],metal:['#39374c','#655e7c','#a09bb2','#ddd8e0'],glass:['#235368','#438790','#79b9b4','#cae2ce']}
const palette=[...new Set(Object.values(ramps).flat().concat('#302932','#d7cab7'))]
const read=data=>decode(Buffer.from(data,'base64'))
function fixture(t,db=':memory:'){
 const e=new Engine(db);t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 call('style.update',{patch:{palette,locked:true,materials:ramps}})
 // Native original raster structure: portable tide-pressure gauge; shared
 // unstyled gray ramps intentionally mean different things on distinct parts.
 // Geometry comes from drawing tools, not the style matcher.
 const {asset}=call('asset.create',{name:'Tide pressure gauge',width:48,height:48}).result
 const id=asset.id,outline=asset.layers[0].id
 const layers=Object.fromEntries(Object.keys(ramps).map(key=>[key,call('layer.create',{assetId:id,name:key}).result.layerId]))
 const rect=(layerId,ink,x,y,w,h)=>call('draw.stroke',{assetId:id,layerId,kind:'rectangle',filled:true,color:ink,points:[[x,y],[x+w-1,y+h-1]]})
 // Drawing imported gray colors is intentionally unlocked temporarily.
 call('style.update',{patch:{locked:false}})
 const authored=new Array(48*48)
 const stroke=(material,x,y,w,h,tone)=>{rect(layers[material],common[tone],x,y,w,h);for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)authored[j*48+i]={material,tone}}
 const ink=(x,y,w,h)=>rect(outline,'#302932',x,y,w,h)
 // instrument base: taper and slatted timber
 ink(8,40,32,1);ink(7,41,1,1);ink(40,41,1,1);ink(6,42,1,4);ink(41,42,1,4);ink(6,46,36,1)
 // Outline only placed adjacent to (not beneath) assigned pixels.
 stroke('wood',8,41,32,1,3);stroke('wood',7,42,34,1,2);stroke('wood',7,43,34,2,1);stroke('wood',7,45,34,1,0)
 // two timber supports below gauge, left and right with inner shadows
 for(const x of [12,32]){
  ink(x-1,25,1,15);ink(x+4,25,1,15)
  stroke('wood',x,25,1,15,2);stroke('wood',x+1,25,2,15,1);stroke('wood',x+3,25,1,15,0)
 }
 // metal instrument housing, side plates and curved shape
 ink(13,6,22,1);ink(10,7,3,1);ink(35,7,3,1);ink(9,8,1,16);ink(38,8,1,16);ink(10,24,28,1)
 stroke('metal',13,7,22,1,3);stroke('metal',10,8,28,2,2);stroke('metal',10,10,5,13,1);stroke('metal',33,10,5,13,0)
 stroke('metal',15,10,18,2,3);stroke('metal',10,23,28,1,1);stroke('metal',15,21,18,2,0)
 // isolated glass lens (interior) with distinct highlight
 stroke('glass',15,12,18,1,0);stroke('glass',15,13,18,2,1)
 stroke('glass',15,15,18,5,2);stroke('glass',15,20,18,1,1)
 stroke('glass',17,15,2,3,3);stroke('glass',21,16,7,1,3)
 // protective calibrated readout and translucent edge are deliberate skips
 call('selection.create_mask',{assetId:id,mode:'rectangle',x:21,y:16,width:1,height:1})
 call('protected_regions.save',{assetId:id,name:'Calibrated readout'})
 call('selection.create_mask',{assetId:id,mode:'clear'})
 call('style.update',{patch:{locked:true}})
 const parts=Object.entries(layers).map(([projectMaterial,layerId])=>({projectMaterial,layerId,sourceColors:common}))
 return {e,call,id,layers,parts,authored,version:()=>call('workspace.inspect').version}
}
test('native reviewed material matching differs from global palette mapping, is exact, protected, source-preserving and one Undo',t=>{
 const {e,call,id,layers,parts,authored,version}=fixture(t)
 const before=call('render.preview',{assetId:id}).result.data
 const swatches=call('reference_style.swatches',{assetId:id,layerId:layers.wood}).result
 assert.deepEqual(swatches.swatches.map(x=>x.color),common)
 assert.ok(swatches.projectMaterials.some(x=>x.name==='wood'&&x.ordered&&x.paletteCompatible.every(Boolean)))
 const args={assetId:id,parts,expectedVersion:version()}
 const p=call('reference_style.preview',args)
 assert.equal(p.version,args.expectedVersion);assert.ok(p.result.changedPixels>100);assert.equal(p.result.parts.length,3)
 assert.equal(p.result.parts.find(x=>x.layerId===layers.glass).metrics.protectedPixels,1)
 assert.equal(p.result.mergedEdges,undefined)
 const b=read(before),n=read(p.result.after)
 const expected={...b,data:Buffer.from(b.data)}
 for(let i=0;i<authored.length;i++)if(authored[i]&&i!==16*48+21){const {material,tone}=authored[i];assert.deepEqual(get(b,i%48,Math.floor(i/48)),color(common[tone]));set(expected,i%48,Math.floor(i/48),color(ramps[material][tone]))}
 assert.deepEqual(n,expected)
 assert.equal(before,p.result.before)
 assert.deepEqual(get(n,21,16),get(b,21,16))
 for(const [layer,x,y,tone] of [['wood',15,30,0],['metal',37,15,0],['glass',17,16,3]])
  assert.deepEqual(get(n,x,y),color(ramps[layer][tone]))
 const allowed=new Set(palette)
 for(let i=0;i<b.data.length;i+=4){
   assert.equal(b.data[i+3],n.data[i+3]);if(b.data.readUInt32BE(i)!==n.data.readUInt32BE(i))assert.ok(allowed.has(hex(n.data.subarray(i,i+3))))
 }
 assert.equal(call('reference_style.preview',args).result.fingerprint,p.result.fingerprint)
 assert.equal(e.call('reference_style.apply',{...args,fingerprint:'0'.repeat(64)}).error.code,'CONFLICT')
 const applied=call('reference_style.apply',{...args,fingerprint:p.result.fingerprint})
 assert.equal(applied.version,args.expectedVersion+1);assert.notEqual(applied.result.assetId,id)
 assert.equal(call('render.preview',{assetId:applied.result.assetId}).result.data,p.result.after)
 assert.equal(call('render.preview',{assetId:id}).result.data,before)
 assert.equal(call('protected_regions.list',{assetId:applied.result.assetId}).result.regions.length,1)
 call('history.undo');assert.equal(e.call('asset.inspect',{assetId:applied.result.assetId}).ok,false)
 // Baseline: one global palette mapping must map the same gray to one color,
 // even when the known layer assignment calls for different project ramps.
 const base=call('asset.duplicate',{assetId:id}).result.assetId
 call('palette.map_layers',{assetId:base,layerIds:Object.values(layers),mapping:common.map((from,i)=>({from,to:ramps.wood[i]})),respectProtectedRegions:true})
 const paletteOnly=call('render.preview',{assetId:base}).result.data
 const legacy=read(paletteOnly)
 assert.notDeepEqual(get(legacy,37,15),get(n,37,15))
 const error=(candidate)=>{let mismatches=0;for(let i=0;i<n.data.length;i+=4)if(candidate.data.readUInt32BE(i)!==expected.data.readUInt32BE(i))mismatches++;return mismatches}
 // This is mapping conformance, not an art-quality score.
 console.log(JSON.stringify({globalPaletteMismatch:error(legacy),reviewedMaterialMismatch:error(n),changed:p.result.changedPixels}))
 if(process.env.PART_STYLE_PROOF_DIR)for(const [name,im] of Object.entries({before:b,paletteOnly:legacy,matched:n}))writeFileSync(join(process.env.PART_STYLE_PROOF_DIR,name+'.png'),png(im))
})
test('atomic rejection for duplicate layers, stale review, locked out-of-palette target and no-op without partial writes',t=>{
 const {e,call,id,parts,version}=fixture(t)
 const v=version(),before=call('render.preview',{assetId:id}).result.data
 const args={assetId:id,parts,expectedVersion:v}
 const p=call('reference_style.preview',args)
 assert.equal(e.call('reference_style.preview',{...args,parts:[parts[0],parts[0]]}).ok,false)
 assert.equal(e.call('reference_style.preview',{...args,parts:[parts[0],{...parts[1],sourceColors:['#010101','#020202','#030303']}]}).ok,false)
 assert.equal(version(),v);assert.equal(call('render.preview',{assetId:id}).result.data,before)
 call('style.update',{patch:{palette:['#302932']}})
 const next=version()
 assert.match(e.call('reference_style.preview',{...args,expectedVersion:next}).error.message,/locked/)
 assert.equal(e.call('reference_style.apply',{...args,fingerprint:p.result.fingerprint}).error.code,'CONFLICT')
 assert.equal(version(),next);assert.equal(call('render.preview',{assetId:id}).result.data,before)
})
test('isolated scope skips opaque overlap, protected and partial alpha; visible merged boundary warning is explicit',t=>{
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 call('style.update',{patch:{locked:false,palette,materials:ramps}})
 const {asset}=call('asset.create',{name:'Coupled panels',width:20,height:16}).result,id=asset.id,base=asset.layers[0].id
 const A=call('layer.create',{assetId:id,name:'First'}).result.layerId,B=call('layer.create',{assetId:id,name:'Second'}).result.layerId
 const rect=(layerId,ink,x,y,w,h)=>call('draw.stroke',{assetId:id,layerId,kind:'rectangle',filled:true,color:ink,points:[[x,y],[x+w-1,y+h-1]]})
 rect(A,'#393939',2,2,5,5);rect(B,'#404040',7,2,5,5)
 rect(base,'#302932',3,3,1,1) // hidden underlying overlap
 rect(A,'#39393980',3,8,1,1) // translucent raw source
 call('selection.create_mask',{assetId:id,mode:'rectangle',x:4,y:4,width:1,height:1})
 call('protected_regions.save',{assetId:id,name:'Guard'})
 call('selection.create_mask',{assetId:id,mode:'clear'})
 call('style.update',{patch:{locked:true}})
 const options={assetId:id,expectedVersion:call('workspace.inspect').version,parts:[
   {layerId:A,sourceColors:common,projectMaterial:'wood'},
   {layerId:B,sourceColors:['#404040','#727272','#a4a4a4','#d0d0d0'],projectMaterial:'wood'}]}
 const p=call('reference_style.preview',options).result
 const a=read(p.before),b=read(p.after)
 for(const q of [[3,3],[3,8],[4,4]])assert.deepEqual(get(a,...q),get(b,...q))
 const stats=p.parts[0].metrics
 assert.equal(stats.protectedPixels,1);assert.equal(stats.nonEditableMatching,1);assert.equal(stats.partialAlphaMatching,1)
 assert.ok(p.mergedEdges.count>=5)
 // Source colors omitted from the isolated swatch list if fully uneditable.
 assert.deepEqual(call('reference_style.swatches',{assetId:id,layerId:A}).result.swatches,[{color:'#393939',pixels:23,protectedPixels:1}])
})
test('compact lean MCP returns exact native before/after images, swatches and copy parity',async t=>{
 const temp=mkdtempSync(join(tmpdir(),'spriteforge-part-style-')),db=join(temp,'fixture.sqlite')
 const {call,id,parts,version,layers}=fixture(t,db);t.after(()=>rmSync(temp,{recursive:true,force:true}))
 const args={assetId:id,parts,expectedVersion:version()}
 const p=call('reference_style.preview',args)
 const client=new Client({name:'style-part-test',version:'1'})
 try{
  await client.connect(new StdioClientTransport({command:process.execPath,args:['mcp.js','--compact','--lean'],env:{...process.env,SPRITEFORGE_DB:db}}))
  const invoke=async(tool,input,expectedVersion)=>client.callTool({name:'system.invoke',arguments:{tool,args:input,...(expectedVersion===undefined?{}:{expectedVersion})}})
  const review=await invoke('reference_style.preview',{assetId:id,parts},p.version)
  assert.equal(review.isError??false,false,JSON.stringify(review.structuredContent?.error))
  assert.deepEqual(review.content.filter(x=>x.type==='image').map(x=>x.data),[p.result.before,p.result.after])
  assert.ok(!('before' in review.structuredContent.result)&&!('after' in review.structuredContent.result))
  const swatch=await invoke('reference_style.swatches',{assetId:id,layerId:layers.glass})
  assert.ok(swatch.structuredContent.result.swatches.length>=3)
  const committed=await invoke('reference_style.apply',{assetId:id,parts,fingerprint:p.result.fingerprint},p.version)
  assert.equal(committed.isError??false,false,JSON.stringify(committed.structuredContent?.error))
  assert.equal(call('render.preview',{assetId:committed.structuredContent.result.assetId}).result.data,p.result.after)
 }finally{await client.close()}
})
