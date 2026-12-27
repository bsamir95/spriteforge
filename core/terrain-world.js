import { z, int, label, id, register, result } from './registry.js'
import { bitmap, check, get, set, png } from './raster.js'
import { elevationSchema, elevationRecipe, elevationStrokeSchema, editElevationStroke, renderElevation, organicElevationField, organicGrade, elevationConnectors } from './elevation-pilot.js'
import { waterway } from './waterway-art.js'
import { renderCurvedTrail } from './curved-trail.js'
import { digest, findAsset } from './store.js'
import { elevatedPathsSchema,drawElevatedPaths,rampLanding,landingStrip,fillLandingStrip } from './world-elevated-paths.js'
import {prepareWorldWaterfall,compositeWorldWaterfall} from './world-waterfall.js'
import { decorateDryGround } from './world-ground-decor.js'
import { zip, jsonFile } from './pack.js'
import { materialMapSchema,materialStrokeSchema,materialRows,materialEligibility,validateMaterials,editMaterialStroke,drawWorldMaterial } from './world-material.js'

const point=z.tuple([int(-128,896),int(-128,896)])
const riverPoint=z.tuple([int(-128,896),int(-128,896),int(16,180)])
const pathNode=z.strictObject({x:int(0,767),y:int(0,767),width:int(6,64),rampApproach:z.tuple([int(0,23),int(0,23)]).optional()})
export const worldSchema=z.strictObject({version:z.literal(1),elevation:elevationSchema,decoration:z.literal('meadow').optional(),
  water:z.strictObject({artRevision:z.union([z.literal(1),z.literal(2)]).optional(),motionProfile:z.literal('mixed-flow-v1').optional(),rivers:z.array(z.array(riverPoint).min(2).max(16)).max(4),lakes:z.array(z.array(point).min(3).max(16)).max(3),bridges:z.array(z.strictObject({from:point,to:point,width:int(12,32)})).max(4).optional()}).optional(),
  waterfall:z.strictObject({artRevision:z.union([z.literal(1),z.literal(2)]).optional(),upperCell:z.tuple([int(0,23),int(0,23)]),rivers:z.array(z.array(riverPoint).min(2).max(16)).max(4),lakes:z.array(z.array(point).min(3).max(16)).max(3)}).optional(),
  pathArt:z.literal('natural').optional(),paths:z.array(z.array(pathNode).min(2).max(32)).max(16).default([]),elevatedPaths:elevatedPathsSchema.optional(),materials:materialMapSchema.optional(),materialArt:z.enum(['classic','organic','landscape']).optional()})
export const worldExample={version:1,elevation:{version:1,heights:[
  '00000000000000000000','00111111000000000000','00111111000000000000',
  '00111111000000000000','00111111000000000000','00000000000000000000',
  '00000000000000000000','00000000000000000000','00000000000000000000',
  '00000000000000000000','00000000000000000000','00000000000000000000',
  '00000000000000000000','00000000000000000000'],rise:24,seed:81,ramps:[[5,4]],rock:'granite',relief:'organic',artRevision:2},
 water:{artRevision:2,rivers:[[[380,0,46],[390,90,50],[430,195,45],[480,260,65],[525,340,57],[640,400,50]]],
 lakes:[[[50,240],[106,218],[151,258],[142,320],[79,340],[42,296]]],
 bridges:[{from:[370,195],to:[490,195],width:24}]},
 paths:[[{x:176,y:168,width:8,rampApproach:[5,4]},{x:221,y:219,width:23},{x:258,y:240,width:22},{x:345,y:195,width:14},{x:370,y:195,width:12}],
 [{x:490,y:195,width:12},{x:520,y:195,width:14},{x:557,y:207,width:22},{x:620,y:251,width:26}]]}

export function renderWorld(input){
 const r=worldSchema.parse(input), elevation=elevationRecipe(r.elevation), w=elevation.heights[0].length*32,h=elevation.heights.length*32
 check(w>=128&&w<=768&&h>=128&&h<=768,'World requires 4–24 cells per axis')
 const base=renderElevation(elevation), pad=base.metadata.originY
 const waterfall=prepareWorldWaterfall(r,elevation,w,h)
 const flat=renderElevation({...elevation,heights:elevation.heights.map(row=>'0'.repeat(row.length)),ramps:[],...(elevation.lateralRamps?{lateralRamps:[]}:{})})
 const water=r.water?waterway({...r.water,width:w,height:h,seed:elevation.seed}):null
 const trail=r.paths.length?renderCurvedTrail({width:w,height:h,seed:elevation.seed,paths:r.paths,rendererRevision:r.pathArt==='natural'?3:2}):null
 const levels=elevation.relief==='organic'?organicElevationField(elevation).levels:Uint8Array.from({length:w*h},(_,i)=>+elevation.heights[Math.floor(i/w/32)][Math.floor(i%w/32)])
 // Explicitly track the final projected source of each pixel for organic ramps.
 // Match organic renderer's grade, row order and face writes exactly. Only
 // the rendered dry lower apron beside an actual ramp can
 // accept a trail over altered *shaded grass*, never a projected cliff face.
 const dryApron=new Uint8Array(w*h)
 if(elevation.relief==='organic'&&elevationConnectors(elevation).length){
   const owners=new Uint8Array(w*(h+pad))
  const grade=organicGrade(elevation,{width:w,height:h,levels})
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const g=grade(x,y),sy=pad+y-g,drop=Math.max(0,g-grade(x,y+1))
   owners[sy*w+x]=levels[y*w+x]===0&&g===0?1:0
   for(let d=0;d<drop;d++)if(sy+1+d<h+pad)owners[(sy+1+d)*w+x]=0
  }
  for(const c of elevationConnectors(elevation)){
   if(c.direction!=='south'&&!r.paths.some(path=>path.some(p=>p.rampApproach?.[0]===c.x&&p.rampApproach?.[1]===c.y)))continue
   if(elevation.heights[c.lowY]?.[c.lowX]!=='0')continue
   const landing=rampLanding(c,false)
   for(const [x,y] of landingStrip(landing,c.direction==='south'?8:16,8))
    if(x>=0&&x<w&&y>=0&&y<h&&x>>5===c.lowX&&y>>5===c.lowY&&owners[(y+pad)*w+x]&&levels[y*w+x]===0)dryApron[y*w+x]=1
  }
 }
 // A declared ramp approach extends a deliberately noise-safe endpoint to
 // the exact lower landing. The extra six-pixel-wide strip is validated before
 // any composition; no painted pixel may belong to a ramp/face/upper surface.
 // This keeps stochastic path edge noise away from the upper row.
 for(const path of r.paths)for(const [index,node] of path.entries()){
  if(!node.rampApproach)continue
  check(index===0||index===path.length-1,'Ramp approach is allowed only on a path endpoint')
  const [rx,ry]=node.rampApproach,c=elevationConnectors(elevation).find(c=>c.x===rx&&c.y===ry)
  check(elevation.relief==='organic'&&c&&elevation.heights[c.lowY]?.[c.lowX]==='0','Ramp approach requires an organic level-one ramp to level zero')
  const landing=rampLanding(c,false)
  check(node.x===landing.endpoint[0]&&node.y===landing.endpoint[1]&&node.width===8,'Ramp approach endpoint must be centered eight pixels from its ramp edge and eight pixels wide')
  fillLandingStrip(trail.trail,landing,(px,py)=>check(dryApron[py*w+px],'Ramp approach must be on proven dry lower apron'))
 }
 const altered=new Uint8Array(w*h)
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const b=((y+pad)*w+x)*4,n=y*w+x
  altered[n]=levels[n]>0||elevation.heights[y>>5][x>>5]!=='0'||base.image.data.readUInt32LE(b)!==flat.image.data.readUInt32LE(b)?1:0
 }
 const matRows=materialRows(r),materialEligible=materialEligibility(w,h,altered,water)
 if(waterfall){const [cx,cy]=r.waterfall.upperCell;for(let yy=cy;yy<=cy+1;yy++)materialEligible[yy*(w/32)+cx]=0}
 validateMaterials(matRows,materialEligible)
 const output=bitmap(w,h+pad);base.image.data.copy(output.data)
 const routing=bitmap(w,h)
 const waterBlocked=water?(water.routing??water.mask):null
 const clear=(x,y)=>x>=0&&x<w&&y>=0&&y<h
 function affected(x,y){
  for(let dy=-5;dy<=5;dy++)for(let dx=-5;dx<=5;dx++)if(clear(x+dx,y+dy)&&altered[(y+dy)*w+x+dx])return true
  return false
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const n=y*w+x,b=n*4,visual=((y+pad)*w+x)*4
  const wet=!!water?.mask.data[b],deck=!!water?.deckMask?.data[b],blocked=!!waterBlocked?.data[b]
  const reserved=!!waterfall?.reserved[n],fallProjected=waterfall?.prepared.mask.data[visual]===255
  if(reserved||fallProjected)check(!wet&&!deck&&!trail?.trail.data[b+3]&&matRows[y>>5][x>>5]==='g','Waterfall conflicts with regular water, bridge, path or material')
  if((wet||deck)&&affected(x,y))check(false,'Water or bridge is too close to elevated or projected terrain')
  set(routing,x,y,(blocked||reserved)?[255,255,255,255]:[0,0,0,255])
  if(water&&!altered[n]&&!reserved&&!fallProjected)water.image.data.copy(output.data,visual,b,b+4)
  const paintedMaterial=r.materials&&drawWorldMaterial(output,x,y,pad,matRows,elevation.seed,r.materialArt)
  if(trail?.trail.data[b+3]){
   check(!altered[n]||dryApron[n],`Trail overlaps elevated or projected terrain at world pixel (${x}, ${y})`)
   check(!blocked,'Trail intersects blocked water or a bridge railing')
   // Natural routes join the actual painted surface instead of drawing a rounded
   // dirt cap over authored paving or cultivated furrows. Keep the geometry and
   // validation intact; legacy recipes retain their original painter order.
   const joinsSurface=r.pathArt==='natural'&&paintedMaterial&&['f','t'].includes(matRows[y>>5][x>>5])
   if(!deck&&!joinsSurface)trail.trail.data.copy(output.data,visual,b,b+4)
  }
 }
 const upperGrade=organicGrade(elevation,{width:w,height:h,levels})
 const elevatedPath=drawElevatedPaths(output,{recipe:r,elevation,levels,w,h,pad,grade:upperGrade,water})
 const anchorFor=(x,y)=>base.metadata.anchors[y*(w/32)+x]
 const fallAt=(x,y)=>waterfall?.prepared.mask.data[(y*w+x)*4]===255
 const freeCell=({x,y})=>!routing.data[( (y*32+16)*w+x*32+16)*4]&&(!waterfall||!fallAt(...anchorFor(x,y).pixel))
 const links=base.metadata.links.filter(([a,b])=>{
   if(!freeCell({x:a[0],y:a[1]})||!freeCell({x:b[0],y:b[1]}))return false
   if(waterfall){
    const [ax,ay]=anchorFor(...a).pixel,[bx,by]=anchorFor(...b).pixel
    const steps=Math.max(Math.abs(bx-ax),Math.abs(by-ay),1)
    for(let i=0;i<=steps;i++)if(fallAt(Math.round(ax+(bx-ax)*i/steps),Math.round(ay+(by-ay)*i/steps)))return false
   }
   for(let i=0;i<=32;i++){const x=a[0]*32+16+(b[0]-a[0])*i,y=a[1]*32+16+(b[1]-a[1])*i;if(!clear(x,y)||routing.data[(y*w+x)*4])return false}
   return true
 })
 let decoration
 if(r.decoration==='meadow'){
  const eligible=new Uint8Array(w*h),wet=new Uint8Array(w*h)
  for(let n=0;n<w*h;n++){const b=n*4;wet[n]=water?.mask.data[b]?1:0;eligible[n]=!waterfall?.reserved[n]&&waterfall?.prepared.mask.data[((Math.floor(n/w)+pad)*w+n%w)*4]!==255&&matRows[Math.floor(n/w/32)][(n%w)>>5]==='g'&&!altered[n]&&!wet[n]&&!water?.deckMask?.data[b]&&!trail?.trail.data[b+3]?1:0}
  decoration=decorateDryGround(output,{w,h,pad,seed:elevation.seed,eligible,wet})
 }
 compositeWorldWaterfall(output,waterfall)
 const meta={...base.metadata,width:w,height:h+pad,worldWidth:w,worldHeight:h,originY:pad,links,blockedCells:base.metadata.anchors.filter(a=>!freeCell(a)).map(a=>[a.x,a.y]),crossings:water?.crossings??[],routingMask:{file:'routing-mask.png',white:waterfall?'water, railing, or reserved waterfall cell':'water or railing',black:'dry or deck',coordinates:'world pixels; elevation links separately enforce cliffs'},composition:'waterway ground / elevation silhouette / dry trail; bridge preserved',...(waterfall?{waterfall:{upperCell:r.waterfall.upperCell,dropLevels:waterfall.prepared.drop,dropPixels:waterfall.prepared.faceBottom-waterfall.prepared.faceTop,sourceWetPixels:waterfall.prepared.top,basinWetPixels:waterfall.prepared.bottom,routing:'both cells blocked'}}:{}),...(elevatedPath?{elevatedPath:{paintedPixels:elevatedPath.paintedPixels,maskSha256:digest(png(elevatedPath.mask))}}:{}),...(decoration?{decoration:{profile:r.decoration,stats:decoration.stats,maskSha256:digest(png(decoration.mask))}}:{})}
 return {recipe:{...r,elevation},image:output,routing,metadata:meta,materialEligible,...(waterfall?{waterfall}:{}),...(elevatedPath?{elevatedPathMask:elevatedPath.mask}:{}),...(decoration?{decorationMask:decoration.mask}:{})}
}
function preview(recipe){
 const p=renderWorld(recipe),bytes=png(p.image)
 return {recipe:p.recipe,metadata:p.metadata,data:bytes.toString('base64'),mimeType:'image/png',fileName:'world.png',fingerprint:digest(bytes)}
}
register('terrain.world.example','Example mixed terrain recipe. Separate dry and raised regions.',{}, {},()=>({recipe:worldExample}),'read')
register('terrain.world.preview','Preview composed mixed terrain, bounded raster recipe.',{recipe:worldSchema},{recipe:worldExample},(_,{recipe})=>preview(recipe),'preview')
register('terrain.world.stroke','Preview an atomic elevation stroke and validate all water/trail constraints.',{recipe:worldSchema,stroke:elevationStrokeSchema},{recipe:worldExample,stroke:{kind:'height',height:1,points:[[2,2]]}},(_,{recipe,stroke})=>{
 const e=editElevationStroke(recipe.elevation,stroke)
 return {...preview({...recipe,elevation:e.recipe}),selectedCells:e.selectedCells,changedCells:e.changedCells}
},'preview')
register('terrain.world.material_stroke','Preview a dry level-zero material stroke or connected fill, with atomic overlap rejection.',{recipe:worldSchema,stroke:materialStrokeSchema},{recipe:worldExample,stroke:{kind:'soil',points:[[0,0]]}},(_,{recipe,stroke})=>{
 const initial=renderWorld(recipe),e=editMaterialStroke(initial.recipe,stroke,initial.materialEligible)
 return {...preview(e.recipe),selectedCells:e.selectedCells,changedCells:e.changedCells}
},'preview')
register('terrain.world.save','Save a reviewed mixed terrain raster with replayable recipe.',{recipe:worldSchema,fingerprint:z.string().regex(/^[a-f0-9]{64}$/),name:label.default('Mixed terrain')},{recipe:worldExample,name:'Mixed terrain'},({p,store},args)=>{
 check(args.expectedVersion!==undefined,'Preview the world before saving')
 const w=renderWorld(args.recipe),hash=digest(png(w.image))
 check(hash===args.fingerprint,'World pixels changed; preview again','CONFLICT')
 const a=store.add(p,args.name,'Terrain',[{name:'Mixed terrain',image:w.image}],{source:'Terrain world',worldSource:{recipe:w.recipe,fingerprint:hash}})
 return {...result(a),metadata:w.metadata}
})
register('terrain.world.open','Open the saved source recipe; raster edits remain separate.',{assetId:id},{assetId:'mixed-terrain'},({p},args)=>{
 const a=findAsset(p,args.assetId)
 check(a.worldSource?.recipe,'Asset has no world recipe')
 return preview(a.worldSource.recipe)
},'read')
register('terrain.world.export','Export mixed raster, canonical recipe and world-pixel routing mask (not a native tile map).',{recipe:worldSchema},{recipe:worldExample},(_,{recipe})=>{
 const p=renderWorld(recipe),rendered=png(p.image),routing=png(p.routing)
 return {data:Buffer.from(zip({'world.png':rendered,'routing-mask.png':routing,...(p.elevatedPathMask?{'elevated-path-mask.png':png(p.elevatedPathMask)}:{}),...(p.waterfall?{'waterfall-mask.png':png(p.waterfall.prepared.mask),'fall-face-mask.png':png(p.waterfall.prepared.fallMask)}:{}),...(p.decorationMask?{'decoration-mask.png':png(p.decorationMask)}:{}),'world.json':jsonFile({recipe:p.recipe,metadata:p.metadata,sha256:{png:digest(rendered),routing:digest(routing)}})})).toString('base64'),mimeType:'application/zip',fileName:'terrain-world.zip',metadata:p.metadata}
},'read')
