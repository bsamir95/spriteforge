import {z,id} from './registry.js'
import {bitmap,blit,check} from './raster.js'

// A live raster link, not a regenerated recipe, tile layer or collision type.
export const scenePathOverlaySchema=z.strictObject({assetId:id,layerId:id})
export function validateScenePathOverlay(project,scene,width,height) {
  if(!scene.pathOverlay)return null
  const entry=scenePathOverlaySchema.parse(scene.pathOverlay)
  const source=project.assets[entry.assetId]
  check(source?.terrainPath && source.frames.length===1 && !source.skeleton && !source.rigs?.length,
    'Choose a saved continuous terrain path with one raster frame')
  check(source.width===width && source.height===height,'Path overlay must match native map dimensions exactly')
  const layer=source.layers.find(l=>l.id===entry.layerId)
  check(layer && !layer.vector && !layer.attachment && layer.blend==='normal',
    'Choose an existing normal raster layer of the saved continuous terrain path')
  return {source,layer}
}
export function prepareScenePathOverlay(ctx,scene,width,height) {
  const selection=validateScenePathOverlay(ctx.p,scene,width,height)
  if(!selection)return null
  const {source,layer}=selection
  const isolated=ctx.store.render(source,0,layer.id)
  // Exclude opaque ground fields: use an actual transparent path raster.
  check(isolated.data.some((v,i)=>i%4===3 && v===0),'Path overlay must have transparent background, not an opaque ground field')
  const opacity=layer.visible ? layer.opacity*(source.frames[0].overrides[layer.id]?.opacity??1) : 0
  const raster=blit(bitmap(width,height),isolated,0,0,opacity)
  return {raster,image:'path-overlay.png'}
}
