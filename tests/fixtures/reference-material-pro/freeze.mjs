import {studio} from '../../../sdk.js'
import {bitmap,color,png,set} from '../../../core/raster.js'
import {writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const sdk=studio({database:':memory:'})
const projectId=(await sdk.call('project.create',{name:'Independent material holdout'})).result.id
const run=(tool,args={})=>sdk.call(tool,{projectId,...args})
const out=new URL('.',import.meta.url),W=56,H=56
const ink='#302934',wood='#875d48',woodL='#bd8b5d',woodH='#dcb07b',woodD='#574039'
const metal='#a9784c',metalD='#78563f',metalL='#d6a96e',metalH='#f4d89c',g0='#35545f',g1='#527d87',g2='#91bcb5',g3='#cce3cd'
const P=(...pts)=>pts
async function draw(name,design,guards){
 const {asset}=(await run('asset.create',{name,width:W,height:H})).result
 const root={assetId:asset.id,layerId:asset.layers[0].id},owner=Array(W*H).fill('')
 const rect=async(label,c,x,y,w,h)=>{
   await run('draw.stroke',{...root,kind:'rectangle',filled:true,color:c,points:[[x,y],[x+w-1,y+h-1]]})
   for(let v=y;v<y+h;v++)for(let u=x;u<x+w;u++)owner[v*W+u]=label
 }
 const poly=async(label,c,vertices)=>{
  for(let y=0;y<H;y++){
   let x0=-1
   for(let x=0;x<=W;x++){
    const px=x+.5,py=y+.5;let inside=false
    if(x<W)for(let i=0,j=vertices.length-1;i<vertices.length;j=i++){
      const[a,b]=vertices[i],[d,e]=vertices[j]
      if((b>py)!=(e>py)&&px<(d-a)*(py-b)/(e-b)+a)inside=!inside
    }
    if(inside&&x0<0)x0=x
    if(!inside&&x0>=0){await rect(label,c,x0,y,x-x0,1);x0=-1}
   }
  }
 }
 await design(rect,poly)
 const bytes=Buffer.from((await run('render.preview',{assetId:asset.id})).result.data,'base64')
 const counts={}
 for(const label of [...new Set(owner)].filter(Boolean)){
  const a=bitmap(W,H)
  for(let i=0;i<owner.length;i++)if(owner[i]===label){set(a,i%W,Math.floor(i/W),color('#ffffffff'));counts[label]=(counts[label]||0)+1}
  writeFileSync(new URL(name+'-'+label+'.png',out),png(a))
 }
 writeFileSync(new URL(name+'.png',out),bytes)
 writeFileSync(new URL(name+'.json',out),JSON.stringify({W,H,owner,counts,guards,sha256:createHash('sha256').update(bytes).digest('hex')},null,2))
 console.log(name,counts)
}
const stoneD='#55505b',stone='#77747e',stoneL='#aaa3a0',stoneH='#d3c7b7'
await draw('material-f',async(r,p)=>{
 // Hand-cranked sharpening wheel: wood bench, stone wheel, brass fittings, oil glass.
 await p('wood',ink,P([8,30],[44,30],[49,35],[44,40],[12,40],[7,36]))
 await p('wood',woodD,P([9,32],[43,32],[47,35],[43,38],[12,38],[9,35]))
 await p('wood',woodL,P([10,32],[43,32],[45,34],[42,36],[12,35]))
 await r('wood',woodH,12,32,8,1);await r('wood',wood,27,35,13,1)
 await p('wood',ink,P([12,39],[18,39],[18,50],[14,52],[11,50]))
 await p('wood',wood,P([13,40],[16,40],[16,49],[14,50],[13,49]))
 await p('wood',ink,P([35,38],[41,38],[46,47],[43,50],[39,49]))
 await p('wood',woodD,P([37,39],[40,39],[44,47],[42,48],[40,47]))
 await r('wood',woodL,14,45,2,4)
 await p('wood',ink,P([18,44],[40,43],[41,46],[17,49]));await p('wood',woodD,P([19,45],[39,44],[39,46],[18,48]))
 // upright assembly
 await p('metal',ink,P([13,13],[17,12],[23,31],[18,34],[14,32]))
 await p('metal',metalD,P([14,15],[17,14],[21,31],[18,32],[15,30]))
 await p('metal',metalL,P([14,16],[16,15],[18,29],[16,30]))
 await p('metal',ink,P([33,13],[37,14],[39,32],[34,34],[30,31]))
 await p('metal',metal,P([34,15],[36,15],[37,31],[34,32],[32,30]))
 // wheel with real polygon/elliptic silhouette and shaded thickness
 await p('stone',ink,P([19,5],[32,5],[40,11],[44,20],[42,29],[36,36],[23,38],[15,33],[11,24],[12,14]))
 await p('stone',stoneD,P([19,7],[32,7],[39,12],[42,20],[40,28],[35,34],[23,36],[17,32],[13,24],[14,15]))
 await p('stone',stone,P([18,8],[30,7],[37,12],[40,20],[38,27],[33,33],[23,34],[17,30],[14,23],[15,15]))
 await p('stone',stoneL,P([18,9],[29,8],[34,11],[35,14],[27,12],[20,14],[17,23],[15,22],[16,16]))
 await p('stone',stoneH,P([21,10],[27,9],[30,11],[23,12],[19,16],[18,15]))
 for(const [x,y] of [[23,17],[30,15],[34,23],[19,27],[29,30],[24,31],[17,20]])await r('stone',stoneD,x,y,2,1)
 // metal disk and axle; same ink shared with wheel but distinct ownership
 await p('metal',ink,P([23,18],[30,17],[34,21],[33,27],[28,30],[22,27],[20,23]))
 await p('metal',metal,P([24,19],[29,19],[32,22],[31,26],[28,28],[23,26],[22,23]))
 await p('metal',metalH,P([24,19],[29,19],[30,21],[25,22],[23,24],[22,23]))
 await r('guard',ink,26,23,3,2);await r('guard',metalH,27,23,1,1)
 // crank and oil gauge, tubing shares brass palette
 await p('metal',ink,P([31,23],[44,21],[48,23],[48,29],[45,32],[42,29],[44,26],[32,27]))
 await p('metal',metalD,P([32,24],[44,22],[46,23],[46,28],[44,29],[44,26],[32,26]))
 await p('metal',metalL,P([32,24],[44,23],[45,24],[33,25]))
 await r('wood',ink,44,28,7,4);await r('wood',wood,45,29,5,2);await r('wood',woodH,45,29,3,1)
 // independent translucent-looking oil reservoir on bench
 await p('glass',ink,P([7,20],[13,20],[16,25],[16,31],[13,34],[7,34],[4,31],[4,25]))
 await p('glass',g0,P([7,22],[12,22],[14,25],[14,30],[12,32],[7,32],[6,30],[6,25]))
 await p('glass',g1,P([7,23],[11,23],[13,25],[13,30],[11,31],[7,31]))
 await r('glass',g2,7,25,2,4);await r('ignored',g3,7,25,1,2)
 await r('metal',ink,7,18,6,4);await r('metal',metalL,8,19,4,2)
},[[26,23,3,2]])
await draw('material-g',async(r,p)=>{
 // Village hand pump mounted on masonry, dark wood drainage trough, glass level indicator.
 await p('stone',ink,P([8,37],[22,31],[36,33],[48,41],[45,49],[17,51],[6,45]))
 await p('stone',stoneD,P([9,38],[22,33],[35,35],[46,41],[44,47],[18,49],[8,44]))
 await p('stone',stone,P([11,38],[22,34],[35,36],[45,41],[42,44],[17,46],[9,42]))
 await p('stone',stoneL,P([11,38],[22,34],[30,35],[17,40],[10,41]))
 await p('stone',stoneH,P([14,38],[22,35],[26,36],[17,39]))
 // masonry divisions
 for(const [x,y,w,h] of [[12,43,4,1],[21,40,1,6],[28,43,6,1],[38,41,1,5],[32,46,1,2]])await r('stone',stoneD,x,y,w,h)
 // pump barrel rising from plinth
 await p('metal',ink,P([19,10],[29,10],[33,14],[33,35],[28,40],[20,39],[16,35],[16,15]))
 await p('metal',metalD,P([20,12],[28,12],[31,15],[31,34],[27,38],[20,37],[18,34],[18,15]))
 await p('metal',metal,P([21,12],[27,12],[29,15],[29,34],[26,36],[20,35],[19,16]))
 await p('metal',metalL,P([21,14],[24,13],[24,34],[21,34],[20,17]));await r('metal',metalH,21,17,1,10)
 // collar
 await p('metal',ink,P([15,32],[31,32],[34,35],[31,39],[18,39],[15,36]))
 await p('metal',metal,P([17,33],[30,33],[32,35],[30,37],[18,37],[16,35]))
 await r('metal',metalH,19,34,8,1)
 // upper hinge block and curved handle
 await p('metal',ink,P([18,8],[23,5],[29,6],[32,10],[30,14],[19,14],[16,11]))
 await p('metal',metalL,P([19,9],[23,7],[28,7],[30,10],[28,12],[19,12]))
 await p('metal',ink,P([27,8],[40,5],[46,8],[47,12],[44,16],[40,14],[42,10],[28,13]))
 await p('metal',metal,P([28,9],[40,7],[44,9],[45,12],[43,14],[42,13],[43,10],[28,12]))
 await p('metal',metalH,P([29,9],[40,7],[42,8],[36,9],[29,11]))
 await r('wood',ink,43,14,5,7);await r('wood',wood,44,15,3,5);await r('wood',woodH,44,15,1,4)
 // spout with identifiable curved outlet
 await p('metal',ink,P([29,16],[40,16],[45,20],[45,26],[41,27],[40,22],[29,22]))
 await p('metal',metalD,P([30,17],[39,17],[43,20],[43,25],[42,25],[41,21],[30,21]))
 await p('metal',metalL,P([30,17],[39,17],[41,19],[30,19]))
 // dark wood collection trough below spout
 await p('wood',ink,P([32,30],[49,30],[52,34],[50,44],[45,47],[33,45],[29,40],[29,34]))
 await p('wood',woodD,P([32,32],[48,32],[50,34],[48,43],[45,45],[34,43],[31,39],[31,34]))
 await p('wood',wood,P([31,35],[35,37],[49,36],[48,43],[44,44],[34,42],[32,39]))
 await p('wood',woodH,P([32,32],[48,32],[49,34],[35,36],[31,34]))
 await p('ignored',g0,P([34,33],[47,33],[48,34],[36,35]))
 // brass-framed glass gauge on pump post; neighbors share hue
 await r('metal',ink,17,17,7,12);await r('metal',metalD,18,18,5,10)
 await r('glass',g0,19,19,3,8);await r('glass',g1,19,19,2,7);await r('glass',g2,19,20,1,4)
 await r('guard',g3,19,20,1,2)
 await r('guard',ink,26,34,2,1)
},[[19,20,1,2],[26,34,2,1]])
sdk.close()
