// Reusable scene-fixture authoring via SDK, no bitmap injection.
// Contact is an editable path-layer override, not a collision solver.
import assert from 'node:assert/strict'
import {decode} from '../../../core/raster.js'
import {unzipSync} from 'fflate'

export function contactRuns({width,height,footprints,threshold,doorWidth=20,pathRaster,terrainRaster,seed=17,shades={grass:'#607953',grassDeep:'#596D4D',soil:'#9A8063',soilDeep:'#8B745A'}}){
 const cells=new Map(),hash=(x,y)=>((Math.imul(x+seed,1597334677)^Math.imul(y+23,3812015801))>>>0)%17
 assert.ok(footprints.length&&width>0&&height>0&&threshold.length===2)
 assert.ok(pathRaster.w===width&&pathRaster.h===height&&terrainRaster.w===width&&terrainRaster.h===height)
 const boxes=footprints.map(f=>{assert.ok([f.x,f.y,f.width,f.height].every(Number.isInteger)&&f.width>0&&f.height>0);return {...f,right:f.x+f.width,bottom:f.y+f.height}})
 const covered=(x,y)=>boxes.some(b=>x>=b.x&&x<b.right&&y>=b.y&&y<b.bottom)
 const edgeDistance=(x,y,b)=>Math.max(b.x-x,0,x-b.right+1)
 for(const b of boxes)for(let y=b.y;y<=b.bottom+12;y++)for(let x=b.x-4;x<=b.right+10;x++){
  if(x<0||x>=width||y<0||y>=height||covered(x,y))continue
  // Strongest directly at the front base; shorter left edges, wider
  // lower-right cast direction. Adjacent split rectangles are unified.
  const front=y-b.bottom,dx=edgeDistance(x,y,b),right=x-b.right+1
  const span=(front>=0 && front<=5 && dx<=Math.max(0,5-front)) ||
    (right>=0&&right<=6&&y>=b.y+Math.floor(b.height*.58)&&y<=b.bottom+Math.max(0,6-right))
  if(!span)continue
  const deep=(front>=0&&front<2&&dx===0)||(right>=0&&right<2&&y<b.bottom)
  if(!deep&&hash(x>>1,y>>1)<(front>=3||right>=4?6:2))continue
  // Never paint a dark barrier across the walkable doorway. The porch
  // threshold is separately drawn above this raster by the prop.
  if(Math.abs(x-threshold[0])<doorWidth/2+1&&y>=threshold[1]-3)continue
  const at=4*(y*width+x),onPath=pathRaster.data[at+3]>0
  const base=terrainRaster.data.subarray(at,at+3)
  const grassy=base[1]>base[0]&&base[1]>base[2]
  const c=(onPath||!grassy)?(deep?shades.soilDeep:shades.soil):(deep?shades.grassDeep:shades.grass)
  if(!cells.has(at)||deep)cells.set(at,{x,y,color:c})
 }
 const runs=[]
 for(const {x,y,color} of [...cells.values()].sort((a,b)=>a.y-b.y||a.x-b.x)){
  const last=runs.at(-1)
  if(last&&last.y===y&&last.x+last.length===x&&last.color===color)last.length++
  else runs.push({x,y,length:1,color})
 }
 return {runs,changedPixels:cells.size}
}
export async function applyGroundContact(go,{pathAssetId,terrainAssetId,footprints,threshold,doorWidth=20,seed=17}){
 const source=(await go('asset.inspect',{assetId:pathAssetId})).asset
 const mapR=decode(Buffer.from((await go('render.preview',{assetId:terrainAssetId})).data,'base64'))
 const files=unzipSync(Buffer.from((await go('terrain.path.export',{assetId:pathAssetId})).data,'base64'))
 const pathR=decode(Buffer.from(files['path.png']))
 const {runs,changedPixels}=contactRuns({width:source.width,height:source.height,footprints,threshold,doorWidth,pathRaster:pathR,terrainRaster:mapR,seed})
 assert.ok(runs.length>0&&runs.length<=8192)
 const duplicate=await go('asset.duplicate',{assetId:pathAssetId,name:'Yard path · footprint contact'})
 const info=(await go('asset.inspect',{assetId:duplicate.assetId})).asset
 const layerId=info.layers.find(l=>l.name==='Continuous path').id
 const result=await go('draw.pixel_runs',{assetId:duplicate.assetId,layerId,runs})
 assert.equal(result.requestedPixels,changedPixels)
 return {assetId:duplicate.assetId,layerId,changedPixels:result.changedPixels,runs:runs.length}
}
