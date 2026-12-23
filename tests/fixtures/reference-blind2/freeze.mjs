import {studio} from '../../../sdk.js'
import {bitmap,color,png,set} from '../../../core/raster.js'
import {writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const sdk=studio({database:':memory:'})
const projectId=(await sdk.call('project.create',{name:'Independent reference holdout 2'})).result.id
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
await draw('holdout-d',async(r,p)=>{
 // brass field telescope: three legs in orthographic 3/4 perspective
 await p('tripod',ink,P([27,27],[31,27],[31,32],[20,51],[14,52],[16,48],[25,31]))
 await p('tripod',woodD,P([27,29],[29,30],[20,50],[17,51],[18,48]))
 await p('tripod',woodL,P([27,31],[28,32],[20,49],[18,50],[20,44]))
 await p('tripod',ink,P([30,28],[34,28],[40,48],[42,51],[37,52],[35,48],[29,34]))
 await p('tripod',wood,P([32,30],[33,31],[38,49],[39,50],[37,49],[31,34]))
 await p('tripod',woodH,P([32,34],[33,36],[36,47],[35,46]))
 await p('rearleg',ink,P([26,29],[30,29],[30,33],[28,47],[25,49],[24,46]))
 await p('rearleg',woodD,P([27,31],[29,31],[27,46],[25,47]))
 // central pivot and adjustment wheel
 await p('mount',ink,P([24,24],[34,24],[37,28],[35,34],[28,36],[23,31]))
 await p('mount',metalD,P([25,25],[33,25],[35,28],[34,32],[28,34],[24,30]))
 await p('mount',metalL,P([26,26],[32,26],[33,28],[31,30],[27,30],[25,29]))
 await r('mount',metalH,28,26,3,1)
 await p('mount',ink,P([34,28],[39,27],[41,29],[40,33],[36,34]));await r('mount',metalL,37,29,3,3);await r('mount',metalH,37,29,2,1)
 // main telescope tube diagonally pointing to upper-right
 await p('tube',ink,P([8,24],[36,7],[45,19],[17,36],[10,33],[6,28]))
 await p('tube',metalD,P([9,25],[35,9],[43,19],[16,34],[11,32],[8,28]))
 await p('tube',metal,P([10,25],[35,10],[40,17],[14,31]))
 await p('tube',metalL,P([10,25],[35,10],[37,13],[12,28]))
 await p('tube',metalH,P([15,23],[32,13],[33,14],[16,24]))
 // metal ring in front of body shares material ramp with tube
 await p('rim',ink,P([33,7],[38,4],[47,15],[48,20],[43,23],[39,20]))
 await p('rim',metal,P([34,8],[38,6],[45,15],[47,19],[43,21],[40,19]))
 await p('rim',metalH,P([34,8],[38,6],[41,9],[37,11]))
 await p('rim',metalD,P([41,19],[45,17],[47,19],[43,21]))
 // irregular lens ellipse and blue reflection
 await p('lens',ink,P([39,5],[45,5],[50,11],[51,17],[48,21],[43,21],[38,16],[36,10]))
 await p('lens',g0,P([39,7],[44,7],[48,12],[49,17],[47,19],[43,19],[39,15],[38,10]))
 await p('lens',g1,P([40,8],[43,8],[46,11],[46,15],[44,17],[41,15],[39,11]))
 await p('lens',g2,P([40,8],[42,8],[44,10],[41,12],[39,11]))
 await r('guard',g3,40,9,1,2);await r('guard',g3,41,9,1,1)
 // narrow rear eyepiece
 await p('eyepiece',ink,P([6,23],[10,21],[16,31],[10,35],[5,31],[4,26]))
 await p('eyepiece',metalD,P([6,24],[9,23],[14,31],[10,33],[7,31],[5,27]))
 await p('eyepiece',metalL,P([6,24],[9,23],[11,26],[7,28],[5,27]))
 await r('guard',ink,29,29,2,1)
},[[40,9,1,2],[41,9,1,1],[29,29,2,1]])
await draw('holdout-e',async(r,p)=>{
 // decorative terrarium in copper/brass cage on wooden footed stand
 await p('base',ink,P([11,38],[45,38],[49,43],[44,49],[39,49],[38,52],[34,52],[33,49],[20,49],[19,52],[15,52],[14,49],[8,46],[7,42]))
 await p('base',woodD,P([11,40],[45,40],[47,43],[43,47],[10,45],[9,42]))
 await p('base',wood,P([12,40],[43,40],[45,42],[42,45],[11,44],[10,42]))
 await p('base',woodL,P([12,40],[43,40],[42,42],[12,42]))
 await r('base',woodH,14,40,7,1);await r('base',wood,15,48,4,2);await r('base',wood,35,48,3,2)
 // glass vessel silhouetted by framing shared ink; actual flat-colored glass uses same greens as plant shadows
 await p('glass',ink,P([9,21],[14,13],[23,9],[33,9],[42,13],[47,21],[47,36],[42,40],[14,40],[9,36]))
 await p('glass',g0,P([11,22],[16,14],[23,11],[33,11],[40,14],[45,22],[45,35],[41,38],[15,38],[11,35]))
 await p('glass',g1,P([12,22],[17,15],[23,12],[31,12],[30,35],[16,36],[12,34]))
 await p('glass',g2,P([13,22],[17,16],[21,14],[22,15],[18,21],[16,28],[13,29]))
 await p('glass',g2,P([35,14],[40,17],[43,22],[42,28],[40,24],[39,20]))
 // soil and layered rocks inside vessel
 await p('soil',ink,P([13,34],[18,31],[25,32],[31,30],[41,33],[43,37],[39,39],[16,38]))
 await p('soil',woodD,P([14,35],[19,32],[25,33],[31,31],[40,34],[42,37],[38,38],[17,37]))
 await p('soil',wood,P([16,35],[20,33],[25,34],[31,32],[38,34],[40,36],[30,36],[23,35],[18,36]))
 await r('soil',metalL,20,34,2,1);await r('soil',metalL,33,33,3,1)
 // plant on front over tinted glass, branches connect two greens
 await p('plant',ink,P([26,35],[25,24],[19,22],[15,16],[17,15],[23,16],[27,21],[29,17],[35,16],[39,19],[35,24],[30,25],[29,35]))
 await p('plant','#45604f',P([26,35],[26,25],[20,21],[17,17],[22,17],[27,23],[29,19],[35,17],[37,19],[34,22],[29,24],[28,35]))
 await p('plant','#7d9d62',P([18,17],[21,18],[25,22],[23,22],[19,20]))
 await p('plant','#9db676',P([30,20],[35,18],[36,19],[33,21],[30,22]))
 await p('plant',g0,P([26,25],[28,25],[28,34],[27,35]))
 // copper vertical cage ribs share casing colors with base/highlights
 await p('frame',ink,P([13,13],[15,12],[17,15],[14,23],[14,36],[12,39],[10,37],[11,22]))
 await p('frame',metalL,P([13,15],[15,14],[15,16],[13,24],[13,36],[12,37],[12,24]))
 await p('frame',ink,P([39,12],[42,13],[45,20],[46,36],[44,39],[42,38],[43,22]))
 await p('frame',metal,P([40,14],[41,14],[44,22],[44,37],[43,37],[44,23]))
 await p('frame',ink,P([26,9],[30,9],[30,15],[29,20],[29,34],[31,38],[29,40],[26,38],[27,34],[27,20],[26,15]))
 await p('frame',metalD,P([27,10],[29,10],[29,15],[28,21],[28,35],[29,38],[28,39],[27,37],[27,34],[28,21]))
 // ornamental brass top and bottom hoops
 await p('frame',ink,P([17,13],[19,9],[24,7],[32,7],[37,9],[39,13],[35,15],[21,15]))
 await p('frame',metal,P([19,13],[21,10],[25,9],[31,9],[35,10],[37,13],[34,14],[22,14]))
 await r('frame',metalH,23,10,9,1)
 await p('frame',ink,P([9,37],[17,38],[40,38],[47,36],[48,38],[42,42],[14,42],[8,39]))
 await p('frame',metalL,P([10,38],[17,39],[40,39],[46,37],[47,38],[42,41],[14,41]))
 // retained inscription & faint external highlight partial opacity
 await r('guard',ink,25,40,4,1);await r('guard',metalH,26,40,2,1)
 await r('ignored','#c4e8df88',15,22,1,3)
},[[25,40,4,1]])
sdk.close()
