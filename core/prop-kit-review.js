import {register,z,id} from './registry.js'
import {findAsset} from './store.js'
import {check} from './raster.js'

const range=z.tuple([z.number().min(0).max(64),z.number().min(0).max(64)]).refine(([a,b])=>a<=b,'Expected range must be ascending')
const item=z.strictObject({assetId:id,widthTiles:range.optional(),heightTiles:range.optional(),shapeReference:id.optional()})
const round=n=>Math.round(n*1000)/1000
const inside=(n,r)=>!r||n>=r[0]&&n<=r[1]
const hex=n=>'#'+n.toString(16).padStart(6,'0')
const key=(x,y)=>(x+512)*1024+y+512
function shapeSimilarity(a,b,mirror=false){
 let shared=0
 for(const n of a){
  const compare=mirror?key(-(Math.floor(n/1024)-512)-1,n%1024-512):n
  if(b.has(compare))shared++
 }
 const union=a.size+b.size-shared
 return {iou:union?round(shared/union):null,changedPositions:union-shared,exact:union>0&&union===shared}
}

// Common fully-opaque bounds policy; translucent shadows are not physical silhouette.
function opaqueBoundsAccumulator(w,h){
 let left=w,top=h,right=-1,bottom=-1
 return {add(x,y){left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)},
  finish(){return right<0?null:{x:left,y:top,w:right-left+1,h:bottom-top+1}}}
}
export function measureOpaqueBounds(image){
 const b=opaqueBoundsAccumulator(image.w,image.h)
 for(let y=0;y<image.h;y++)for(let x=0;x<image.w;x++)if(image.data[(y*image.w+x)*4+3]===255)b.add(x,y)
 return b.finish()
}
register('quality.review_prop_kit',
 'Read-only review of 1–12 static prop sprites against the current project palette, pixel scale, tile size, world scale and perspective. Reports opaque artwork bounds in tile units (excludes translucent shadows), optional caller-defined proportion ranges, exact off-palette counts and anchor/collision metadata. Optional shapeReference compares fully opaque silhouettes aligned on rounded native pivots, including horizontal reflection, without re-scaling. Does not infer real world dimensions or artistic quality; visual review required.',
 {items:z.array(item).min(1).max(12)},
 {items:[{assetId:'oak',heightTiles:[2,3]},{assetId:'rock',heightTiles:[0.4,1.2]}]},
 ({p,store},o)=>{
  check(new Set(o.items.map(x=>x.assetId)).size===o.items.length,'Each prop must be listed once')
  const assets=o.items.map(({assetId})=>findAsset(p,assetId))
  check(assets.every(a=>a.frames.length===1&&a.width<=256&&a.height<=256),'Review static props up to 256×256 only')
  const expected={pixelScale:p.style.pixelScale,tileSize:p.style.tileSize,worldScale:p.style.worldScale,perspective:p.style.perspective}
  const pal=new Set(p.style.palette.map(c=>parseInt(c.slice(1,7),16)))
  const warnings=[],items=[],masks=new Map()
  const compareIds=new Set(o.items.flatMap(x=>x.shapeReference?[x.assetId,x.shapeReference]:[]))
  for(const x of o.items)if(x.shapeReference)check(x.shapeReference!==x.assetId&&assets.some(a=>a.id===x.shapeReference),'shapeReference must be a different listed prop')
  for(let index=0;index<assets.length;index++){
   const a=assets[index],rule=o.items[index],r=store.render(a,0)
   let opaque=0,partial=0
   const bbox=opaqueBoundsAccumulator(r.w,r.h)
   const colors=new Map(),off=new Map(),issues=[]
   const mask=compareIds.has(a.id)?new Set():null
   const pivot=[Math.round(a.pivot[0]*a.width),Math.round(a.pivot[1]*a.height)]
   if(mask)masks.set(a.id,mask)
   for(let y=0;y<r.h;y++)for(let x=0;x<r.w;x++){
    const at=(y*r.w+x)*4,alpha=r.data[at+3]
    if(!alpha)continue
    if(alpha!==255){partial++;continue}
    if(mask)mask.add(key(x-pivot[0],y-pivot[1]))
    opaque++;bbox.add(x,y)
    const c=r.data[at]*65536+r.data[at+1]*256+r.data[at+2]
    colors.set(c,(colors.get(c)||0)+1)
    if(!pal.has(c))off.set(c,(off.get(c)||0)+1)
   }
   const metadata={pixelScale:a.pixelScale,tileSize:a.tileSize,worldScale:a.worldScale,perspective:a.perspective}
   for(const k of Object.keys(expected))if(metadata[k]!==expected[k])issues.push(k+' differs from project')
   const measured=bbox.finish(),box=measured?{x:measured.x,y:measured.y,width:measured.w,height:measured.h}:null
   const tiles=box?{width:round(box.width/expected.tileSize),height:round(box.height/expected.tileSize)}:null
   if(!box)issues.push('No fully opaque artwork')
   else{
    if(!inside(box.width/expected.tileSize,rule.widthTiles))issues.push('Visible width outside requested tile range')
    if(!inside(box.height/expected.tileSize,rule.heightTiles))issues.push('Visible height outside requested tile range')
   }
   const outsidePixels=[...off.values()].reduce((a,b)=>a+b,0)
   if(outsidePixels)issues.push('Opaque colors outside project palette')
   for(const issue of issues)warnings.push(a.name+': '+issue)
   items.push({assetId:a.id,name:a.name,canvas:[a.width,a.height],opaqueBounds:box,visibleTiles:tiles,
    metadata,pivotPixels:a.pivot.map((n,i)=>round(n*(i?a.height:a.width))),collision:a.collision??null,
    opaquePixels:opaque,partialAlphaPixels:partial,usedColors:colors.size,outsidePaletteColors:off.size,
    outsidePalettePixels:outsidePixels,outsideExamples:[...off].sort((a,b)=>b[1]-a[1]||a[0]-b[0]).slice(0,8).map(([c,pixels])=>({color:hex(c),pixels})),issues})
  }
  for(const [i,x] of o.items.entries())if(x.shapeReference){
   const current=masks.get(x.assetId),reference=masks.get(x.shapeReference)
   items[i].shapeComparison={referenceAssetId:x.shapeReference,alignment:'rounded-native-pivot',native:shapeSimilarity(current,reference),reflected:shapeSimilarity(current,reference,true)}
  }
  return {count:items.length,expected,items,validation:{status:warnings.length?'Warning':'Passed',visual:'Human Review Required',errors:[],warnings}}
 },'read')
