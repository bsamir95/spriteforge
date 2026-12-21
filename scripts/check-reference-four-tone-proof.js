import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {studio} from '../sdk.js'
import {bitmap,color,decode,get,hex,png,set} from '../core/raster.js'
const out=process.argv[2]
const s=studio({database:':memory:'}), initial=await s.call('project.create',{name:'Held-out ticket punch box'}),p=initial.result.id
const call=(tool,args={},projectId=p)=>s.call(tool,{projectId,...args})
const palette=['#332447','#624778','#966da1','#d7a7cf']
const sourceColors=['#23403f','#345b54','#5a8170','#a6bd92']
const c=(n)=>sourceColors[n]
const dark='#202636', hinge='#d6ab72'
const {result:{assetId,asset}}=await call('asset.create',{name:'Ticket punch box',width:32,height:32})
const layerId=asset.layers[0].id
for(const [x,y,w,h,col] of [
 [10,27,14,2,dark],[12,23,8,5,dark],
 [6,10,20,12,dark],[7,8,18,15,dark],[8,7,16,1,dark],
 [8,9,16,13,c(0)],[8,8,15,1,c(2)],[9,9,14,2,c(3)],[8,11,14,9,c(2)],[8,20,15,2,c(1)],
 [22,10,2,12,c(1)],[9,19,10,2,c(1)],[11,12,8,5,dark],[12,13,6,1,c(1)],
 [12,15,6,1,'#111923'],[19,16,3,3,dark],[20,17,1,1,hinge],
 [10,10,1,1,hinge],[21,10,1,1,hinge],
 [13,23,6,4,c(0)],[13,23,2,4,c(1)],[13,27,8,1,c(0)],
 [5,23,2,2,c(1)],
]) await call('draw.stroke',{assetId,layerId,kind:'rectangle',filled:true,points:[[x,y],[x+w-1,y+h-1]],color:col})
const orig=(await call('render.preview',{assetId})).result.data
const {profile}=(await call('style_profile.export')).result
profile.style.materials.metal=palette
profile.style.palette=[...palette,...sourceColors,dark,hinge,'#111923'];profile.style.locked=true
const profiles=async(id)=>{const r=await call('style_profile.preview',{profile},id); assert(r.ok,r.error?.message); await call('style_profile.apply',{profile,fingerprint:r.result.fingerprint,expectedVersion:r.version},id)}
const prepare=async (id)=>{
 const imp=await call('image.import',{name:'Flattened reference',png:orig},id)
 const a=imp.result.asset
 await call('selection.create_mask',{assetId:a.id,mode:'rectangle',x:12,y:13,width:6,height:1},id)
 await call('protected_regions.save',{assetId:a.id,name:'Preserve internal ticket slot'},id)
 await call('selection.create_mask',{assetId:a.id,mode:'rectangle',x:6,y:7,width:20,height:22},id)
 return {assetId:a.id,layerId:a.layers[0].id,projectMaterial:'metal'}
}
await profiles(p)
const args=await prepare(p),review=async(args,sourceColors,projectId=p)=>call('material_ramp.preview',{...args,sourceColors},projectId)
const three=await review(args,[c(0),c(2),c(3)]),four=await review(args,sourceColors)
const current=(await call('workspace.inspect')).version
assert.equal(three.version,current);assert(three.ok,three.error?.message)
const read=b=>decode(Buffer.from(b,'base64')),b=read(orig),r3=read(three.result.after)
assert(four.ok,four.error?.message)
assert.equal(four.version,current)
const r4=read(four.result.after)
let nBg=0,nOutside=0,nProtected=0,nChanged=0,miss3=0
for(let y=0;y<32;y++)for(let x=0;x<32;x++){
 const a=get(b,x,y),d=get(r4,x,y)
 const changed=a.join()!=d.join(), eligible=x>=6&&x<26&&y>=7&&y<29
 const protectedPixel=x>=12&&x<18&&y===13
 if(!a[3]){nBg++;assert.deepEqual(a,d)}else if(!eligible){nOutside++;assert.deepEqual(a,d)}else if(protectedPixel){nProtected++;assert.deepEqual(a,d)}
 if(a[3]&&eligible&&!protectedPixel&&hex(a)===c(1)&&hex(get(r3,x,y))===c(1))miss3++
 if(changed)nChanged++
 assert.equal(a[3],d[3])
}
assert.deepEqual([nBg,nOutside,nProtected,nChanged,miss3],[650,2,6,206,72])
assert.deepEqual(three.result.projectRamp.slots,[1,3,4])
assert.deepEqual(four.result.projectRamp.slots,[1,2,3,4])
assert.equal(three.result.metrics.changedPixels,134)
assert.equal(four.result.metrics.changedPixels,206)
assert.equal(four.result.metrics.protectedPixels,6)
const q=(await s.call('project.create',{name:'Portable independent replay'})).result.id
await profiles(q);const replay=await review(await prepare(q),sourceColors,q)
assert.equal(replay.result.after,four.result.after)
const applied=await call('material_ramp.apply',{...args,sourceColors,fingerprint:four.result.fingerprint,expectedVersion:four.version})
assert(applied.ok,applied.error?.message)
assert.equal((await call('render.preview',{assetId:applied.result.assetId})).result.data,four.result.after)
assert.equal((await call('render.preview',{assetId:args.assetId})).result.data,orig)
const luminance=hex=>color(hex).slice(0,3).reduce((s,v,i)=>s+v*[.2126,.7152,.0722][i],0)
const report={sourceRamp:sourceColors.map(luminance),resultRamp:palette.map(luminance),omittedEditablePixels:miss3,nBg,nOutside,nProtected,nChanged,three:three.result.metrics,four:four.result.metrics,slots:four.result.projectRamp.slots,portablePNGExact:true}
console.log(JSON.stringify(report))
const board=bitmap(108*6,36*6)
const bg=color('#433749')
for(let y=0;y<board.h;y++)for(let x=0;x<board.w;x++){
 const X=Math.floor(x/6),Y=Math.floor(y/6), k=Math.floor(X/36), u=X%36-2, v=Y-2
 const pixel=get([b,r3,r4][k],u,v);set(board,x,y,pixel[3]?pixel:bg)
}
if(out){
 mkdirSync(out,{recursive:true})
 for(const [name,image] of [['original',b],['three-tone',r3],['four-tone',r4],['comparison-6x',board]])writeFileSync(join(out,name+'.png'),png(image))
 writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
}
s.close()
