import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { bitmap, color, decode, get, png, set } from '../core/raster.js'

const prefix='reference_segmentation.'
const point=(x,y)=>({x,y})
const group=(name,x,y)=>({name,seeds:[point(x,y)]})
const pixels=b=>Array.from({length:b.w*b.h},(_,i)=>b.data[i*4+3]?i:null).filter(i=>i!==null)
const im=data=>decode(Buffer.from(data,'base64'))
const px=(b,i)=>b.data.subarray(i*4,i*4+4)
const same=(a,b)=>assert.deepEqual(a,b)
function fixture(t){
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.equal(r.ok,true,tool+': '+r.error?.message);return r}
 const version=()=>call('workspace.inspect').version
 const snapshot=()=>structuredClone(e.store.load('woodland').p)
 const render=(assetId,layerId,projectId)=>im(call('render.preview',{assetId,...(layerId?{layerId}:{}),...(projectId?{projectId}:{})}).result.data)
 const imported=(b,name='Independent segmented fixture')=>{const a=call('image.import',{name,png:png(b).toString('base64')}).result.asset;return {assetId:a.id,layerId:a.layers[0].id}}
 const preview=(args)=>call(prefix+'preview',{...args,expectedVersion:version()})
 const apply=(args,p)=>call(prefix+'apply',{...args,expectedVersion:p.version,fingerprint:p.result.fingerprint,approved:true})
 const reject=(tool,args)=>{let before=snapshot(),v=version(),r=e.call(tool,args);assert.equal(r.ok,false,tool+' unexpectedly accepted');assert.equal(version(),v);assert.deepEqual(snapshot(),before);return r}
 return {e,call,version,snapshot,render,imported,preview,apply,reject}
}
function flat(){
 const b=bitmap(18,12)
 for(let y=2;y<10;y++)for(let x=2;x<16;x++)set(b,x,y,color('#7d796e'))
 // Genuine disconnected residual, so an erroneous nearest-seed partition could otherwise be applied.
 set(b,0,0,color('#332b28'))
 return b
}
function material(){
 let b=bitmap(32,22)
 const outline='#322a31',warm=['#6f4330','#8f593a','#c48d5c'],cool=['#304f65','#42778d','#72a1aa']
 // Irregular connected body with same ink, contrasting materials and a true alpha hole.
 for(let y=3;y<=17;y++)for(let x=3;x<=27;x++){
   if((y===3||y===17)&&(x<5||x>25))continue
   let border=x===3||x===27||y===3||y===17||x===15
   if(x>=8&&x<=9&&y>=8&&y<=9)continue
   let ramp=x<15?warm:cool,shade=y<=6?2:y<=12?1:0
   set(b,x,y,color(border?outline:ramp[shade]))
 }
 // Disconnected warm shard intentionally has similar material but no seed.
 for(let y=19;y<=20;y++)for(let x=3;x<=5;x++)set(b,x,y,color(warm[1]))
 // One partial-alpha visible pixel connected to the main surface.
 set(b,4,18,[143,89,58,127])
 return b
}
function cell(p,kind,name){
 const c=p.layout.cells.find(c=>c.kind===kind&&(name===undefined||c.name===name))
 assert.ok(c,'Missing review contact sheet cell '+kind+'/'+name)
 const sheet=im(p.contactSheet),b=bitmap(c.width,c.height)
 for(let y=0;y<c.height;y++){
   const src=((y+c.y)*sheet.w+c.x)*4
   sheet.data.copy(b.data,y*b.w*4,src,src+b.w*4)
 }
 return b
}
function checkPartition(source,review){
 const remainder=cell(review,'residual'),parts=review.parts.map(p=>cell(review,'part',p.name))
 const selected=[]
 for(let i=0;i<source.w*source.h;i++){
   const at=[remainder,...parts].filter(b=>b.data[i*4+3]>0)
   if(!source.data[i*4+3]) assert.equal(at.length,0,'painted transparent hole')
   else{assert.equal(at.length,1,'overlap/missing pixel '+i);same(px(at[0],i),px(source,i))}
   if(parts.some(b=>b.data[i*4+3]))selected.push(i)
 }
 assert.equal(selected.length,review.counts.assignedPixels)
 return {remainder,parts}
}

test('flat same-RGB connected surface is not semantically split by spatial seed distance alone; explicit barrier permits separation',t=>{
 const f=fixture(t),source=flat(),target=f.imported(source)
 const parts=[group('Left material',4,5),group('Right material',13,5)]
 const args={...target,parts,includeContactSheet:true},v=f.version(),before=f.snapshot()
 const p=f.preview(args)
 assert.equal(p.result.status,'abstain');assert.equal(p.result.canApply,false)
 assert.ok(p.result.counts.ambiguousPixels>0)
 assert.equal(f.version(),v);assert.deepEqual(f.snapshot(),before)
 f.reject(prefix+'apply',{...args,approved:true,fingerprint:p.result.fingerprint,expectedVersion:v})
 // Exact native 1px barrier completely divides the feature, with no semantic guess.
 const excluded=Array.from({length:8},(_,i)=>point(9,i+2))
 const q=f.preview({...args,excluded})
 assert.equal(q.result.status,'ready');assert.equal(q.result.canApply,true)
 const {parts:layers,remainder}=checkPartition(source,q.result)
 assert.ok(get(layers[0],4,5)[3]);assert.ok(get(layers[1],13,5)[3])
 for(let y=2;y<10;y++){
  for(let x=2;x<9;x++)assert.equal(get(layers[1],x,y)[3],0)
  for(let x=10;x<16;x++)assert.equal(get(layers[0],x,y)[3],0)
  same(get(remainder,9,y),get(source,9,y))
 }
 same(get(remainder,0,0),get(source,0,0))
})
test('material-guided segmentation preserves native alpha, outline uncertainty, protected artwork, holes, orphan and source',t=>{
 const f=fixture(t),source=material(),target=f.imported(source)
 f.call('asset.update',{assetId:target.assetId,patch:{pivot:[.31,.81],anchor:[.5,.93],collision:{x:4,y:8,width:22,height:10},license:'CC0'}})
 f.call('selection.create_mask',{assetId:target.assetId,mode:'rectangle',x:7,y:7,width:2,height:1})
 f.call('protected_regions.save',{assetId:target.assetId,name:'Keep native pixels'})
 f.call('selection.create_mask',{assetId:target.assetId,mode:'clear'})
 const parts=[group('Warm timber',7,11),group('Cool material',21,11)]
 const args={...target,parts,includeContactSheet:true}
 const before=f.snapshot(),v=f.version(),p=f.preview(args)
 assert.equal(p.result.status,'ready',p.result.reason);assert.equal(p.result.canApply,true)
 assert.equal(p.result.counts.sourcePixels,pixels(source).length)
 assert.ok(p.result.counts.protectedPixels>=2);assert.ok(p.result.counts.partialAlphaPixels>=1)
 assert.ok(p.result.counts.unseededPixels>=6)
 const {remainder,parts:layers}=checkPartition(source,p.result)
 assert.ok(p.result.parts.every(part=>part.pixels>=20),'not just a tiny decorative seed region')
 for(const [x,y] of [[7,7],[8,7],[4,18],[3,19],[4,20]])same(get(remainder,x,y),get(source,x,y))
 for(const [x,y] of [[8,8],[9,9]])for(const b of [remainder,...layers])assert.equal(get(b,x,y)[3],0)
 for(const [x,y] of [[7,5],[7,11],[7,15]])assert.equal(get(layers[1],x,y)[3],0)
 for(const [x,y] of [[22,5],[22,11],[22,15]])assert.equal(get(layers[0],x,y)[3],0)
 const repeat=f.preview(args);assert.equal(repeat.result.fingerprint,p.result.fingerprint);assert.equal(repeat.result.data,p.result.data)
 const noSheet=f.preview({...args,includeContactSheet:false});assert.equal(noSheet.result.fingerprint,p.result.fingerprint);assert.equal(noSheet.result.contactSheet,undefined)
 const reversed=f.preview({...args,parts:[...parts].reverse()})
 const byName=name=>cell(reversed.result,'part',name)
 for(let i=0;i<parts.length;i++)same(byName(parts[i].name),layers[i])
 assert.equal(f.version(),v);same(f.snapshot(),before)
 f.reject(prefix+'apply',{...args,expectedVersion:v,approved:false,fingerprint:p.result.fingerprint})
 f.reject(prefix+'apply',{...args,expectedVersion:v,approved:true,fingerprint:'0'.repeat(64)})
 const made=f.apply(args,p),id=made.result.assetId
 assert.notEqual(id,target.assetId);assert.equal(made.version,v+1)
 same(f.render(id),source)
 assert.deepEqual(f.snapshot().assets[target.assetId],before.assets[target.assetId])
 const copied=f.snapshot().assets[id],original=before.assets[target.assetId]
 assert.equal(copied.layers.length,3)
 for(const k of ['pivot','anchor','collision','license','protectedRegions'])same(copied[k],original[k])
 for(const part of made.result.parts)same(f.render(id,part.layerId),layers[parts.findIndex(x=>x.name===part.name)])
 same(f.render(id,made.result.residualLayerId),remainder)
 f.reject(prefix+'apply',{...args,expectedVersion:v,approved:true,fingerprint:p.result.fingerprint})
 f.call('history.undo');same(f.snapshot(),before)
 f.call('history.redo');same(f.render(id),source)
 const portable=f.call('project.export_file').result.data,opened=f.call('project.import_file',{data:portable}).result.id
 same(f.render(id,undefined,opened),source)
 for(const part of made.result.parts)same(f.render(id,part.layerId,opened),layers[parts.findIndex(x=>x.name===part.name)])
})

test('six labels, deterministic seed ordering, invalid seeds, stale review and sibling overlap fail closed',t=>{
 const f=fixture(t),b=bitmap(36,24)
 const colors=['#92623d','#4b8495','#7b8c51','#a75b58','#9b80a0','#b09b58']
 const parts=[]
 for(let n=0;n<6;n++){
   const x=2+(n%3)*11,y=2+Math.floor(n/3)*11
   for(let yy=y;yy<y+6;yy++)for(let xx=x;xx<x+7;xx++)set(b,xx,yy,color(colors[n]))
   parts.push({name:'Material '+n,seeds:[point(x+1,y+1),point(x+5,y+4)]})
 }
 set(b,35,23,[200,150,100,90]);set(b,33,22,color('#342b25'))
 const target=f.imported(b)
 const args={...target,parts,includeContactSheet:true},v=f.version()
 // All six disconnected material islands have actual seeds; no color-only jump onto the unseeded component.
 const p=f.preview(args);assert.equal(p.result.status,'ready',p.result.reason)
 const {remainder,parts:layers}=checkPartition(b,p.result)
 assert.equal(p.result.parts.length,6)
 assert.deepEqual(p.result.parts.map(x=>x.pixels),Array(6).fill(42))
 assert.equal(p.result.counts.assignedPixels,252)
 assert.equal(p.result.counts.residualPixels,2)
 const reversed=f.preview({...args,parts:parts.map(p=>({...p,seeds:[...p.seeds].reverse()}))})
 for(let i=0;i<parts.length;i++)same(cell(reversed.result,'part',parts[i].name),layers[i])
 assert.equal(f.version(),v)
 for(const invalid of [
   {parts:[parts[0]]},
   {parts:[...parts,group('Seventh',0,0)]},
   {parts:[parts[0],{...parts[1],name:parts[0].name}]},
   {parts:[parts[0],{...parts[1],seeds:[parts[0].seeds[0]]}]},
   {parts:[parts[0],group('Transparent',0,0)]},
   {parts:[parts[0],group('Out of bounds',36,24)]},
   {parts:[parts[0],group('Partial alpha',35,23)]},
   {excluded:[parts[0].seeds[0]]}
 ]) f.reject(prefix+'preview',{...args,...invalid,expectedVersion:v})
 f.reject(prefix+'preview',args) // review must pin current version
 const original=f.render(target.assetId)
 // Source edit invalidates a prior preview even if seed/color topology appears unchanged.
 f.call('asset.update',{assetId:target.assetId,patch:{description:'Metadata changed'}})
 f.reject(prefix+'apply',{...args,expectedVersion:v,approved:true,fingerprint:p.result.fingerprint})
 f.reject(prefix+'apply',{...args,expectedVersion:f.version(),approved:true,fingerprint:p.result.fingerprint})
 same(f.render(target.assetId),original)
 const upper=f.call('layer.create',{assetId:target.assetId,name:'Foreground guard'}).result.layerId
 f.call('draw.set_pixel',{assetId:target.assetId,layerId:upper,x:3,y:3,color:'#553399'})
 // Source seed occluded by a sibling must reject; no old preview can be replayed after changed state.
 f.reject(prefix+'preview',{...args,expectedVersion:f.version()})
 // Move seed off overlap; extracted opaque regions never steal the overlapping source pixel.
 const safeParts=parts.map((p,i)=>i===0?{...p,seeds:[point(4,4)]}:p)
 const after=f.preview({...args,parts:safeParts})
 assert.equal(after.result.status,'ready')
 assert.ok(after.result.counts.overlapPixels>=1)
 const isolated=cell(after.result,'part',parts[0].name)
 assert.equal(get(isolated,3,3)[3],0)
 const current=f.render(target.assetId)
 const id=f.apply({...args,parts:safeParts},after).result.assetId
 same(f.render(id),current)
})

test('bounded native 256px six-label review keeps complete accounting and stable assignment',t=>{
 const f=fixture(t),b=bitmap(256,256)
 const colors=['#54392b','#98603c','#b7b66a','#496e54','#537f96','#9c739a']
 const parts=[]
 // Dense connected source; six different material strips with mild RGB variations.
 for(let y=1;y<255;y++)for(let x=1;x<255;x++){
   const n=Math.min(5,Math.floor((x-1)/43)),base=color(colors[n]),v=Math.floor(y/16)%3-1
   set(b,x,y,[base[0]+v,base[1]+v,base[2]+v,255])
 }
 set(b,0,0,[111,90,80,128]) // source remainder is unavoidable
 for(let n=0;n<6;n++){
   const x=22+n*43
   parts.push({name:'Large '+n,seeds:[point(x,24),point(x,64),point(x,104),point(x,144),point(x,184),point(x,224)]})
 }
 const target=f.imported(b),args={...target,parts},v=f.version()
 const start=performance.now(),p=f.preview(args),elapsed=performance.now()-start
 const m=p.result.counts
 assert.equal(m.sourcePixels,pixels(b).length)
 assert.equal(m.sourcePixels,m.assignedPixels+m.residualPixels)
 assert.equal(m.safePixels,m.assignedPixels+m.excludedPixels+m.colorRestrictedPixels+m.unseededPixels+m.ambiguousPixels)
 assert.equal(m.partialAlphaPixels,1)
 const overlay=im(p.result.data)
 assert.equal(overlay.w,256);assert.equal(overlay.h,256)
 assert.equal(f.version(),v)
 assert.ok(p.result.parts.every(p=>p.pixels>0))
 t.diagnostic(JSON.stringify({width:256,height:256,labels:6,seeds:36,elapsedMs:Math.round(elapsed),status:p.result.status,...m}))
})

test('per-part exact RGB restrictions cannot cross unknown ink, disconnected allowed pixels stay residual, changed restriction invalidates review',t=>{
 const f=fixture(t),source=material(),target=f.imported(source)
 const warm=['#6f4330','#8f593a','#c48d5c'],cool=['#304f65','#42778d','#72a1aa']
 const parts=[{...group('Timber ramp',7,11),allowedColors:warm},{...group('Cool ramp',21,11),allowedColors:cool}]
 const args={...target,parts,includeContactSheet:true},v=f.version(),before=f.snapshot()
 const p=f.preview(args)
 assert.equal(p.result.status,'ready',p.result.reason)
 const {remainder,parts:layers}=checkPartition(source,p.result)
 const rgbAt=(b,i)=>'#'+b.data.subarray(i*4,i*4+3).toString('hex')
 let unknown=0
 for(let i=0;i<source.w*source.h;i++){
   const a=source.data[i*4+3],c=rgbAt(source,i)
   if(a!==255)continue
   if(!warm.includes(c)&&!cool.includes(c)){
     assert.deepEqual(px(remainder,i),px(source,i),'unknown ink should remain exact residual')
     unknown++
   }
   if(layers[0].data[i*4+3])assert.ok(warm.includes(c))
   if(layers[1].data[i*4+3])assert.ok(cool.includes(c))
 }
 assert.equal(p.result.counts.colorRestrictedPixels,unknown)
 assert.ok(unknown>20)
 for(const [x,y] of [[3,19],[4,19],[5,19],[3,20],[4,20],[5,20]])same(get(remainder,x,y),get(source,x,y))
 assert.ok(p.result.counts.unseededPixels>=6)
 // Restricting to seed colors only leaves other shades unknown and changes exact mask/fingerprint.
 const reduced=parts.map((p,k)=>({...p,allowedColors:[k?cool[1]:warm[1]]}))
 const q=f.preview({...args,parts:reduced})
 assert.notEqual(q.result.fingerprint,p.result.fingerprint)
 f.reject(prefix+'apply',{...args,parts:reduced,expectedVersion:v,approved:true,fingerprint:p.result.fingerprint})
 for(const bad of [
   [{...parts[0],allowedColors:cool},parts[1]],
   [{...parts[0],allowedColors:[warm[1],warm[1]]},parts[1]],
   [{...parts[0],allowedColors:[]},parts[1]]
 ]) f.reject(prefix+'preview',{...args,parts:bad,expectedVersion:v})
 same(f.snapshot(),before)
 const copy=f.apply(args,p).result.assetId
 same(f.render(copy),source);same(f.render(target.assetId),source)
})
