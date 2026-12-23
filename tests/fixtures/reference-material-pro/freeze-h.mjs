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
await draw('material-h',async(r,p)=>{
 // A roadside lantern with an asymmetric wooden/sign-bearing stand and stone feet.
 await p('stone',ink,P([10,44],[24,40],[40,42],[46,47],[39,53],[16,53],[8,49]))
 await p('stone',stoneD,P([11,45],[24,42],[39,43],[44,47],[38,51],[17,51],[10,48]))
 await p('stone',stone,P([11,45],[24,42],[39,44],[42,47],[36,49],[17,49],[10,47]))
 await p('stone',stoneL,P([13,45],[24,43],[32,44],[21,47],[12,47]))
 await r('stone',stoneD,20,47,1,3);await r('stone',stoneD,31,48,5,1)
 // post and bracket, adjacent materials deliberately use the same copper brown.
 await p('wood',ink,P([21,7],[28,7],[29,43],[24,47],[19,44]))
 await p('wood',woodD,P([22,9],[27,9],[27,43],[24,45],[21,43]))
 await p('wood',metal,P([22,9],[25,9],[25,43],[23,45],[22,43]))
 await p('wood',woodH,P([22,13],[23,12],[23,37],[22,39]))
 await p('wood',ink,P([19,10],[38,10],[42,14],[39,19],[21,19],[17,16]))
 await p('wood',metal,P([20,12],[37,12],[40,14],[38,17],[21,17],[19,15]))
 await p('wood',woodH,P([21,12],[36,12],[38,13],[21,14]))
 // angular metal bracket attaches with an intentionally shared hue at the joint
 await p('metal',ink,P([27,17],[32,17],[34,21],[35,28],[30,30],[28,29],[30,24]))
 await p('metal',metal,P([28,18],[31,18],[33,22],[33,27],[31,28],[30,28],[31,24]))
 await p('metal',metalL,P([28,18],[31,18],[32,21],[31,23],[30,20]))
 // wooden board on the left of post with copper strap
 await p('wood',ink,P([5,25],[14,23],[19,25],[22,29],[19,33],[5,33],[3,29]))
 await p('wood',metal,P([6,26],[14,24],[18,26],[20,29],[18,31],[6,31],[5,29]))
 await p('wood',woodL,P([6,26],[14,25],[17,26],[16,28],[6,29]))
 await r('metal',metal,17,27,3,3);await r('metal',metalL,17,27,1,2)
 // physical lantern hanging on bracket, copper bevel and pale glass behind 1px dark ribs
 await p('metal',ink,P([30,22],[43,22],[48,27],[48,30],[26,30],[26,27]))
 await p('metal',metalD,P([31,23],[42,23],[46,27],[46,28],[28,28]))
 await p('metal',metalL,P([31,23],[42,23],[43,25],[30,25],[28,27]))
 await p('metal',ink,P([28,29],[46,29],[46,41],[42,44],[32,44],[28,41]))
 await p('metal',metal,P([29,30],[45,30],[45,40],[41,43],[33,43],[29,40]))
 // bright panes and dark-blue edge; ink frame belongs to metal, not glass
 await p('glass',g0,P([30,31],[36,31],[36,41],[33,41],[30,39]))
 await p('glass',g1,P([31,32],[35,32],[35,39],[33,40],[31,39]))
 await r('glass',g2,31,33,2,4);await r('guard',g3,31,33,1,2)
 await p('glass',g0,P([38,31],[44,31],[44,39],[41,41],[38,41]))
 await p('glass',g1,P([39,32],[43,32],[43,38],[41,40],[39,39]))
 await r('glass',g2,42,32,1,4)
 await r('metal',ink,37,30,1,12)
 await p('metal',ink,P([28,40],[32,43],[42,43],[46,40],[46,44],[42,46],[32,46],[28,44]))
 await p('metal',metalL,P([29,42],[33,44],[41,44],[45,42],[45,43],[41,45],[33,45],[29,43]))
 await r('guard',ink,23,20,2,1)
 // author-designated neutral inscription, not a supported material example
 await r('ignored','#c7b895',7,28,4,1)
},[[31,33,1,2],[23,20,2,1]])
sdk.close()
