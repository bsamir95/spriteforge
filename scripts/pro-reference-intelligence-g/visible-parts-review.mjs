// Source-only actual reference review, intentional human-specified visible masks.
// The three restored yarn pixels have support in the original high-res reference.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {Engine} from '../../core/index.js'
import {bitmap,blit,bounds,decode,png,resize} from '../../core/raster.js'
import {oklab,rgbNumber} from '../../core/adaptive-palette.js'
const root='sample/pro-reference-intelligence-g',out=process.argv[2]??join(root,'visible-parts')
fs.mkdirSync(out,{recursive:true})
const sha=b=>createHash('sha256').update(b).digest('hex'), bytes=s=>Buffer.from(s,'base64')
const source=fs.readFileSync(join(root,'prepared/reference-holdouts.spriteforge')),profile=JSON.parse(fs.readFileSync('sample/pro-style-world-f/style-profile.json'))
const e=new Engine(':memory:'),call=(t,a={})=>{const r=e.call(t,a);assert.ok(r.ok,t+': '+r.error?.message);return r}
const palette=(...inks)=>new Set(inks.map(x=>'#'+x)), hexAt=(r,i)=>'#'+r.data.subarray(i,i+3).toString('hex')
const woods=palette('794441','9c543b','4e3336','cf874a','ac6550','514036','b57557','79563f','e2b765','d18a65','ad7950','db9c73','d2a36a')
const iron=palette('373b40','52575c','7b8080','aaac9c','232932')
const yarn=palette('eef0df','e3cea0','f1cba0','f1e1bf')
const glass=palette('64798a','6a9ba0','92a9b1','3c7080','6c8390','c0d4d0','b2d1c2','adc3c1','294a57')
const clay=palette('9c543b','ac6550','d18a65','b57557','db9c73','cf874a')
const order=arr=>[...new Set(arr)].sort((a,b)=>oklab(rgbNumber(a))[0]-oklab(rgbNumber(b))[0])
function inkMask(r,fn){const m=bitmap(r.w,r.h);for(let y=0;y<r.h;y++)for(let x=0;x<r.w;x++){const i=(y*r.w+x)*4;if(r.data[i+3]===255&&fn(x,y,hexAt(r,i)))m.data.writeUInt32BE(0xffffffff,i)}return m}
const specs={
 'spinning-wheel':[
  {name:'Reviewed rim and stand timber',role:'wood',filter:(x,y,c)=>woods.has(c)&&(x>=25&&y<=30||x>=15&&x<=29&&y>=31&&y<=36),detail:['#302b2b','#514036','#79563f','#9c543b','#ad7950','#cf874a','#d2a36a','#e3cea0']},
  {name:'Reviewed visible iron fittings',role:'metal',filter:(x,y,c)=>iron.has(c)&&(x<=20&&y>=20&&y<=27||x>=29&&x<=37&&y>=31&&y<=43),detail:['#232932','#373b40','#52575c','#64798a','#7b8080','#aaac9c']},
  {name:'Visible thread highlights',role:null,filter:(x,y,c)=>yarn.has(c)&&x<=23&&y>=12&&y<=25}
 ],
 'greenhouse':[
  {name:'Visible cool glass samples',role:'glass',filter:(x,y,c)=>glass.has(c)&&y>=12&&y<=44,detail:['#294a57','#3c7080','#64798a','#6a9ba0','#92a9b1','#b2d1c2','#c0d4d0']},
  {name:'Reviewed front timber door',role:'wood',filter:(x,y,c)=>woods.has(c)&&x>=17&&x<=35&&y>=38&&y<=56,detail:['#302b2b','#514036','#79563f','#9c543b','#ad7950','#cf874a','#d2a36a','#e3cea0']},
  {name:'Visible terracotta plinth',role:'brick',filter:(x,y,c)=>clay.has(c)&&x>=40&&y>=54&&y<=65,detail:['#4e3336','#794441','#9c543b','#ac6550','#b57557','#d18a65','#db9c73']}
 ]
}
const written=(name,r)=>fs.writeFileSync(join(out,name),png(r))
try{
 const pid=call('project.import_file',{data:source.toString('base64')}).result.id
 const go=(t,a={})=>call(t,{projectId:pid,...a}),p=()=>e.store.load(pid).p,v=()=>e.store.row(pid).version
 assert.deepEqual(go('style_profile.export').result.profile,profile)
 const report=[],sourceMeta={};let wheelCandidate
 for(const [key,parts] of Object.entries(specs)){
  const a=Object.values(p().assets).find(a=>a.name===key+' · native prepared baseline'),id=a.id,base=structuredClone(a),before=e.store.render(a)
  const masks=parts.map(o=>inkMask(before,o.filter)),args={assetId:id,layerId:a.layers[0].id,parts:parts.map((o,i)=>({name:o.name,mask:png(masks[i]).toString('base64')})),expectedVersion:v()}
  const review=go('reference_component.multi_preview',args);assert.equal(review.version,v())
  fs.writeFileSync(join(out,key+'-layer-review.png'),bytes(review.result.data))
  const saved=go('reference_component.multi_apply',{...args,fingerprint:review.result.fingerprint}).result,splitId=saved.assetId,split=p().assets[splitId]
  assert.deepEqual(e.store.render(split).data,before.data); assert.deepEqual(p().assets[id],base)
  go('layer.update',{assetId:splitId,layerId:saved.residualLayerId,patch:{name:'Unassigned or ambiguous visible remainder'}})
  const adaptParts=parts.flatMap((x,i)=>x.role?[{layerId:saved.parts[i].layerId,projectMaterial:x.role,mode:'absolute-lightness'}]:[])
  const detailParts=parts.flatMap((x,i)=>x.role?[{layerId:saved.parts[i].layerId,projectMaterial:x.role,mode:'absolute-lightness',detailPalette:order(x.detail)}]:[])
  const simpleArgs={assetId:splitId,parts:adaptParts,expectedVersion:v()},detailArgs={assetId:splitId,parts:detailParts,expectedVersion:v()}
  const simple=go('reference_style.adapt_preview',simpleArgs).result, detail=go('reference_style.adapt_preview',detailArgs).result
  const four=decode(bytes(simple.after)),detailed=decode(bytes(detail.after))
  const board=bitmap(before.w*3+8,before.h);blit(board,before,0,0);blit(board,four,before.w+4,0);blit(board,detailed,before.w*2+8,0)
  written(key+'-material-comparison-native.png',board);written(key+'-material-comparison-4x.png',resize(board,board.w*4,board.h*4))
  // New copy is a review candidate, not default or approved art. Only the
  // explicitly reviewed visible masks can vary. Source and residual preserved.
  const snapshot=structuredClone(p().assets[splitId]),candidate=go('reference_style.adapt_apply',{...detailArgs,fingerprint:detail.fingerprint,approved:true,name:key+' · detailed role review candidate'}).result.assetId
  assert.deepEqual(p().assets[splitId],snapshot);assert.deepEqual(p().assets[id],base)
  for(let i=0;i<before.data.length;i+=4){
   assert.equal(before.data[i+3],detailed.data[i+3])
   if(!masks.some(m=>m.data[i+3]))assert.equal(before.data.readUInt32BE(i),detailed.data.readUInt32BE(i))
  }
  for(const lid of [id,splitId,candidate])sourceMeta[lid]=p().assets[lid]
  const metrics=r=>({changed:r.changedPixels,collapsed:r.collapsedEdges.count,reversed:r.reversedEdges.count,collapseFraction:r.collapseFraction,warnings:r.warnings,partDetails:r.parts.map(x=>({name:x.layerName,detailContrast:x.detailContrast}))})
  report.push({key,sourceId:id,splitId,candidate,reviewed:saved.selectedPixels,unassigned:saved.residualPixels,parts:saved.parts.map(({name,pixels,layerId})=>({name,pixels,layerId})),sourceUnchanged:true,splitCompositeExact:true,fourTone:metrics(simple),detail:metrics(detail),allAlphaPreserved:true,automaticRecognition:false})
  if(key==='spinning-wheel')wheelCandidate={splitId,before}
 }
 // Specific interrupted thread path, explicitly reviewed against high-res source.
 // The existing editor draws three missing structural pixels, not an inferred shape.
 const raw=decode(fs.readFileSync(join(root,'source/spinning-wheel.png')))
 const threshold=bitmap(raw.w,raw.h);for(let i=0;i<raw.data.length;i+=4)if(raw.data[i+3]>=128)threshold.data[i+3]=255
 const box=bounds(threshold), target=bounds(wheelCandidate.before)
 const repairPoints=[[19,14],[15,18],[14,19]],evidence=[]
 for(const [x,y] of repairPoints){
  const u=x-target.x,w=y-target.y, sx0=box.x+Math.floor(u*box.w/target.w),sx1=box.x+Math.floor((u+1)*box.w/target.w),sy0=box.y+Math.floor(w*box.h/target.h),sy1=box.y+Math.floor((w+1)*box.h/target.h)
  let opaque=0,bright=0,n=0
  for(let yy=sy0;yy<sy1;yy++)for(let xx=sx0;xx<sx1;xx++){const i=(yy*raw.w+xx)*4;n++;if(raw.data[i+3]>=128){opaque++;if(raw.data[i]>180&&raw.data[i+1]>150&&raw.data[i+2]>100)bright++}}
  assert.ok(opaque/n>=.25&&bright/n>=.2);assert.equal(wheelCandidate.before.data[(y*56+x)*4+3],0)
  evidence.push({x,y,opaqueCoverage:opaque/n,brightCoverage:bright/n})
 }
 const repairId=go('asset.duplicate',{assetId:wheelCandidate.splitId,name:'Spinning wheel · reviewed thread connectivity'}).result.assetId
 const lineLayer=go('layer.create',{assetId:repairId,name:'Reviewed visible yarn repair'}).result.layerId
 for(const [x,y] of repairPoints)go('draw.set_pixel',{assetId:repairId,layerId:lineLayer,x,y,color:'#e3cea0'})
 const repaired=e.store.render(p().assets[repairId]),b=wheelCandidate.before,changed=[]
 for(let i=0;i<b.data.length;i+=4)if(b.data.readUInt32BE(i)!==repaired.data.readUInt32BE(i))changed.push([(i/4)%56,Math.floor(i/4/56)])
 assert.deepEqual(changed,repairPoints)
 function connected(img){
  const pts=[[22,12], [21,13], [20,14], [18,15],[17,16],[16,17],[15,18],[14,19],[13,19],[12,20],[11,21]]
  // Use an explicit narrow corridor around the visible thread. Any other
  // bright body path bypass is deliberately outside this authored check.
  const set=new Set();for(const [x,y] of pts)for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const a=x+dx,c=y+dy;if(img.data[(c*56+a)*4+3])set.add(c*56+a)}
  const start=12*56+22,goal=21*56+11,seen=new Set([start]),q=[start]
  for(const i of q){const x=i%56,y=Math.floor(i/56);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const j=(y+dy)*56+x+dx;if(set.has(j)&&!seen.has(j)){seen.add(j);q.push(j)}}}
  return seen.has(goal)
 }
 // Avoid claiming a universal topology test: check the three truly missing
 // cells and the exact source-supported restoration, not hidden spokes.
 const threadBoard=bitmap(116,56);blit(threadBoard,b,0,0);blit(threadBoard,repaired,60,0)
 written('wheel-thread-compare-native.png',threadBoard);written('wheel-thread-compare-4x.png',resize(threadBoard,464,224))
 const portable=bytes(go('project.export_file').result.data);fs.writeFileSync(join(out,'reference-intelligence-review.spriteforge'),portable)
 const restored=call('project.import_file',{data:portable.toString('base64')}).result.id, restoredP=e.store.load(restored).p
 let exactLayers=0
 for(const a of Object.values(p().assets)){assert.deepEqual(e.store.render(restoredP.assets[a.id]).data,e.store.render(a).data);for(const l of a.layers){assert.deepEqual(e.store.render(restoredP.assets[a.id],0,l.id).data,e.store.render(a,0,l.id).data);exactLayers++}}
 fs.writeFileSync(join(out,'visible-review-proof.json'),JSON.stringify({sourceSha256:sha(source),referenceRoles:report,threadRepair:{id:repairId,changed,evidence,connectedBefore:connected(b),connectedAfter:connected(repaired),sourceUntouched:true,explicitManualRepair:true},portable:{assets:Object.keys(p().assets).length,exactLayers}},null,2)+'\n')
 console.log(JSON.stringify({report,threadRepair:{changed,evidence,connectedBefore:connected(b),connectedAfter:connected(repaired)},exactLayers},null,2))
}finally{e.store.db.close()}
