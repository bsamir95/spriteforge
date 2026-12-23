import test from 'node:test'
import assert from 'node:assert/strict'
import {Engine} from '../core/index.js'
import {bitmap,decode,get,png,region,set} from '../core/raster.js'
import {refineReferenceContours} from '../core/reference-contour-refine.js'

function fixture(){
 const art=bitmap(48,32)
 // Independent architectural geometry: two colored inset panels with original
 // 1-pixel dark rims. A third detached ornament is deliberately residual.
 const fill=(x,y,w,h,c)=>{for(let j=y;j<y+h;j++)for(let i=x;i<x+w;i++)set(art,i,j,c)}
 fill(4,4,14,14,[49,37,42,255]);fill(5,5,12,12,[192,121,83,255])
 fill(26,5,13,15,[39,47,54,255]);fill(27,6,11,13,[77,156,175,255])
 // A recessed real hole remains clear; manual subtract marks its rim as
 // uncertain so automatic expansion must never refill it.
 fill(31,10,3,4,[39,47,54,255]);fill(32,11,1,2,[0,0,0,0])
 fill(22,26,4,3,[198,179,98,255])
 return art
}
const proposal=[
 {name:'Panel A',geometry:[{shape:'rect',op:'add',x:5,y:5,width:12,height:12}]},
 {name:'Panel B',geometry:[{shape:'rect',op:'add',x:27,y:6,width:11,height:13},{shape:'rect',op:'subtract',x:31,y:10,width:3,height:4}]}
]
function setup(t){
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
 const art=fixture(),a=call('image.import',{name:'Rim panels',png:png(art).toString('base64')}).result.asset
 const input={assetId:a.id,layerId:a.layers[0].id}
 const packet=()=>call('reference_vision.packet',input).result
 const request=(p=packet())=>({...input,packetFingerprint:p.packetFingerprint,expectedVersion:p.reviewedVersion,parts:proposal})
 return {e,call,art,input,packet,request}
}
function masks(review){
 const sheet=decode(Buffer.from(review.data,'base64'))
 return review.layout.cells.slice(2).map(c=>region(sheet,c.x,c.y,c.width,c.height))
}
function score(parts,art){
 let tp=0,fp=0,fn=0
 for(let y=0;y<art.h;y++)for(let x=0;x<art.w;x++)for(let k=0;k<2;k++){
   const inPart=k===0?x>=4&&x<18&&y>=4&&y<18:x>=26&&x<39&&y>=5&&y<20&&!(x>=31&&x<34&&y>=10&&y<14)
   const expected=inPart&&get(art,x,y)[3]===255&&!(x===4&&y===8)
   const actual=get(parts[k],x,y)[3]===255
   if(actual&&expected)tp++
   else if(actual)fp++
   else if(expected)fn++
 }
 return {tp,fp,fn,precision:tp/(tp+fp),recall:tp/(tp+fn)}
}
test('opt-in single boundary pass improves authored rim recall without changing base or hole/exclusion',t=>{
 const {e,call,art,input,packet,request}=setup(t)
 call('selection.create_mask',{assetId:input.assetId,mode:'rectangle',x:4,y:8,width:1,height:1})
 const guard=call('protected_regions.save',{assetId:input.assetId,name:'Fixed outline pixel'}).result.regionId
 const req=request(packet()),base=call('reference_vision.review',req),newer=call('reference_vision.review',{...req,refineContours:true})
 const b=score(masks(base.result),art),n=score(masks(newer.result),art)
 assert.equal(base.version,newer.version)
 assert.ok(n.recall>b.recall,JSON.stringify({b,n}))
 assert.equal(n.fp,0)
 assert.equal(n.precision,1)
 assert.equal(n.tp-b.tp,newer.result.refinement.addedPixels)
 assert.ok(newer.result.refinement.unsafePixels>=1)
 assert.ok(newer.result.refinement.excludedPixels>=1)
 assert.ok(newer.result.parts.every(p=>p.contourAddedPixels>0))
 assert.deepEqual(masks(newer.result).map(m=>get(m,4,8)[3]),[0,0])
 assert.equal(get(masks(newer.result)[1],31,10)[3],0)
 assert.equal(e.call('reference_vision.apply',{...req,refineContours:true,fingerprint:base.result.fingerprint,approved:true}).error.code,'CONFLICT')
 const saved=call('reference_vision.apply',{...req,refineContours:true,fingerprint:newer.result.fingerprint,approved:true}).result
 assert.equal(call('render.preview',{assetId:saved.assetId}).result.data,png(art).toString('base64'))
 assert.equal(call('protected_regions.list',{assetId:saved.assetId}).result.regions[0].id,guard)
 assert.deepEqual(saved.refinement,newer.result.refinement)
 call('history.undo');assert.equal(e.call('asset.inspect',{assetId:saved.assetId}).ok,false)
 console.log(JSON.stringify({baseline:b,refined:n,metrics:newer.result.refinement}))
})

test('shared color between competing owners abstains; no iterative growth, guards or excluded pixels',()=>{
 const w=12,h=8,raw=bitmap(w,h),others=bitmap(w,h),protection=bitmap(w,h),before=bitmap(w,h)
 for(let y=1;y<7;y++)for(let x=1;x<11;x++){set(raw,x,y,[126,111,99,255]);set(before,x,y,[126,111,99,255])}
 const a={name:'First',image:bitmap(w,h)},b={name:'Second',image:bitmap(w,h)}
 for(let y=2;y<=5;y++)for(let x=2;x<=4;x++)set(a.image,x,y,[255,255,255,255])
 for(let y=2;y<=5;y++)for(let x=6;x<=8;x++)set(b.image,x,y,[255,255,255,255])
 set(protection,1,3,[255,255,255,255])
 // Same source tone under visible sibling; candidate is unsafe despite a
 // compatible color and exact seed neighbors.
 set(others,9,3,[126,111,99,255])
 const excluded=new Uint8Array(w*h);excluded[4*w+9]=1
 const stats=refineReferenceContours({w,h,raw,before,others,protection},[a,b],excluded)
 assert.ok(stats.contestedPixels>0)
 assert.ok(stats.unsafePixels>=2);assert.ok(stats.excludedPixels>=1)
 for(let y=2;y<=5;y++)assert.equal(get(a.image,5,y)[3]+get(b.image,5,y)[3],0)
 assert.equal(get(a.image,1,3)[3],0);assert.equal(get(b.image,9,3)[3],0);assert.equal(get(b.image,9,4)[3],0)
 assert.equal(get(b.image,10,3)[3],0)
 assert.ok(stats.addedPixels>0)
})

test('unassigned same-color interior strip never grows merely from one side; contested and residual ownership remain open',()=>{
 const w=18,h=10,raw=bitmap(w,h),others=bitmap(w,h),protection=bitmap(w,h),before=bitmap(w,h)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){set(raw,x,y,[110,85,73,255]);set(before,x,y,[110,85,73,255])}
 const a={name:'Body',image:bitmap(w,h)},b={name:'Other',image:bitmap(w,h)}
 for(let y=2;y<=7;y++)for(let x=2;x<=6;x++)set(a.image,x,y,[255,255,255,255])
 for(let y=2;y<=7;y++)for(let x=12;x<=15;x++)set(b.image,x,y,[255,255,255,255])
 const stats=refineReferenceContours({w,h,raw,before,others,protection},[a,b],new Uint8Array(w*h))
 // The otherwise indistinguishable same-tone residual strip is not a
 // silhouette or an enclosed gap; automatic continuation must abstain.
 assert.equal(stats.addedPixels,0)
 assert.ok(stats.abstainedPixels>0)
})

test('explicit subtract locks automatic refinement; a later explicit add still restores the authored pixel',t=>{
 const {call,input,request}=setup(t)
 const req=request(),edited=structuredClone(req)
 edited.parts[0].geometry.push({shape:'rect',op:'subtract',x:4,y:7,width:1,height:4})
 const guarded=call('reference_vision.review',{...edited,refineContours:true}).result
 for(let y=7;y<11;y++)assert.equal(get(masks(guarded)[0],4,y)[3],0)
 edited.parts[0].geometry.push({shape:'rect',op:'add',x:4,y:8,width:1,height:1})
 const restored=call('reference_vision.review',{...edited,refineContours:true}).result
 assert.equal(get(masks(restored)[0],4,8)[3],255)
 for(const y of [7,9,10])assert.equal(get(masks(restored)[0],4,y)[3],0)
 assert.notEqual(restored.fingerprint,guarded.fingerprint)
 // Zero-add preview still binds the explicit option via its stats.
 const narrow=structuredClone(req);narrow.parts=[{name:'A',geometry:[{shape:'rect',op:'add',x:8,y:8,width:1,height:1}]},{name:'B',geometry:[{shape:'rect',op:'add',x:30,y:8,width:1,height:1}]}]
 const plain=call('reference_vision.review',narrow).result,refined=call('reference_vision.review',{...narrow,refineContours:true}).result
 assert.equal(refined.refinement.addedPixels,0);assert.equal(refined.data,plain.data);assert.notEqual(refined.fingerprint,plain.fingerprint)
})

test('authored overlap diagnostics identify all pairs and native coordinates before any refinement, without writes',t=>{
 const {e,call,input,request}=setup(t)
 const q=request()
 q.parts=[
  {name:'Left',geometry:[{shape:'rect',op:'add',x:5,y:5,width:5,height:5}]},
  {name:'Middle',geometry:[{shape:'rect',op:'add',x:8,y:7,width:5,height:5}]},
  {name:'Right',geometry:[{shape:'rect',op:'add',x:9,y:8,width:5,height:5}]},
 ]
 const before=call('asset.inspect',{assetId:input.assetId}).result,version=call('workspace.inspect').version
 const errors=[]
 for(const refineContours of [false,true]){
  const r=e.call('reference_vision.review',{...q,refineContours})
  assert.equal(r.ok,false);assert.match(r.error.message,/Selected part regions overlap/)
  const data=JSON.parse(r.error.message.split('Selected part regions overlap: ')[1].split('. Resolve by')[0])
  assert.equal(data.pairs.length,3)
  assert.deepEqual(data.pairs[0],{parts:['Left','Middle'],count:6,first:[8,7],bounds:{x:8,y:7,width:2,height:3},
   runs:[{y:7,x:8,width:2},{y:8,x:8,width:2},{y:9,x:8,width:2}],omittedRuns:0})
  assert.deepEqual(data.pairs[1].first,[9,8]);assert.deepEqual(data.pairs[2].first,[9,8])
  assert.equal(data.uniquePixels,20)
  errors.push(r.error.message)
  const applied=e.call('reference_vision.apply',{...q,refineContours,fingerprint:'0'.repeat(64),approved:true})
  assert.equal(applied.error.message,r.error.message)
 }
 assert.equal(errors[0],errors[1])
 assert.equal(call('workspace.inspect').version,version)
 assert.deepEqual(call('asset.inspect',{assetId:input.assetId}).result,before)
})
