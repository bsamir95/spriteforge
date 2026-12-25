import {check} from './raster.js'
import {editable} from './store.js'
import {update} from './registry.js'

// The stage module owns the renderer and registers it at its existing startup
// position. This narrow internal seam avoids changing public tool discovery
// order by importing a later registration module from an earlier one.
let prepareSceneStage
export function bindLinkedSceneRenderer(prepare) {
  check(typeof prepare==='function' && (!prepareSceneStage||prepareSceneStage===prepare), 'Invalid linked scene renderer binding')
  prepareSceneStage=prepare
}
function renderScene(ctx,target) {
  check(prepareSceneStage,'Linked scene renderer is not registered')
  return prepareSceneStage(ctx,{assetId:target.id}).preview
}

// One bounded dependency selection shared by terrain paint and atlas sync. The
// caller runs within the same project edit transaction; no source scene is
// overwritten when a dependent preview is approved, customized or invalid.
export function linkedScenesToRefresh(ctx, changedMapIds) {
  const scenes=Object.values(ctx.p.assets).filter(a=>changedMapIds.has(a.sceneStage?.mapId))
  check(scenes.length<=48 && scenes.reduce((sum,a)=>sum+a.width*a.height,0)<=16_777_216,
    'Linked scenes exceed the refresh budget')
  return scenes
}
function linkedScenePreviewLayer(target) {
  editable(target)
  const layer = target.layers[0]
  check(target.layers.length === 1 && layer.locked && !layer.mask && !layer.vector && !layer.attachment &&
    !layer.x && !layer.y && layer.opacity === 1 && layer.visible && layer.blend === 'normal' &&
    target.frames.length === 1 && !Object.keys(target.frames[0].overrides).length,
  'Linked scene preview has custom edits. Restore its original preview before syncing terrain.')
  return layer
}
// Before replacing a map, reject a stale or manually redrawn/relocked cache.
// It is impossible to tell those cases apart without a prior authoritative hash.
export function verifyLinkedSceneSnapshot(ctx,target) {
  linkedScenePreviewLayer(target)
  const preview=renderScene(ctx,target)
  check(ctx.store.render(target).data.equals(preview.data),
    'Linked scene preview is stale or customized. Reopen and review the scene before saving its preview.')
}
export function refreshLinkedScenePreview(ctx, target) {
  const layer=linkedScenePreviewLayer(target)
  const preview=renderScene(ctx,target)
  check(preview.w === target.width && preview.h === target.height, 'Linked scene preview dimensions have changed')
  layer.pixels = ctx.store.put(preview)
  update(target, [layer.id])
}
