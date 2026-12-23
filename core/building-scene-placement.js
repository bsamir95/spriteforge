import { id,int,register } from './registry.js'
import { check } from './raster.js'
import { digest,findAsset } from './store.js'
import { validateBuildingConstruction } from './building-constructor-schema.js'

export const maxBuildingFootprints=32
export const maxSceneFootprints=128
export function extendedFootprints(boxes=[]){
  return boxes.length>4||boxes.some(b=>b.width>64||b.height>64||!Number.isInteger(b.dx)||!Number.isInteger(b.dy))
}

function canonicalFootprints(m){
  const [px,py]=m.originalPivot
  return m.collisionRects.map(r=>({dx:r.x+r.width/2-px,dy:r.y+r.height/2-py,width:r.width,height:r.height}))
}

export function buildingPlacement(ctx,asset,x,y,raster){
  check(asset.buildingConstruction,'Choose a saved native building construction')
  const m=validateBuildingConstruction(asset.buildingConstruction)
  check(asset.frames.length===1&&!asset.atlasId&&!asset.tileset&&!asset.sceneStage&&!asset.styleFamily,'Building placement requires an original static native raster')
  const image=raster??ctx.store.render(asset)
  check(m.originalWidth===asset.width&&m.originalHeight===asset.height&&image.w===asset.width&&image.h===asset.height&&
    digest(image.data)===m.originalPixelSha256&&Array.isArray(asset.pivot)&&
    m.originalPivot.every((n,i)=>Math.abs(n-asset.pivot[i]*[asset.width,asset.height][i])<1e-9),
  'Building pixels, size or pivot changed; regenerate from the construction plan before using its original collision geometry')
  check(m.collisionRects.length<=maxBuildingFootprints,'Building footprint exceeds 32 canonical rectangles')
  const collisionFootprints=canonicalFootprints(m)
  return {assetId:asset.id,x,y,anchor:m.originalPivot,...(collisionFootprints.length?{collisionFootprints}:{})}
}

export function validateExtendedBuildingProp(ctx,asset,entry,raster){
  const boxes=entry.collisionFootprints??[]
  const exactBoxes=(a,b)=>a.length===b.length&&a.every((r,i)=>['dx','dy','width','height'].every(k=>r[k]===b[i][k]))
  const m=asset.buildingConstruction
  // Preserve the manual legacy route, but never accept stale canonical geometry.
  const matchesSaved=m&&Array.isArray(entry.anchor)&&m.originalPivot.every((n,i)=>n===entry.anchor[i])&&
    !!entry.collisionFootprints&&exactBoxes(boxes,canonicalFootprints(m))
  if(!extendedFootprints(boxes)&&!matchesSaved)return
  check(m,'Ordinary props support at most 4 collision footprints with integer offsets and 64px dimensions')
  const canonical=buildingPlacement(ctx,asset,entry.x,entry.y,raster)
  check(!entry.style&&!entry.collision&&entry.anchor&&canonical.anchor.every((n,i)=>n===entry.anchor[i])&&
    exactBoxes(boxes,canonical.collisionFootprints??[]),'Extended building footprints must exactly match the saved construction anchor and canonical rectangles')
}

register('building_constructor.placement','Return a native Scene Editor prop using the original saved building pivot and exact collision rectangles; no mutation. Reject changed raster, dimensions or pivot. Scene map position and clearance are checked when staging.',
  {assetId:id,x:int(0,1024),y:int(1,1024)},{assetId:'saved-building',x:192,y:192},(ctx,o)=>({prop:buildingPlacement(ctx,findAsset(ctx.p,o.assetId),o.x,o.y)}),'read')
