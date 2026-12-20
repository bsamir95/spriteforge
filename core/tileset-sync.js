import { asset, int, register, rgb, update, z } from './registry.js'
import { bitmap, blit, check, png, resize } from './raster.js'
import { digest, editable } from './store.js'
import { prepareLinkedRecolor } from './tileset-pilot.js'
import { refreshLinkedScenePreview } from './scene-stage.js'

const fields = { ...asset, from:rgb, to:rgb, sourceTile:int(0,55).optional() }
const example = { assetId:'authored-atlas', from:'#445566', to:'#556677' }

function synchronize(ctx, o) {
  const { atlas, changes, artwork, changedPixels } = prepareLinkedRecolor(ctx, o.assetId, o)
  editable(atlas)
  const authoredLayer = atlas.layers.find(l=>l.id === atlas.tileset.authoredSourceLayer)
  const resolvedLayer = atlas.layers[0]
  check(atlas.layers.length === 2 && resolvedLayer !== authoredLayer && resolvedLayer.locked && resolvedLayer.visible &&
    authoredLayer?.locked && !authoredLayer.visible && atlas.frames.length === 1 &&
    !Object.keys(atlas.frames[0].overrides).length, 'Restore the original authored atlas layers before syncing terrain')
  const changed = changes.filter(e=>e.changed)
  const changedIds = new Set(changed.map(({map})=>map.id))
  const scenes = Object.values(ctx.p.assets).filter(a=>changedIds.has(a.sceneStage?.mapId))
  check(scenes.length <= 48 && scenes.reduce((sum,a)=>sum+a.width*a.height,0) <= 16_777_216,
    'Linked scenes exceed the refresh budget')
  const review = digest(JSON.stringify([ctx.row.version, atlas.id, changes[0].after.tileset.sha256.rgba,
    changed.map(({map})=>map.id), scenes.map(({id})=>id)]))
  if (o.review !== undefined)
    check(o.expectedVersion === ctx.row.version && review === o.review, 'Preview the current recolor before applying', 'CONFLICT')
  for (const {map,before} of changed) {
    editable(map, map.layers[0])
    const layer = map.layers[0]
    check(map.layers.length === 1 && map.frames.length === 1 && !Object.keys(map.frames[0].overrides).length &&
      !layer.mask && !layer.vector && !layer.attachment && !layer.x && !layer.y && layer.visible &&
      layer.opacity === 1 && layer.blend === 'normal' && ctx.store.render(map).data.equals(before.preview.data),
    'A linked map has custom raster edits. Restore its generated terrain before syncing.')
  }
  const { after } = changes[0]
  authoredLayer.pixels = ctx.store.put(artwork)
  resolvedLayer.pixels = ctx.store.put(after.atlas)
  atlas.tileset = { ...after.info, authoredSourceLayer:authoredLayer.id }
  update(atlas)
  for (const {map,after} of changed) {
    map.layers[0].pixels = ctx.store.put(after.preview)
    update(map)
  }
  for (const scene of scenes) refreshLinkedScenePreview(ctx, scene)
  return { atlas, changes, changed, scenes, review, changedPixels }
}

function summary({atlas,changes,changed,scenes,review,changedPixels}) {
  return { assetId:atlas.id, reviewedVersion:review, changedPixels, checkedMapCount:changes.length,
    updatedMaps:changed.map(({map})=>({id:map.id,name:map.name})),
    updatedScenes:scenes.map(({id,name})=>({id,name})) }
}

register('tileset.preview_recolor_linked', 'Preview an exact color replacement in an authored Blob 47 atlas. One source slot preserves its border. No edits are saved.',
  fields, example, (ctx,o)=>{
    const plan = synchronize(ctx,o)
    const {before,after} = plan.changed[0] ?? plan.changes[0]
    const a = plan.changed.length ? before.preview : before.atlas
    const b = plan.changed.length ? after.preview : after.atlas
    const scale = Math.min(1, 320 / a.w, 256 / a.h)
    const w = Math.max(1,Math.round(a.w*scale)), h = Math.max(1,Math.round(a.h*scale))
    const contact = blit(bitmap(2*w+6,h),resize(a,w,h),0,0)
    blit(contact,resize(b,w,h),w+6,0)
    return { ...summary(plan), fileName:'tileset-recolor-preview.png', mimeType:'image/png',
      data:png(contact).toString('base64') }
  }, 'preview')

register('tileset.recolor_linked', 'Apply a reviewed color replacement and refresh dependent maps and saved scenes in one undoable revision. Tile IDs, props, collisions, and spawn are unchanged.',
  { ...fields, review:z.string().regex(/^[0-9a-f]{64}$/) }, { ...example, review:'0'.repeat(64) },
  (ctx,o)=>summary(synchronize(ctx,o)))
