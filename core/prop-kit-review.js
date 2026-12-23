import {register,z,id} from './registry.js'
import {findAsset} from './store.js'
import {check} from './raster.js'

const range=z.tuple([z.number().min(0).max(64),z.number().min(0).max(64)]).refine(([a,b])=>a<=b,'Expected range must be ascending')
const item=z.strictObject({assetId:id,widthTiles:range.optional(),heightTiles:range.optional()})
const round=n=>Math.round(n*1000)/1000
const inside=(n,r)=>!r||n>=r[0]&&n<=r[1]
const hex=n=>'#'+n.toString(16).padStart(6,'0')

register('quality.review_prop_kit',
 'Read-only review of 1–12 static prop sprites against the current project palette, pixel scale, tile size, world scale and perspective. Reports opaque artwork bounds in tile units (excludes translucent shadows), optional caller-defined proportion ranges, exact off-palette counts and anchor/collision metadata. Does not infer real world dimensions or artistic quality; visual review required.',
 {items:z.array(item).min(1).max(12)},
 {items:[{assetId:'oak',heightTiles:[2,3]},{assetId:'rock',heightTiles:[0.4,1.2]}]},
 ({p,store},o)=>{
  check(new Set(o.items.map(x=>x.assetId)).size===o.items.length,'Each prop must be listed once')
  const assets=o.items.map(({assetId})=>findAsset(p,assetId))
  check(assets.every(a=>a.frames.length===1&&a.width<=256&&a.height<=256),'Review static props up to 256×256 only')
  const expected={pixelScale:p.style.pixelScale,tileSize:p.style.tileSize,worldScale:p.style.worldScale,perspective:p.style.perspective}
  const pal=new Set(p.style.palette.map(c=>parseInt(c.slice(1,7),16)))
  const warnings=[],items=[]
  for(let index=0;index<assets.length;index++){
   const a=assets[index],rule=o.items[index],r=store.render(a,0)
   let left=r.w,top=r.h,right=-1,bottom=-1,opaque=0,partial=0
   const colors=new Map(),off=new Map(),issues=[]
   for(let y=0;y<r.h;y++)for(let x=0;x<r.w;x++){
    const at=(y*r.w+x)*4,alpha=r.data[at+3]
    if(!alpha)continue
    if(alpha!==255){partial++;continue}
    opaque++;left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y)
    const c=r.data[at]*65536+r.data[at+1]*256+r.data[at+2]
    colors.set(c,(colors.get(c)||0)+1)
    if(!pal.has(c))off.set(c,(off.get(c)||0)+1)
   }
   const metadata={pixelScale:a.pixelScale,tileSize:a.tileSize,worldScale:a.worldScale,perspective:a.perspective}
   for(const k of Object.keys(expected))if(metadata[k]!==expected[k])issues.push(k+' differs from project')
   const box=opaque?{x:left,y:top,width:right-left+1,height:bottom-top+1}:null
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
  return {count:items.length,expected,items,validation:{status:warnings.length?'Warning':'Passed',visual:'Human Review Required',errors:[],warnings}}
 },'read')
