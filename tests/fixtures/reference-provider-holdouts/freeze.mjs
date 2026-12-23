import {studio} from '../../../sdk.js'
import {bitmap,color,png,set} from '../../../core/raster.js'
import {writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const sdk=studio({database:':memory:'})
const projectId=(await sdk.call('project.create',{name:'Independent provider replay holdouts'})).result.id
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
await draw('provider-i',async(r,p)=>{
 // Original antique sewing machine: wooden footed base, sculpted iron handle/body,
 // separate steel mechanisms, fabric swatch, spool and glass oil bottle.
 const ironD='#44464a',iron='#626970',ironL='#85949a',ironH='#b8c9c2',cloth='#a65a62',clothL='#cf827e',clothD='#733f50'
 await p('wood-base',ink,P([7,36],[43,36],[50,41],[45,47],[41,47],[40,51],[36,51],[35,47],[17,47],[16,51],[12,51],[11,47],[6,44],[5,40]))
 await p('wood-base',woodD,P([8,37],[42,37],[48,41],[44,45],[9,45],[7,41]))
 await p('wood-base',wood,P([8,38],[41,38],[45,40],[43,43],[10,43],[7,41]))
 await p('wood-base',woodL,P([9,38],[41,38],[42,40],[10,40]))
 await r('wood-base',woodH,11,39,7,1);await r('wood-base',woodD,12,45,3,5);await r('wood-base',wood,36,45,3,5)
 // Body's curved arm leaves open working space; gold decoration shares same palette with metal parts.
 await p('iron-body',ink,P([13,12],[20,7],[36,7],[44,13],[45,35],[40,40],[26,39],[27,33],[36,31],[36,21],[32,19],[17,20],[12,18]))
 await p('iron-body',ironD,P([15,13],[21,9],[35,9],[42,14],[43,34],[39,38],[28,37],[28,34],[38,33],[38,20],[33,17],[17,18],[14,17]))
 await p('iron-body',iron,P([16,13],[21,10],[34,10],[40,14],[41,33],[38,36],[29,36],[30,34],[39,32],[39,19],[34,16],[17,17]))
 await p('iron-body',ironL,P([17,13],[22,10],[34,10],[37,12],[21,12],[17,15]))
 await p('iron-body',ironD,P([40,20],[42,21],[42,34],[39,35],[39,32]))
 await p('ornament',metal,P([22,13],[27,13],[28,14],[26,15],[23,15],[21,14]));await r('ornament',metalH,23,13,3,1)
 // flywheel in front, separate steel-colored stripes
 await p('wheel',ink,P([40,13],[46,12],[51,18],[51,27],[46,32],[41,31],[37,25],[37,19]))
 await p('wheel',ironD,P([41,14],[45,14],[49,19],[49,27],[45,30],[41,29],[39,24],[39,19]))
 await p('wheel',ironL,P([41,15],[44,15],[48,19],[48,25],[45,28],[42,27],[40,24],[40,19]))
 await p('wheel',ink,P([43,18],[45,18],[46,21],[46,24],[44,26],[42,24],[42,21]))
 await r('wheel',metalL,43,20,2,4);await r('wheel',ironH,42,15,2,1)
 // needle, presser, metallic plate
 await r('mechanism',ink,14,19,5,11);await r('mechanism',ironL,15,20,3,8);await r('mechanism',ironH,15,20,1,6)
 await r('mechanism',ironD,16,28,1,8);await r('mechanism',ironH,16,30,1,5)
 await r('mechanism',ink,13,34,7,4);await r('mechanism',ironL,14,35,5,2)
 await p('mechanism',ink,P([12,36],[24,36],[28,39],[25,41],[12,41],[9,39]))
 await p('mechanism',ironL,P([12,37],[23,37],[26,39],[24,40],[12,40],[11,39]))
 // folded fabric draped over bed in front of presser
 await p('fabric',ink,P([15,36],[20,35],[26,37],[31,38],[30,45],[27,48],[23,46],[19,47],[17,45],[15,41]))
 await p('fabric',clothD,P([16,37],[20,36],[26,38],[30,39],[29,44],[27,46],[23,44],[20,45],[18,44]))
 await p('fabric',cloth,P([17,37],[20,37],[25,39],[29,39],[28,43],[25,43],[22,42],[19,44],[18,42]))
 await p('fabric',clothL,P([18,37],[20,37],[24,39],[22,40],[20,39],[18,40]))
 await r('guard',clothL,21,40,2,1)
 // spool and thread, clearly fabric material
 await r('spool',ink,25,3,7,5);await r('spool',clothD,26,4,5,3);await r('spool',clothL,26,4,4,1);await r('spool-cap',metalL,25,3,7,1)
 await r('spool-cap',metalL,25,7,7,1)
 // separate glass oiler at front left
 await p('glass-bottle',ink,P([6,28],[11,28],[13,32],[13,36],[11,38],[6,38],[4,35],[4,32]))
 await p('glass-bottle',g0,P([6,29],[10,29],[12,32],[12,35],[10,36],[6,36],[5,34],[5,32]))
 await p('glass-bottle',g1,P([6,30],[9,30],[11,32],[10,35],[6,35]))
 await r('glass-bottle',g2,6,31,2,3);await r('guard',g3,6,31,1,1)
 await r('mechanism',metalD,6,26,5,2);await r('mechanism',metalH,7,26,2,1)
},[[21,40,2,1],[6,31,1,1]])
await draw('provider-j',async(r,p)=>{
 // Original courtyard fountain with layered stone trough, copper spout,
 // moving-looking water surface, distinct marbled stone and moss.
 const watD='#3c6979',wat='#558c98',watL='#8dbcb4',watH='#c3dfca',mossD='#53644c',moss='#81965d'
 // Elevated back plinth
 await p('stone-pedestal',ink,P([15,8],[24,4],[35,7],[41,14],[40,38],[32,44],[15,41],[10,34],[10,15]))
 await p('stone-pedestal',stoneD,P([15,10],[24,6],[34,9],[39,15],[38,37],[31,42],[16,39],[12,33],[12,16]))
 await p('stone-pedestal',stone,P([16,10],[24,7],[33,10],[36,15],[35,36],[30,39],[16,37],[14,32],[14,16]))
 await p('stone-pedestal',stoneL,P([16,11],[24,8],[31,10],[26,13],[17,15],[15,20],[15,16]))
 await p('stone-pedestal',stoneD,P([24,17],[32,15],[34,18],[31,20],[24,21]))
 await r('stone-pedestal',stoneH,15,25,3,2);await r('stone-pedestal',stoneD,17,30,3,1)
 // recessed stone disc behind spout
 await p('stone-pedestal',ink,P([21,13],[29,12],[34,16],[35,23],[30,28],[22,28],[18,23],[18,17]))
 await p('stone-pedestal',stoneL,P([22,14],[28,14],[32,17],[33,22],[29,26],[22,26],[20,22],[20,18]))
 await p('stone-pedestal',stone,P([23,16],[28,16],[30,18],[31,22],[28,24],[23,24],[21,22],[21,19]))
 // Separate copper nozzle
 await p('spout',ink,P([24,18],[33,18],[38,21],[38,26],[35,29],[32,25],[23,24],[21,21]))
 await p('spout',metalD,P([24,19],[32,19],[36,21],[36,25],[35,27],[34,24],[24,23],[23,21]))
 await p('spout',metalL,P([24,19],[32,19],[35,21],[33,21],[24,21]));await r('guard',metalH,27,19,2,1)
 // Basin, front rim and inner water
 await p('stone-basin',ink,P([6,34],[16,29],[36,29],[49,35],[51,42],[44,49],[26,53],[12,50],[5,45],[3,39]))
 await p('stone-basin',stoneD,P([7,35],[17,31],[35,31],[47,36],[49,42],[43,47],[26,51],[13,48],[7,44],[5,39]))
 await p('stone-basin',stone,P([7,36],[17,32],[35,32],[46,36],[48,41],[42,45],[26,49],[13,47],[8,43],[5,39]))
 await p('stone-basin',stoneL,P([8,35],[18,31],[35,31],[46,36],[44,38],[33,35],[17,35],[8,39]))
 // water within mouth, teal shadow and irregular light bands
 await p('water-pool',watD,P([10,38],[18,35],[35,35],[45,39],[42,43],[27,46],[14,43],[8,40]))
 await p('water-pool',wat,P([10,39],[18,36],[34,36],[43,39],[40,42],[27,44],[14,42],[9,40]))
 await p('water-pool',watL,P([12,39],[19,37],[28,38],[32,37],[39,38],[36,40],[27,39],[21,40],[16,39]))
 await r('water-pool',watH,16,38,4,1);await r('guard',watH,30,38,3,1)
 // narrow pouring water column (separate from pool; same material)
 await p('water-jet',watD,P([34,26],[37,25],[39,32],[38,37],[36,39],[34,36],[35,32]))
 await p('water-jet',watL,P([35,27],[36,27],[38,32],[37,36],[36,37],[36,32]))
 await r('water-jet',watH,36,30,1,4)
 // rim moss patches with short irregular clusters
 await p('moss',mossD,P([7,43],[11,43],[14,45],[17,45],[17,48],[13,48],[9,46]))
 await p('moss',moss,P([8,43],[11,44],[13,46],[16,46],[15,47],[11,46]))
 await p('moss',mossD,P([37,46],[42,44],[46,44],[44,47],[39,48]));await p('moss',moss,P([39,46],[42,45],[44,45],[42,47]))
},[[27,19,2,1],[30,38,3,1]])
await draw('provider-k',async(r,p)=>{
 // Original desktop bookbinding press: dark timber frame, steel screw,
 // brass pressure plate, stacked paper sheets, and cloth-covered book.
 const pageD='#948574',page='#c1ae8f',pageL='#e5d4b0',cloth='#4d7360',clothL='#87a47b',clothD='#3b5149'
 await p('wood-frame',ink,P([9,43],[44,43],[49,48],[45,52],[10,52],[6,48]))
 await p('wood-frame',woodD,P([10,44],[43,44],[47,48],[44,50],[11,50],[8,48]))
 await p('wood-frame',wood,P([10,44],[43,44],[46,47],[43,49],[11,49],[8,47]))
 await p('wood-frame',woodL,P([11,44],[43,44],[44,46],[11,46]))
 // rear uprights and crossbeam
 await p('wood-frame',ink,P([9,11],[16,9],[18,13],[18,45],[11,47],[8,43]))
 await p('wood-frame',woodD,P([10,12],[15,11],[16,14],[16,44],[12,45],[10,42]))
 await p('wood-frame',woodL,P([11,13],[13,12],[13,43],[11,42]))
 await p('wood-frame',ink,P([37,10],[44,12],[47,16],[46,44],[40,47],[36,44]))
 await p('wood-frame',woodD,P([38,12],[43,14],[45,16],[44,43],[40,45],[38,43]))
 await p('wood-frame',wood,P([39,14],[43,15],[43,42],[40,44]))
 await p('wood-frame',ink,P([8,10],[16,6],[39,6],[47,11],[45,17],[12,17],[7,14]))
 await p('wood-frame',wood,P([10,11],[17,8],[38,8],[45,11],[43,15],[12,15],[9,14]))
 await p('wood-frame',woodL,P([11,11],[17,8],[38,8],[42,10],[16,11],[11,13]))
 // central spindle and winding handle
 await r('spindle',ink,24,2,9,24);await r('spindle',stoneD,25,3,7,22)
 for(let y=4;y<25;y+=3){await r('spindle',stoneL,26,y,5,1);await r('spindle',stone,27,y+1,4,1)}
 await r('spindle',ink,14,4,29,5);await r('spindle',metal,15,5,27,3);await r('spindle',metalH,17,5,20,1)
 await p('spindle',ink,P([11,3],[16,3],[18,6],[16,10],[11,10],[9,7]))
 await p('spindle',metalL,P([11,4],[15,4],[16,6],[15,8],[11,8],[10,7]))
 await p('spindle',ink,P([41,3],[45,3],[48,6],[45,10],[41,10],[39,7]))
 await p('spindle',metalL,P([41,4],[45,4],[46,6],[45,8],[41,8],[40,7]))
 // pressure plate with warm metal face and thin shared outline
 await p('plate',ink,P([16,25],[35,25],[40,28],[38,33],[18,33],[14,29]))
 await p('plate',metalD,P([17,26],[35,26],[38,28],[36,31],[18,31],[16,29]))
 await p('plate',metalL,P([17,26],[35,26],[37,28],[18,29],[16,28]))
 await r('guard',metalH,23,27,4,1)
 // bound book and stacked papers in separate owner categories
 await p('cloth-book',ink,P([13,34],[31,32],[41,36],[39,44],[17,47],[11,43]))
 await p('cloth-book',clothD,P([14,35],[31,33],[39,36],[37,43],[17,45],[13,42]))
 await p('cloth-book',cloth,P([14,35],[31,33],[38,36],[34,39],[16,41],[13,39]))
 await p('cloth-book',clothL,P([15,35],[30,34],[33,35],[24,37],[15,38]))
 await p('pages',ink,P([16,39],[35,37],[38,39],[36,43],[18,45],[15,43]))
 await p('pages',pageD,P([17,40],[35,38],[37,39],[35,42],[18,44],[16,43]))
 await p('pages',page,P([17,40],[35,38],[35,40],[18,43],[16,42]))
 await p('pages',pageL,P([17,40],[34,38],[35,39],[18,42]))
 await r('guard',pageL,21,41,2,1)
 // hinge pins on wooden frame share warm hues; kept metallic.
 await r('hinges',ink,10,19,5,4);await r('hinges',metal,11,20,3,2);await r('hinges',metalH,11,20,1,1)
 await r('hinges',ink,39,20,5,4);await r('hinges',metal,40,21,3,2);await r('hinges',metalH,40,21,1,1)
},[[23,27,4,1],[21,41,2,1]])
sdk.close()
