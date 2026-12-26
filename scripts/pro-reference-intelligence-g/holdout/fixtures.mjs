// Original authored raster test fixtures, no copied art or generated model.
// This source and its masks are frozen before measuring any classifier.
import {bitmap,set,png} from '../../../core/raster.js'
import {writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve,dirname} from 'node:path'
import {createHash} from 'node:crypto'
const out=resolve(process.argv[2]??'sample/pro-reference-intelligence-g/holdout')
mkdirSync(out,{recursive:true})
const C={
 wood:['#45382e','#79563c','#ad7950','#d3ab72'],
 glass:['#294a57','#3e7182','#77a5ad','#d2e1d4'],
 metal:['#30353c','#565b62','#8b9194','#bfc4bb'],
 ceramic:['#593638','#8f5749','#d18a65','#e6c2a0'],
 fabric:['#35455a','#586680','#8795a3','#c0bfd0'],
 shared:'#45464a',accent:'#e3c264',unknown:'#cf6786'
}
const classes=['wood','glass','metal','ceramic','fabric','other']
const labelColors=['#ed6f45','#41c1db','#9ba0b2','#dc8caa','#976cd5','#f4e36c']
const rgba=s=>[...Buffer.from(s.slice(1),'hex'),255]
const hash=b=>createHash('sha256').update(b).digest('hex')
const save=(name,im)=>{const b=png(im);mkdirSync(dirname(join(out,name)),{recursive:true});writeFileSync(join(out,name),b);return hash(b)}
function art(w,h){
 const im=bitmap(w,h),owners=new Int8Array(w*h).fill(-1)
 const pixel=(x,y,label,color)=>{if(x<0||y<0||x>=w||y>=h)throw Error('fixture clipping');set(im,x,y,rgba(color));owners[y*w+x]=classes.indexOf(label)}
 const rect=(label,color,x,y,width,height)=>{for(let v=y;v<y+height;v++)for(let u=x;u<x+width;u++)pixel(u,v,label,color)}
 const poly=(label,color,pts)=>{
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   let inside=false;const px=x+.5,py=y+.5
   for(let i=0,j=pts.length-1;i<pts.length;j=i++){
    const [xi,yi]=pts[i],[xj,yj]=pts[j]
    if((yi>py)!==(yj>py)&&px<(xj-xi)*(py-yi)/(yj-yi)+xi)inside=!inside
   }
   if(inside)pixel(x,y,label,color)
  }
 }
 const mask=(label,white=false)=>{const b=bitmap(w,h);for(let i=0;i<owners.length;i++)if(owners[i]===classes.indexOf(label))set(b,i%w,Math.floor(i/w),rgba(white?'#ffffff':labelColors[owners[i]]));return b}
 return {im,w,h,owners,pixel,rect,poly,mask}
}
function item(slug,name,w,h,draw,parts,protectedPoint,occluder){
 const a=art(w,h);draw(a)
 const label=bitmap(w,h),ambiguity=bitmap(w,h),sharedColors=new Map()
 for(let i=0;i<a.owners.length;i++)if(a.owners[i]>=0){
  const color='#'+a.im.data.subarray(i*4,i*4+3).toString('hex'),k=a.owners[i]
  if(!sharedColors.has(color))sharedColors.set(color,new Set());sharedColors.get(color).add(k)
  set(label,i%w,Math.floor(i/w),rgba(labelColors[k]))
 }
 let shared=0
 for(let i=0;i<a.owners.length;i++)if(a.owners[i]>=0&&sharedColors.get('#'+a.im.data.subarray(i*4,i*4+3).toString('hex')).size>1){set(ambiguity,i%w,Math.floor(i/w),[255,255,255,255]);shared++}
 const record={slug,name,w,h,source:'Independent original synthetic pixel artwork; authored for this QA, not third-party asset or model',sourceHash:save(slug+'/source.png',a.im),truthHash:save(slug+'/truth.png',label),sharedHash:save(slug+'/shared-colors.png',ambiguity),sharedPixels:shared,protectedPoint,occluder,classes:{},parts}
 for(const k of classes){const n=[...a.owners].filter(v=>v===classes.indexOf(k)).length;if(n)record.classes[k]={pixels:n,maskHash:save(slug+'/truth-'+k+'.png',a.mask(k,true))}}
 // Predeclared swatches are explicitly calculated from author-owned material labels,
 // not an automatic guess and not a learned classifier. Shared RGB is declared
 // for every material to which it objectively belongs; no label tuning.
 for(const p of parts){
  const k=classes.indexOf(p.name),s=new Set()
  for(let i=0;i<a.owners.length;i++)if(a.owners[i]===k)s.add('#'+a.im.data.subarray(i*4,i*4+3).toString('hex'))
  p.allowedColors=[...s].sort()
  for(const {x,y} of p.seeds){
   if(a.owners[y*w+x]!==k)throw Error(slug+' seed is not in its author-defined part')
   const rgb='#'+a.im.data.subarray((y*w+x)*4,(y*w+x)*4+3).toString('hex')
   if(sharedColors.get(rgb).size!==1)throw Error(slug+' seed is ambiguous')
  }
 }
 return {record,a}
}
const items=[
 item('survey-gauge','Wood-cased field survey gauge',48,44,a=>{
  const {poly:P,rect:R,pixel:p}=a,W=C.wood,G=C.glass,M=C.metal
  P('wood',W[0],[[5,7],[36,7],[42,12],[42,34],[37,37],[5,37],[3,34],[3,11]])
  P('wood',W[2],[[5,9],[35,9],[35,34],[5,34]])
  P('wood',W[1],[[36,9],[40,13],[40,32],[36,35]])
  R('wood',W[3],7,10,23,2);R('wood',W[1],8,31,25,2)
  // Glass dial framed by dark iron, overlapping wood. Same exact tone is
  // assigned to wooden edge and adjacent iron rim in the final visible art.
  R('wood',C.shared,7,15,2,13);R('metal',C.shared,9,14,2,14)
  R('metal',M[0],11,12,23,19);R('metal',M[2],12,13,21,2)
  R('glass',G[2],13,15,19,14);R('glass',G[1],13,21,19,8)
  R('glass',G[0],13,27,19,2);R('glass',G[3],15,16,2,3)
  P('metal',M[0],[[21,24],[28,17],[29,18],[24,25],[24,26],[22,27]])
  R('metal',M[2],21,23,3,3);p(22,24,'other',C.accent)
  R('metal',M[1],36,17,4,5);R('metal',M[2],36,17,4,1)
  R('wood',W[3],5,12,2,2);p(8,32,'other',C.unknown)
 },[{name:'wood',seeds:[{x:7,y:11}]},{name:'glass',seeds:[{x:19,y:18}]},{name:'metal',seeds:[{x:12,y:13},{x:37,y:18}]}],{x:15,y:16},null),
 item('brew-kettle','Ceramic brewing kettle with metal lid and wooden handle',48,44,a=>{
  const {poly:P,rect:R,pixel:p}=a,K=C.ceramic,M=C.metal,W=C.wood
  P('ceramic',K[0],[[13,14],[29,14],[35,19],[38,25],[36,34],[31,37],[13,37],[8,33],[6,25],[9,19]])
  P('ceramic',K[1],[[13,16],[28,16],[33,20],[35,27],[33,33],[29,35],[13,35],[9,31],[8,25],[11,20]])
  P('ceramic',K[2],[[12,19],[20,17],[27,19],[29,26],[25,31],[12,31],[10,27]])
  R('ceramic',K[3],13,21,4,2);R('ceramic',C.shared,10,30,3,2)
  // Spout retains true ceramic color, not a metal pipe inferred from form.
  P('ceramic',K[0],[[8,23],[3,20],[2,14],[5,13],[8,18],[12,19],[13,23]])
  P('ceramic',K[2],[[4,16],[6,19],[10,21],[8,22],[5,19]])
  P('metal',M[0],[[13,13],[17,10],[28,10],[32,13],[31,16],[13,16]])
  P('metal',M[2],[[15,12],[18,11],[28,11],[30,13],[16,14]])
  R('metal',M[1],20,8,5,3);R('metal',M[3],21,8,2,1)
  R('metal',C.shared,13,30,7,2)
  // Handle and supports over the body intentionally occlude rim.
  P('wood',W[0],[[31,18],[36,16],[43,18],[45,24],[41,29],[36,29],[34,26],[39,25],[40,21],[36,20],[33,22]])
  P('wood',W[2],[[35,18],[40,18],[43,21],[43,24],[41,26],[38,26],[41,23],[40,20],[35,20]])
  R('metal',M[1],31,19,4,3);R('metal',M[2],32,19,2,1)
  p(23,20,'other',C.accent);p(29,33,'other',C.unknown)
 },[{name:'ceramic',seeds:[{x:19,y:25}]},{name:'metal',seeds:[{x:18,y:12}]},{name:'wood',seeds:[{x:40,y:19}]}],{x:13,y:21},{x:24,y:23,width:3,height:4,color:'#222f33'}),
 item('field-satchel','Canvas messenger satchel with iron buckle and timber ruler',48,44,a=>{
  const {poly:P,rect:R,pixel:p}=a,F=C.fabric,M=C.metal,W=C.wood
  // Visible strap and pouch, with separate occluded buckle material.
  P('fabric',F[0],[[14,7],[19,5],[31,7],[36,13],[35,16],[31,16],[29,11],[19,9],[16,12],[16,19],[12,19]])
  P('fabric',F[2],[[16,8],[20,6],[30,8],[33,12],[32,13],[28,9],[20,8],[16,11]])
  P('fabric',F[0],[[8,17],[35,17],[39,22],[39,35],[35,39],[8,39],[6,35],[6,20]])
  P('fabric',F[1],[[8,19],[34,19],[37,22],[37,34],[34,37],[8,37],[8,21]])
  P('fabric',F[2],[[9,19],[34,19],[35,24],[26,28],[9,25]])
  Lfabric: for(let i=0;i<4;i++)R('fabric',F[1],11+i*5,31+(i%2),3,1)
  R('fabric',C.shared,20,23,4,9);R('metal',C.shared,24,23,3,9)
  R('metal',M[0],22,26,10,8);R('metal',M[2],23,27,8,6);R('fabric',F[1],25,28,4,4)
  R('metal',M[3],23,27,7,1);p(28,30,'other',C.accent)
  P('wood',W[0],[[36,14],[40,13],[42,31],[38,34],[36,28]])
  P('wood',W[3],[[37,15],[39,14],[40,31],[38,32]])
  R('wood',W[1],38,19,2,1);R('wood',W[1],39,24,2,1)
  p(11,35,'other',C.unknown)
 },[{name:'fabric',seeds:[{x:13,y:21},{x:20,y:7}]},{name:'metal',seeds:[{x:24,y:27}]},{name:'wood',seeds:[{x:38,y:15}]}],{x:28,y:30},null)
]
// Separate planar silhouette control: hand-drawn native ironwork, not derived
// from the segmentation test families. Transparent apertures are real empty
// texels; a unique warm rivet is retained by exact projection. Independent
// mathematical oracle uses forward per-column scatter to explicitly declared
// target anchors, not production inverse raster sampling.
const lattice=art(64,48)
const {rect:R,poly:P,pixel:p}=lattice,M=C.metal
R('metal',M[0],5,8,24,3);R('metal',M[0],5,29,24,3)
R('metal',M[1],5,10,3,20);R('metal',M[1],26,10,3,20)
R('metal',M[2],6,8,22,1);R('metal',M[2],5,11,1,17)
R('metal',M[1],11,11,2,18);R('metal',M[1],17,11,2,18);R('metal',M[1],22,11,2,18)
P('metal',M[2],[[8,20],[11,17],[14,20],[11,23]])
P('metal',M[2],[[14,20],[17,17],[20,20],[17,23]])
P('metal',M[2],[[20,20],[23,17],[26,20],[23,23]])
p(27,30,'other',C.accent)
const oracle=bitmap(64,48),x0=5,y0=8,w0=24,h0=24,tx=34,ty=11,shear=5
for(let col=0;col<w0;col++){
 const dy=Math.round(shear*(col+.5)/w0)
 for(let y=0;y<h0;y++){
  const i=((y0+y)*lattice.w+x0+col)*4
  lattice.im.data.copy(oracle.data,((ty+y+dy)*oracle.w+tx+col)*4,i,i+4)
 }
}
const control={slug:'ironwork-lattice',sourceHash:save('ironwork-lattice/source.png',lattice.im),oracleHash:save('ironwork-lattice/oracle.png',oracle),sourceRect:{x:x0,y:y0,width:w0,height:h0},target:[[tx,ty],[tx+w0,ty+shear],[tx,ty+h0]],oracle:'Forward scatter: each exact source column retains every native texel, translated by its center shear rounding. No hidden geometry or filling apertures.',negativeTarget:[[tx,ty],[tx+w0-2,ty+shear],[tx,ty+h0]]}
// Distinct predeclared training-only swatches, no holdout origin/coordinates or
// target material labels are used by the appearance matcher at test time.
const training=[];
const trainRamp={wood:['#805438','#a66e45','#c18b5b'],glass:['#366778','#569ba5','#91bbc0'],metal:['#454951','#666e73','#979b9a']}
for(const material of ['wood','glass','metal'])for(const variant of [0,1]){
 const b=art(18,16),r=trainRamp[material]
 for(let y=4;y<10;y++)for(let x=4+variant;x<10+variant;x++){
  const k=material==='wood'?Math.floor((y-4)/2):material==='glass'?Math.min(2,Math.floor((x-4-variant)/2)):((x+y+variant)%5<2?0:(x+y+variant)%5<4?1:2)
  b.pixel(x,y,material,r[variant?(k+1)%3:k])
 }
 b.pixel(15,12,'other',variant?'#ba7496':'#c24870')
 const slug='training/'+material+'-'+variant+'.png';training.push({slug,material,sourceHash:save(slug,b.im),sample:{x:4+variant,y:4,width:6,height:6}})
}
const index={schema:'spriteforge-independent-holdout-g-v1',license:'Original benchmark fixtures authored for this repository; no third-party art, model output or external asset. Repository license applies.',labelLegend:Object.fromEntries(classes.map((s,i)=>[s,labelColors[i]])),sharedColorPolicy:'All exact RGBs used by >1 author-owned visible classes are ambiguous without explicit part evidence; shared pixels are expected residual for strict swatches, and unknown classes should not be automatically accepted.',fixtures:items.map(i=>i.record),control,training}
writeFileSync(join(out,'frozen-manifest.json'),JSON.stringify(index,null,2)+'\n')
console.log(JSON.stringify({fixtures:items.map(i=>[i.record.slug,i.record.classes,i.record.sharedPixels]),control,training:training.length}))
