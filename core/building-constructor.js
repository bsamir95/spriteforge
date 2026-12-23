import { createHash } from 'node:crypto'
import { register, result, z } from './registry.js'
import { bitmap, blit, bounds, check, png } from './raster.js'
import { digest } from './store.js'
import { buildingRecipeSchema,validateBuildingConstruction } from './building-constructor-schema.js'
import { normalizeBuildingPlan } from './building-footprint.js'
import { renderBuilding } from './building-render.js'

const example={recipe:{name:'Corner farmhouse',plan:{width:5,height:3,rooms:[
  {id:'main',x:0,y:0,width:3,height:3,roof:'gable-x',wallHeight:34},
  {id:'wing',x:3,y:1,width:2,height:2,roof:'gable-y',wallHeight:30},
]},appearance:{seed:13,cellSize:24,roofPitch:8,facade:'plaster'}}}
const shape={recipe:buildingRecipeSchema},stamp=z.string().regex(/^[a-f0-9]{64}$/)

function styleFor(p){
  const s=p.style
  check((s.renderer??'pixel')==='pixel'&&s.perspective==='Three-quarter'&&s.pixelScale===1,
    'Building constructor v1 requires native 1px Three-quarter pixel art; change the project style or use a separate project')
  check(s.lighting==='Upper left'&&s.shadow==='Lower right','Building constructor v1 requires Upper left light and Lower right shadow')
  const m=s.materials??{},materialPalette={}
  // Only user-authored material overrides are applied. Do not replace the
  // renderer's original cohesive palette with unrelated generic defaults.
  for(const [material,key] of [['wood','wood'],['stone','stone'],['glass','glass'],['brick','roof']]){
    if(m[material]?.length===4){
      materialPalette[key+'D']=m[material][0];materialPalette[key]=m[material][1];materialPalette[key+'L']=m[material][2]
      if(key==='wood')materialPalette.woodH=m[material][3]
      if(key==='roof'){materialPalette.roofShade=m[material][0];materialPalette.roofMid=m[material][2]}
    }
  }
  if(s.outlineColor&&s.outlineColor.toLowerCase()!=='#221e32')materialPalette.outline=s.outlineColor
  return {perspective:'Three-quarter',pixelScale:1,worldScale:s.worldScale,lighting:'Upper left',shadow:'Lower right',
    locked:s.locked,palette:s.locked?s.palette.map(p=>p.toLowerCase()):[],...(Object.keys(materialPalette).length?{materialPalette}:{})}
}
function paletteCheck(image,allowed){
  if(!allowed)return
  for(let i=0;i<image.data.length;i+=4)if(image.data[i+3])
    check(allowed.has(image.data.readUIntBE(i,3)),'Generated visible colors fall outside the locked project palette')
}
function plan(c,o){
  check(o.expectedVersion!==undefined,'Pin current project version before previewing a building')
  const norm=normalizeBuildingPlan(o.recipe.plan)
  const recipe={...o.recipe,plan:{width:norm.width,height:norm.height,rooms:norm.rooms}}
  const style=styleFor(c.p)
  const appearance={...recipe.appearance,palette:{...style.materialPalette,...recipe.appearance.palette}}
  const r=renderBuilding(norm,appearance,style.locked?style.palette:undefined)
  const {width,height,pivot,collisionRects}=r
  check(Number.isInteger(width)&&Number.isInteger(height)&&width>=1&&width<=256&&height>=1&&height<=256,'Building must fit a 256px native canvas')
  check(r.layers.length>0&&r.layers.length<=24,'Building output requires 1–24 native layers')
  const combined=bitmap(width,height), allowed=style.locked?new Set(style.palette.map(s=>parseInt(s.slice(1),16))):null
  const names=new Set()
  for(const l of r.layers){
    check(l.image.w===width&&l.image.h===height&&l.image.data.length===width*height*4,'Building layer canvas mismatch')
    check(typeof l.name==='string'&&l.name.length<=96&&!names.has(l.name),'Building layers need distinct valid names');names.add(l.name)
    paletteCheck(l.image,allowed);blit(combined,l.image,0,0,l.opacity??1)
  }
  paletteCheck(combined,allowed)
  const box=bounds(combined);check(box,'Building has no visible pixels')
  let visiblePixels=0;for(let i=3;i<combined.data.length;i+=4)if(combined.data[i])visiblePixels++
  const metrics={pixelSha256:digest(combined.data),layerCount:r.layers.length,bounds:box,visiblePixels,
    roomCount:norm.rooms.length,cellCount:norm.cells.length,exposedEdgeCount:norm.edges.length,joinCount:norm.joins.length}
  const construction=validateBuildingConstruction({schemaVersion:1,recipe,originalWidth:width,originalHeight:height,
    originalPivot:pivot,collisionRects,originalPixelSha256:metrics.pixelSha256,style})
  const fingerprint=createHash('sha256').update(JSON.stringify(['building-constructor-v1',c.p.id,c.row.version,construction,
    r.metadata,metrics,r.layers.map(l=>[l.name,l.opacity??1,digest(l.image.data)])])).digest('hex')
  return {...r,combined,recipe,metrics,construction,fingerprint}
}
function publicResult(r,c){
  return {recipe:r.recipe,width:r.width,height:r.height,pivot:r.pivot,collisionRects:r.collisionRects,metadata:r.metadata,
    metrics:r.metrics,fingerprint:r.fingerprint,reviewedVersion:c.row.version}
}
register('building_constructor.preview','Preview a connected native footprint with user-defined room rectangles, roof types, wall heights and open porch/terrace extensions. Render to layered 1px pixels, not scaled templates. Local deterministic preview with explicit collision rectangles and a review fingerprint; current v1 uses fixed three-quarter projection and upper-left light.',shape,example,(c,o)=>{
  const r=plan(c,o);return {...publicResult(r,c),mimeType:'image/png',data:png(r.combined).toString('base64')}
},'read')
register('building_constructor.apply','Save reviewed native footprint construction as a new layered raster draft in one undo. Preserves original plan provenance and exact collision rectangles; re-preview modified recipe, never overwrite existing assets.',{...shape,fingerprint:stamp},{...example,fingerprint:'0'.repeat(64)},(c,o)=>{
  const r=plan(c,o);check(r.fingerprint===o.fingerprint,'Building construction changed; preview again','CONFLICT')
  const pivot=[r.pivot[0]/r.width,r.pivot[1]/r.height]
  const a=c.store.add(c.p,r.recipe.name,'Architecture',r.layers,{pivot,anchor:pivot,source:'Building constructor',
    license:'Original',provenance:'Reviewed native building construction '+r.fingerprint,buildingConstruction:r.construction,
    ...((r.collisionRects.length===1)?{collision:r.collisionRects[0]}:{})})
  for(const [i,l] of a.layers.entries())l.opacity=r.layers[i].opacity??1
  check(c.store.render(a).data.equals(r.combined.data),'Saved building differs from reviewed native pixels')
  const {fingerprint,reviewedVersion,...meta}=publicResult(r,c)
  return {...result(a),...meta,reviewedFingerprint:fingerprint}
})
