// Independent original native part-authoring holdout. No production source edits.
// Shapes and ownership are fixed before any candidate is evaluated.
import {bitmap,set,png} from '../../../core/raster.js'
import {writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve,dirname} from 'node:path'
import {createHash} from 'node:crypto'
const out=resolve(process.argv[2]??'sample/pro-reference-intelligence-h/holdout')
mkdirSync(out,{recursive:true})
const hash=b=>createHash('sha256').update(b).digest('hex')
const rgb=c=>[...Buffer.from(c.slice(1),'hex'),255]
const save=(p,im)=>{const b=png(im);mkdirSync(dirname(join(out,p)),{recursive:true});writeFileSync(join(out,p),b);return hash(b)}
const palette={outline:'#302f34',wood0:'#4e3c33',wood1:'#79543c',wood2:'#ad7650',wood3:'#d6a571',iron0:'#363e46',iron1:'#69747b',iron2:'#b1b5a6',
 wool0:'#a5865d',wool1:'#dfc990',roof0:'#573947',roof1:'#915044',roof2:'#c27854',roof3:'#e1a577',wall0:'#a58b77',wall1:'#d1bda0',wall2:'#e5d4b9',
 glass0:'#294c55',glass1:'#427d84',glass2:'#88b3ac',plant0:'#2a473c',plant1:'#497044',plant2:'#80a159',plant3:'#b1bd73',pot0:'#6e433c',pot1:'#a5624a',pot2:'#d38a62',
 flower0:'#96536f',flower1:'#d48ba1',flower2:'#f0c2c3',gold:'#e6be70'}
function artist(w,h,labels){
 const im=bitmap(w,h),own=new Int8Array(w*h).fill(-1)
 function p(label,color,x,y){if(x<0||y<0||x>=w||y>=h)throw Error('clip');const k=labels.indexOf(label);assert(k>=0,label);set(im,x,y,rgb(palette[color]??color));own[y*w+x]=k}
 function assert(ok,m){if(!ok)throw Error(m)}
 function r(l,c,x,y,W,H){for(let j=y;j<y+H;j++)for(let i=x;i<x+W;i++)p(l,c,i,j)}
 function poly(l,c,pts){for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  let inside=false;const px=x+.5,py=y+.5
  for(let i=0,j=pts.length-1;i<pts.length;j=i++){
   const [xi,yi]=pts[i],[xj,yj]=pts[j]
   if((yi>py)!==(yj>py)&&px<(xj-xi)*(py-yi)/(yj-yi)+xi)inside=!inside
  }if(inside)p(l,c,x,y)
 }}
 function e(l,c,cx,cy,rx,ry,inner=false){for(let y=0;y<h;y++)for(let x=0;x<w;x++){const d=((x-cx)/rx)**2+((y-cy)/ry)**2;if(d<=1&&(!inner||d>=.58))p(l,c,x,y)}}
 function line(l,c,x0,y0,x1,y1,size=1){let dx=Math.abs(x1-x0),sx=x0<x1?1:-1,dy=-Math.abs(y1-y0),sy=y0<y1?1:-1,err=dx+dy;for(;;){r(l,c,x0,y0,size,size);if(x0===x1&&y0===y1)break;const n=2*err;if(n>=dy){err+=dy;x0+=sx}if(n<=dx){err+=dx;y0+=sy}}}
 return {im,own,w,h,labels,p,r,poly,e,line}
}
function item(slug,name,w,h,labels,draw,anchors,primary,protectedPoint){
 const a=artist(w,h,labels);draw(a)
 const colors=['#ed6f45','#41c1db','#a7aab2','#de8bad','#956ad4','#f2d35c'],truth=bitmap(w,h),shared=bitmap(w,h),ownersByRgb=new Map()
 for(let i=0;i<a.own.length;i++)if(a.own[i]>=0){let k=a.own[i],c='#'+a.im.data.subarray(i*4,i*4+3).toString('hex');if(!ownersByRgb.has(c))ownersByRgb.set(c,new Set());ownersByRgb.get(c).add(k);set(truth,i%w,Math.floor(i/w),rgb(colors[k]))}
 let sharedN=0;for(let i=0;i<a.own.length;i++)if(a.own[i]>=0&&ownersByRgb.get('#'+a.im.data.subarray(i*4,i*4+3).toString('hex')).size>1){set(shared,i%w,Math.floor(i/w),[255,255,255,255]);sharedN++}
 const parts=labels.map((name,k)=>{
  const mask=bitmap(w,h),c=new Set();let count=0
  for(let i=0;i<a.own.length;i++)if(a.own[i]===k){set(mask,i%w,Math.floor(i/w),[255,255,255,255]);count++;c.add('#'+a.im.data.subarray(i*4,i*4+3).toString('hex'))}
  const [x,y]=anchors[k];if(a.own[y*w+x]!==k)throw Error(slug+' anchor mismatch '+name)
  const safeSeed=ownersByRgb.get('#'+a.im.data.subarray((y*w+x)*4,(y*w+x)*4+3).toString('hex')).size===1
  return {name,pixels:count,maskHash:save(slug+'/truth-'+name+'.png',mask),anchor:{x,y},strictSeedUnambiguous:safeSeed,allowedColors:[...c].sort()}
 })
 return {slug,name,w,h,sourceHash:save(slug+'/source.png',a.im),truthHash:save(slug+'/truth.png',truth),sharedHash:save(slug+'/shared.png',shared),sharedPixels:sharedN,protectedPoint,primary,parts,labelLegend:Object.fromEntries(labels.map((l,i)=>[l,colors[i]]))}
}
const fixtures=[
 item('rope-winch','Timber rope hoist with open wheel and hook',72,62,['frame','wheel','axle','rope','hook'],a=>{
 const {r:R,poly:P,line:L,e:E,p}=a
 // Frame with three-quarter base and open background through bracing.
 P('frame','outline',[[7,45],[51,45],[64,51],[64,57],[13,58],[6,54]])
 P('frame','wood2',[[8,46],[50,46],[62,51],[12,53],[8,52]])
 P('frame','wood1',[[12,54],[62,52],[62,56],[13,57]])
 L('frame','wood3',9,46,43,46);L('frame','wood0',17,55,48,53)
 P('frame','outline',[[12,8],[19,6],[23,8],[23,47],[17,51],[11,49]])
 P('frame','wood2',[[13,9],[18,7],[20,9],[20,47],[16,49],[13,48]])
 P('frame','wood0',[[21,9],[22,8],[22,47],[21,48]])
 L('frame','wood3',13,12,13,34);L('frame','wood1',16,13,16,45)
 P('frame','outline',[[46,8],[51,6],[56,8],[56,47],[51,50],[45,47]])
 P('frame','wood2',[[47,9],[51,7],[53,9],[53,46],[50,48],[47,46]])
 P('frame','wood0',[[54,9],[55,8],[55,47],[54,48]])
 P('frame','outline',[[12,8],[50,5],[57,8],[57,12],[12,16],[10,13]])
 P('frame','wood3',[[13,9],[50,6],[56,8],[15,12]])
 P('frame','wood1',[[12,13],[56,9],[56,11],[12,15]])
 P('frame','wood0',[[14,40],[30,22],[33,24],[19,43]]);L('frame','wood2',16,39,29,24)
 // Genuine ring with transparent gaps; the parts share wood tones.
 E('wheel','outline',33,28,16,19,true);E('wheel','wood1',33,28,15,18,true)
 for(const [x,y] of [[33,11],[44,15],[47,27],[43,42],[33,46],[22,41],[19,27],[23,15]])L('wheel','wood2',32,27,x,y,2)
 E('wheel','wood2',33,28,14,17,true)
 L('wheel','wood3',22,16,30,11);L('wheel','wood3',30,11,35,11)
 L('wheel','wood0',45,21,46,33)
 E('axle','iron0',33,28,4,5);E('axle','iron1',33,27,3,3);L('axle','iron2',31,26,33,26)
 P('axle','iron0',[[35,29],[42,35],[42,40],[38,40],[39,36],[33,31]])
 L('axle','iron2',35,30,40,35)
 // Rope traverses empty space; exposed hook is separate dark metal.
 L('rope','wool0',49,10,64,16);L('rope','wool1',49,9,64,15);L('rope','wool0',64,16,64,39)
 R('rope','wool1',64,27,1,11);R('rope','gold',64,39,2,2)
 P('hook','iron0',[[63,40],[66,40],[66,45],[64,49],[60,49],[58,46],[58,43],[61,43],[61,46],[63,46],[64,44]])
 L('hook','iron1',60,47,63,47);p('hook','iron2',60,46)
 },[[13,20],[24,28],[31,26],[64,31],[63,46]],'wheel',{x:64,y:39}),
 item('corner-apothecary','Small apothecary with roof, walls, door, windows and striped cloth cover',96,80,['roof','wall','trim','door','window','awning'],a=>{
 const {r:R,poly:P,line:L,p}=a
 P('wall','outline',[[11,29],[60,27],[86,39],[86,66],[70,75],[10,75],[7,68],[7,35]])
 P('wall','wall1',[[11,35],[58,35],[58,70],[11,70]])
 P('wall','wall0',[[60,34],[84,40],[84,65],[61,71]])
 P('wall','iron1',[[10,68],[58,68],[58,73],[11,73]])
 P('wall','iron0',[[60,69],[84,63],[84,66],[61,72]])
 R('wall','wall2',12,43,18,3);R('wall','wall0',15,60,14,2);L('wall','wall2',62,41,79,45)
 // Strong continuous roof ridge, visible front and side.
 P('roof','outline',[[7,31],[22,9],[63,9],[90,27],[88,36],[63,44],[59,39],[6,39],[4,35]])
 P('roof','roof1',[[8,32],[23,11],[62,11],[60,36],[8,36]])
 P('roof','roof0',[[63,12],[88,28],[85,35],[62,42],[61,37]])
 L('roof','roof3',23,11,61,11)
 for(let y=16;y<=31;y+=5){L('roof','roof2',20-(y-16)/5*3,y,60,y);L('roof','roof0',21-(y-16)/5*3,y+2,59,y+2)}
 L('roof','roof3',8,32,17,20);L('roof','roof2',63,16,86,29)
 P('trim','wood0',[[9,38],[60,38],[63,40],[59,43],[9,43]])
 R('trim','wood2',11,39,48,2)
 R('trim','wood0',12,43,3,25);R('trim','wood2',12,43,1,25)
 R('trim','wood0',55,42,4,27);L('trim','wood2',55,43,55,66)
 P('trim','wood0',[[60,40],[84,35],[84,38],[60,43]])
 // Door and trim share identical wood color, but are different parts.
 P('door','outline',[[35,51],[40,46],[48,46],[53,51],[53,70],[35,70]])
 P('door','wood1',[[37,52],[41,48],[47,48],[51,52],[51,69],[37,69]])
 L('door','wood2',39,52,39,68);L('door','wood0',44,49,44,69);L('door','wood3',48,57,48,66)
 R('door','gold',47,58,2,2)
 // Window units in disconnected façade locations; structure keeps opening geometry.
 R('window','outline',17,48,14,15);R('window','glass1',19,50,10,11)
 R('window','glass2',19,50,3,5);R('window','glass0',23,56,6,5)
 R('window','wood0',23,50,2,11);R('window','wood0',19,55,10,1)
 P('window','outline',[[66,45],[79,42],[80,56],[66,60]])
 P('window','glass1',[[68,47],[78,44],[78,55],[68,58]])
 L('window','glass2',68,47,76,45);L('window','wood0',72,46,72,57)
 p('window','glass2',20,51)
 // Independent visible cloth awning attached to front edge; shares roof red.
 P('awning','outline',[[19,43],[34,43],[38,49],[37,54],[15,54],[15,49]])
 P('awning','roof2',[[20,44],[33,44],[36,49],[17,49]])
 P('awning','wall2',[[23,44],[27,44],[27,49],[22,49]])
 P('awning','roof1',[[17,50],[36,50],[35,53],[17,53]])
 R('awning','wall1',23,50,4,3)
 },[[34,12],[32,59],[13,44],[39,62],[72,53],[20,47]],'window',{x:47,y:58}),
 item('climbing-trellis','Climbing plant with open wooden trellis, ceramic planter, hanging flowers',50,64,['trellis','stem','foliage','pot','flower'],a=>{
 const {r:R,poly:P,line:L,e:E,p}=a
 // Wooden lattice, holes remain true alpha rather than guessed hidden wood.
 R('trellis','wood0',9,6,4,42);R('trellis','wood2',10,7,2,40)
 R('trellis','wood0',38,6,4,42);R('trellis','wood2',39,7,2,40)
 R('trellis','wood1',12,8,27,3);R('trellis','wood3',13,8,25,1)
 R('trellis','wood1',12,24,27,3);R('trellis','wood1',12,38,27,3)
 L('trellis','wood0',12,11,38,38,2);L('trellis','wood2',12,12,38,39,1)
 L('trellis','wood0',38,11,13,38,2)
 // Stem and supporting frame share wood0 but differ in part ownership.
 L('stem','wood0',24,47,22,36,2);L('stem','plant0',23,45,24,33,1)
 L('stem','plant0',24,33,15,25,2);L('stem','plant0',15,25,18,13,1)
 L('stem','plant1',24,34,31,18,2);L('stem','plant0',31,18,31,10,1)
 L('stem','plant0',22,36,32,32,1)
 for(const [cx,cy,rx,ry] of [[15,25,7,4],[19,15,8,5],[30,20,7,6],[33,32,8,4],[21,36,6,4]]){
  E('foliage','plant0',cx,cy,rx,ry);E('foliage','plant1',cx-1,cy-1,rx-2,ry-1)
  P('foliage','plant2',[[cx-rx+2,cy],[cx-2,cy-ry+1],[cx+2,cy-ry+1],[cx+rx-2,cy],[cx,cy+1]])
 }
 for(const [x,y] of [[17,13],[28,19],[35,29],[15,22]]){E('flower','flower0',x,y,2,2);E('flower','flower1',x,y-1,1,1);p('flower','flower2',x,y-1)}
 P('pot','outline',[[12,43],[38,43],[40,48],[35,60],[16,60],[10,48]])
 P('pot','pot1',[[12,49],[38,49],[34,58],[17,58]])
 P('pot','pot0',[[30,49],[38,49],[34,58],[29,58]])
 P('pot','pot2',[[13,44],[37,44],[39,48],[11,48]])
 R('pot','wood0',13,46,24,2);R('pot','pot0',14,50,8,1);L('pot','pot2',16,51,19,56)
 },[[10,14],[24,42],[28,22],[16,53],[17,12]],'foliage',{x:17,y:12})
]
writeFileSync(join(out,'frozen-manifest.json'),JSON.stringify({schema:'spriteforge-h-native-part-holdout-v1',source:'Original hand-authored native pixel fixtures; visible ownership recorded at paint time, no inferred hidden material, no third-party data.',license:'Repository license applies; original QA artwork.',fixtures},null,2)+'\n')
console.log(JSON.stringify(fixtures.map(f=>({slug:f.slug,dimensions:[f.w,f.h],parts:f.parts.map(p=>[p.name,p.pixels,p.strictSeedUnambiguous]),shared:f.sharedPixels}))))
