import test from 'node:test'
import assert from 'node:assert/strict'
import {Engine} from '../core/index.js'
import {planToneMapping} from '../core/reference-style-adapt.js'
import {oklab,rgbNumber} from '../core/adaptive-palette.js'
import {decode,hex} from '../core/raster.js'
const ramps={wood:['#382b24','#875638','#b58760','#dbc7a3'],
 metal:['#292d38','#596374','#919dad','#d6dce2'],
 glass:['#254351','#4f7c88','#83b1b2','#cbe9df']}
const palette=Object.values(ramps).flat()
const read=data=>decode(Buffer.from(data,'base64'))
const gray=v=>'#'+v.toString(16).padStart(2,'0').repeat(3)
test('tone mapping is monotonic for 1,2,5,20 colors and narrow contrast does not stretch',()=>{
 const ramp=ramps.wood.map(rgbNumber)
 for(const n of [1,2,5,20]){
   const source=Array.from({length:n},(_,i)=>rgbNumber(gray(n===1?120:30+Math.round(200*i/(n-1)))))
   const result=planToneMapping(source,ramp)
   const chosen=source.map(c=>ramp.indexOf(result.mapping.get(c)))
   assert.ok(chosen.every((v,i)=>!i||v>=chosen[i-1]));assert.ok(chosen.every(v=>v>=0&&v<4))
   if(n>1){assert.equal(chosen[0],0);assert.equal(chosen.at(-1),3)}
 }
 const close=[rgbNumber('#999999'),rgbNumber('#9a9a9a')]
 assert.equal(planToneMapping(close,ramp).mode,'absolute-lightness')
 assert.throws(()=>planToneMapping(close,ramp,'relative-lightness'),/distinct source lightness/)
 assert.throws(()=>planToneMapping(close,[...ramp].reverse()),/darkest to lightest/)
 assert.ok(planToneMapping([rgbNumber('#202020'),rgbNumber('#dddddd')],ramp,'absolute-lightness').mapping.size===2)
})
function fixture(t){
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(name,args={})=>{const r=e.call(name,args);assert.ok(r.ok,r.error?.message);return r}
 call('style.update',{patch:{palette,materials:ramps,locked:false}})
 const {asset}=call('asset.create',{name:'Four separate patches',width:32,height:20}).result,id=asset.id
 const outline=asset.layers[0].id
 const layers=[1,2,5,20].map(n=>call('layer.create',{assetId:id,name:'Part '+n}).result.layerId)
 const rect=(layerId,c,x,y,w=1,h=1)=>call('draw.stroke',{assetId:id,layerId,kind:'rectangle',filled:true,color:c,points:[[x,y],[x+w-1,y+h-1]]})
 rect(outline,'#302932',0,0,2,2)
 for(const [row,n] of [1,2,5,20].entries())for(let x=0;x<n;x++){
   const v=n===1?130:30+Math.round(200*x/(n-1))
   rect(layers[row],gray(v),3+x,2+row*4,1,2)
 }
 rect(layers[2],'#ffcc0080',25,10,1,1)
 call('selection.create_mask',{assetId:id,mode:'rectangle',x:7,y:10,width:1,height:1})
 call('protected_regions.save',{assetId:id,name:'Keep highlight'})
 call('selection.create_mask',{assetId:id,mode:'clear'})
 call('asset.update',{assetId:id,patch:{pivot:[.3,.8],anchor:[.5,1],collision:{x:1,y:2,width:20,height:12}}})
 call('style.update',{patch:{locked:true}})
 const parts=layers.map((layerId,i)=>({layerId,projectMaterial:['wood','metal','glass','wood'][i],
   ...(i===2?{pinnedColors:[gray(30)]}:{}),...(i===3?{outlineColors:[gray(30)]}:{})}))
 return {e,call,id,layers,parts}
}
test('review adapts all safe tones, preserves explicit pins, protection, metadata, partial alpha and source',t=>{
 const {e,call,id,layers,parts}=fixture(t),before=call('render.preview',{assetId:id}).result.data
 const old=e.store.load('woodland').p,expectedVersion=call('workspace.inspect').version
 const args={assetId:id,parts,expectedVersion}
 const r=call('reference_style.adapt_preview',args)
 const p=r.result,b=read(before),a=read(p.after)
 assert.equal(r.version,expectedVersion);assert.equal(p.before,before);assert.equal(p.parts.length,4)
 assert.ok(p.changedPixels>0&&p.canApply);assert.ok(p.collapsedEdges.count>0)
 assert.equal(p.paletteLocked,true);assert.equal(p.paletteConforming,false);assert.ok(p.outsideProjectPalettePixels>0)
 assert.ok(p.warnings.includes('retained-colors-outside-locked-palette'))
 assert.deepEqual(p.parts.map(x=>x.mappedColors),[1,2,4,19])
 assert.equal(p.parts[2].metrics.partialAlphaPixels,1)
 assert.equal(p.parts[2].metrics.protectedPixels,1)
 assert.equal(p.parts[2].metrics.pinnedPixels,2);assert.equal(p.parts[3].metrics.pinnedPixels,2)
 for(let i=0;i<b.data.length;i+=4){
   assert.equal(a.data[i+3],b.data[i+3])
   if(a.data.readUInt32BE(i)!==b.data.readUInt32BE(i))assert.ok(palette.includes(hex(a.data.subarray(i,i+3))))
 }
 for(const [x,y] of [[0,0],[7,10],[3,10],[3,14],[25,10]]){
   const i=(y*32+x)*4;assert.deepEqual(a.data.subarray(i,i+4),b.data.subarray(i,i+4))
 }
 assert.deepEqual(e.store.load('woodland').p,old)
 assert.equal(call('reference_style.adapt_preview',args).result.fingerprint,p.fingerprint)
 assert.equal(e.call('reference_style.adapt_apply',{...args,fingerprint:p.fingerprint}).ok,false)
 assert.equal(e.call('reference_style.adapt_apply',{...args,fingerprint:'0'.repeat(64),approved:true}).error.code,'CONFLICT')
 const done=call('reference_style.adapt_apply',{...args,fingerprint:p.fingerprint,approved:true}),copyId=done.result.assetId
 assert.equal(done.version,expectedVersion+1);assert.equal(call('render.preview',{assetId:copyId}).result.data,p.after)
 const copy=e.store.load('woodland').p.assets[copyId],src=old.assets[id]
 for(const k of ['pivot','anchor','collision','protectedRegions','width','height'])assert.deepEqual(copy[k],src[k])
 assert.deepEqual(e.store.load('woodland').p.assets[id],src)
 call('history.undo');assert.deepEqual(e.store.load('woodland').p,old)
})
test('malformed pins duplicate layers and locked target ramp are rejected; six-part schema bound',t=>{
 const {e,call,id,parts}=fixture(t)
 const v=()=>call('workspace.inspect').version
 const invoke=(p)=>e.call('reference_style.adapt_preview',{assetId:id,parts:p,expectedVersion:v()})
 assert.equal(invoke([]).ok,false)
 const single=invoke([parts[0]]);assert.ok(single.ok,single.error?.message);assert.equal(single.result.parts.length,1)
 assert.equal(invoke([parts[0],parts[0]]).ok,false)
 assert.equal(invoke([{...parts[0],pinnedColors:['#ffffff']},parts[1]]).ok,false)
 assert.equal(invoke([{...parts[0],mode:'relative-lightness'},parts[1]]).ok,false)
 const good=invoke([parts[0],parts[1]])
 assert.ok(good.ok,good.error?.message)
 call('style.update',{patch:{palette:['#000000']}})
 assert.match(invoke([parts[0],parts[1]]).error.message,/locked project palette/)
 assert.equal(e.call('reference_style.adapt_apply',{assetId:id,parts:[parts[0],parts[1]],expectedVersion:good.version,
   approved:true,fingerprint:good.result.fingerprint}).error.code,'CONFLICT')
})

test('six named parts apply atomically, seventh rejected; overlapping raw pixels remain unchanged',t=>{
 const {e,call,id,parts}=fixture(t)
 call('style.update',{patch:{locked:false}})
 const extra=Array.from({length:3},(_,i)=>call('layer.create',{assetId:id,name:'Extra '+i}).result.layerId)
 for(const [i,layerId] of extra.entries())call('draw.stroke',{assetId:id,layerId,kind:'rectangle',filled:true,
   color:'#818181',points:[[27+i,4],[27+i,5]]})
 // Intentional overlap at source part 0; existing lower layer cannot be adapted there.
 call('draw.stroke',{assetId:id,layerId:extra[0],kind:'rectangle',filled:true,color:'#a1a1a1',points:[[3,2],[3,2]]})
 call('style.update',{patch:{locked:true}})
 const six=[...parts,...extra.slice(0,2).map(layerId=>({layerId,projectMaterial:'metal'}))]
 const args={assetId:id,expectedVersion:call('workspace.inspect').version,parts:six}
 const old=e.store.load('woodland').p
 assert.equal(e.call('reference_style.adapt_preview',{...args,parts:[...six,{layerId:extra[2],projectMaterial:'metal'}]}).ok,false)
 const p=call('reference_style.adapt_preview',args).result
 assert.equal(p.parts.length,6);assert.equal(p.parts[0].metrics.nonIsolatedPixels,1)
 assert.equal(p.parts[4].metrics.nonIsolatedPixels,1)
 const r=call('reference_style.adapt_apply',{...args,fingerprint:p.fingerprint,approved:true})
 const copy=e.store.load('woodland').p.assets[r.result.assetId]
 const layer=copy.layers.find(l=>l.id===parts[0].layerId),raw=e.store.pixels(copy,layer.pixels)
 assert.equal(hex(raw.data.subarray((2*32+3)*4,(2*32+3)*4+3)),gray(130))
 assert.deepEqual(e.store.load('woodland').p.assets[id],old.assets[id])
 assert.equal(r.version,args.expectedVersion+1)
})
