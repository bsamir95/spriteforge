// Native editable wind grass drawing recipe; supports explicitly authored project color role choices.
import assert from 'node:assert/strict'
import {decode} from '../../core/raster.js'
import {unzipSync} from 'fflate'
import {createHash} from 'node:crypto'
const sha=b=>createHash('sha256').update(b).digest('hex')
const bytes=r=>Buffer.from(r.data,'base64')
export const woodlandGrassColors={base:'#506f4f',leaf:'#647f57',light:'#7c9765',midtone:'#6e895d'}
const durations=[180,120,150,180,150,140,180,200] // 1300 ms, no 100% synchronized groups
const sway=[0,1,2,2,1,0,-1,-1]
export const forms=[
 {name:'Low meadow blades',w:12,h:12,anchor:[6,11],roots:[[4,8],[6,8],[8,8]],tips:[[1,4],[5,2],[10,5]],reach:[1,2,1]},
 {name:'Tall meadow blades',w:16,h:18,anchor:[8,17],roots:[[5,14],[7,14],[9,14],[11,14]],tips:[[2,7],[5,3],[11,1],[13,8]],reach:[1,2,2,1]},
 {name:'Wide grass fan',w:18,h:14,anchor:[9,13],roots:[[5,10],[7,10],[9,10],[11,10],[13,10]],tips:[[1,7],[3,3],[8,1],[14,3],[16,7]],reach:[1,1,2,1,1]}
]
const stroke=(assetId,layerId,color,points,frame)=>({tool:'draw.stroke',args:{assetId,layerId,color,kind:'pencil',size:1,pixelPerfect:true,points,...(frame===undefined?{}:{frame})}})
function runs(a,b){let dif=0;for(let p=0;p<a.length;p+=4)dif+=a.readUInt32BE(p)!==b.readUInt32BE(p);return dif}
export async function authorGrass(go,{palette,colors=woodlandGrassColors,write=()=>{}}){
 assert.ok(Object.values(colors).every(c=>palette.map(p=>p.toLowerCase()).includes(c.toLowerCase())), 'Choose grass color roles from the target project palette')
 const reports=[], assets=[],rasters=[]
 for(const f of forms){
   const a=(await go('asset.create',{name:f.name,width:f.w,height:f.h,category:'Nature'})).asset
   const baseLayer=a.layers[0].id
   await go('layer.update',{assetId:a.id,layerId:baseLayer,patch:{name:'Grounded roots'}})
   const bladeLayer=(await go('layer.create',{assetId:a.id,name:'Editable blade poses'})).layerId
   await go('asset.update',{assetId:a.id,patch:{anchor:[f.anchor[0]/f.w,f.anchor[1]/f.h],pivot:[f.anchor[0]/f.w,f.anchor[1]/f.h]}})
   const roots=f.roots.flatMap(([x,y])=>[stroke(a.id,baseLayer,colors.base,[[x,y],[x,f.h-2]])])
   roots.push(stroke(a.id,baseLayer,colors.base,[[f.anchor[0]-2,f.h-3],[f.anchor[0],f.h-2],[f.anchor[0]+2,f.h-3]]))
   await go('workflow.batch',{steps:roots})
   for(let i=0;i<sway.length;i++){
     if(i)await go('timeline.frame',{assetId:a.id,index:i-1,action:'insert'})
     const shapes=[]
     f.roots.forEach(([rx,ry],j)=>{
       const [tx,ty]=f.tips[j]
       const q=sway[(i+(j%2===0?0:1))%sway.length],dx=Math.round(q*f.reach[j]/2)
       const tip=[Math.max(1,Math.min(f.w-2,tx+dx)),ty+(q===2?1:0)]
       // lower two pixels stay straight, upper bend follows gust.
       const middle=[Math.round((rx+tip[0])/2),Math.round((ry+ty)/2)]
       shapes.push(stroke(a.id,bladeLayer,colors.base,[[rx,ry],[rx,ry-2],middle,tip],i))
       if(j%2===0){
         const edge=[middle[0]+(tip[0]<rx?1:-1),Math.min(ry-1,middle[1]+1)]
         shapes.push(stroke(a.id,bladeLayer,colors.leaf,[[rx,ry-1],edge,tip],i))
         shapes.push(stroke(a.id,bladeLayer,colors.light,[middle,tip],i))
       }
       else shapes.push(stroke(a.id,bladeLayer,colors.midtone,[middle,tip],i))
     })
     await go('workflow.batch',{steps:shapes})
     await go('timeline.frame',{assetId:a.id,index:i,action:'update',tag:'breeze',duration:durations[i]})
   }
   await go('timeline.clip',{assetId:a.id,tag:'breeze',direction:'none',loop:true})
   const frames=[]
   for(let i=0;i<8;i++)frames.push(decode(bytes(await go('render.preview',{assetId:a.id,frame:i}))))
   const hashes=frames.map(f=>sha(f.data))
   assert.ok(new Set(hashes).size>=5)
   const stable=f.roots[0][1],rowBytes=f.w*4
   for(const r of frames){
     assert.deepEqual(r.data.subarray(stable*rowBytes),frames[0].data.subarray(stable*rowBytes))
     for(let y=0;y<f.h;y++)for(let x=0;x<f.w;x++)if(x===0||x===f.w-1||y===0||y===f.h-1)assert.equal(r.data[(y*f.w+x)*4+3],0,'Native safety margin')
     for(let p=0;p<r.data.length;p+=4){assert.ok(r.data[p+3]===0||r.data[p+3]===255);if(r.data[p+3])assert.ok(palette.map(x=>x.toLowerCase()).includes('#'+r.data.subarray(p,p+3).toString('hex')))}
   }
   const archive=unzipSync(bytes(await go('export.asset',{assetId:a.id,format:'frames',tag:'breeze'})))
   for(let i=0;i<8;i++)assert.deepEqual(decode(Buffer.from(archive[i+'.png'])).data,frames[i].data)
   write('grass-'+assets.length+'.gif',bytes(await go('export.asset',{assetId:a.id,format:'gif',tag:'breeze'})))
   reports.push({name:f.name,dimensions:[f.w,f.h],stableRows:f.h-stable,frameHashes:hashes,uniqueFrames:new Set(hashes).size,transitionPixels:frames.map((r,i)=>runs(r.data,frames[(i+1)%8].data)),durationMs:durations})
   assets.push(a);rasters.push(frames)
 }
 return {reports,assets,rasters}
}
