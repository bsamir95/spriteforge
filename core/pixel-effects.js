import { asset, id, label, register, result, rgb, tools, z } from './registry.js'
import { check, color, png, resize } from './raster.js'
import { findAsset, findLayer } from './store.js'
import { applyKitEditRecipe } from './kit-edit-operations.js'
import { projectGroundShadow } from './ground-shadow.js'
import { protectedRasterMask } from './protected-regions.js'

const light = {
  'left': [-1, 0], 'right': [1, 0], 'top': [0, -1], 'bottom': [0, 1],
  'top-left': [-1, -1], 'top-right': [1, -1], 'bottom-left': [-1, 1], 'bottom-right': [1, 1],
}
const colorField = { color: rgb }
const effect = z.union([
  z.strictObject({ type: z.literal('outline'), ...colorField }),
  z.strictObject({ type: z.literal('outline'), source: z.literal('project') }),
  z.strictObject({ type: z.literal('shadow'), ...colorField, dx: z.int().min(-8).max(8), dy: z.int().min(-8).max(8) }),
  z.strictObject({ type: z.literal('ground-shadow'), ...colorField, light: z.enum(Object.keys(light)),
    profile: z.enum(['upright','low-profile']), sourceAnchor: z.tuple([z.int().min(0).max(512),z.int().min(0).max(512)]),
    height: z.int().min(1).max(128), opacity: z.int().min(1).max(255).default(70) }),
  z.strictObject({ type: z.literal('shade'), ...colorField, light: z.enum(Object.keys(light)),
    depth: z.int().min(1).max(8), dither: z.boolean().default(false) }),
])
const input = { ...asset, layerId: id, effect }

function interiorShade(source, operation) {
  const { w, h, data } = source
  const [lx, ly] = light[operation.light]
  const pixels = Buffer.from(data)
  const ink = color(operation.color)
  const opaque = (x, y) => x >= 0 && y >= 0 && x < w && y < h && data[(y * w + x) * 4 + 3] === 255
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const at = (y * w + x) * 4
    check(data[at + 3] === 0 || data[at + 3] === 255, 'Pixel effects require fully opaque or transparent pixels')
    if (!data[at + 3]) continue
    let distance = 1
    while (distance <= operation.depth && opaque(x - lx * distance, y - ly * distance)) distance++
    if (distance > operation.depth) continue
    // The outer edge is solid. Only the inward edge of the shade band is dithered.
    // Light-relative coordinates preserve horizontal/vertical reflection parity.
    const gridX = lx > 0 ? w - 1 - x : x, gridY = ly > 0 ? h - 1 - y : y
    if (operation.dither && distance > 1 && distance === operation.depth && ((gridX + gridY) & 1)) continue
    pixels.set(ink, at)
  }
  return { w, h, data: pixels }
}

function compute({ p, store }, { assetId, layerId, effect }) {
  const a = findAsset(p, assetId), layer = findLayer(a, layerId)
  check(a.frames.length === 1 && !a.skeleton && !a.rigs?.length && !a.directionSet &&
    !a.styleFamily && !a.tileset && !a.grid && !a.layers.some(({ attachment }) => attachment),
    'Pixel effects require standalone static, unrigged artwork')
  if(effect.type==='ground-shadow'){
    check(!a.sceneStage&&!a.tilemap,'Ground projection requires an isolated asset, not a scene or tilemap')
    check(!p.style.locked || p.style.palette.some(value=>value.toLowerCase()===effect.color.toLowerCase()),
      'Choose an effect color already in the locked project palette')
    check(a.layers.every(l=>!l.visible || (l.blend==='normal'&&l.opacity===1)),
      'Ground projection requires ordinary opaque visible layers; hide translucent effects first')
    return {a,layer,...projectGroundShadow(store.render(a),effect),groundShadow:true}
  }
  check(a.width <= 1024 && a.height <= 1024, 'Pixel effects support up to 1024 pixels per side')
  check(!layer.vector && !layer.mask && layer.x === 0 && layer.y === 0 &&
    !Object.keys(a.frames[0].overrides[layer.id] ?? {}).length, 'Choose an unmasked raster layer without offsets or frame keys')
  check(layer.visible && layer.opacity > 0, 'Choose a visible layer for pixel effects')
  const fromProject = effect.type === 'outline' && effect.source === 'project'
  const width = fromProject ? p.style.outline : 1
  if (fromProject) {
    check(Number.isInteger(width) && width >= 1 && width <= 4,
      'Project contour supports 1–4 px. Change the project outline width or choose the manual contour.')
    effect = { type: 'outline', color: p.style.outlineColor }
  }
  check(!p.style.locked || p.style.palette.some((value) => value.toLowerCase() === effect.color.toLowerCase()),
    'Choose an effect color already in the locked project palette')
  check(effect.type !== 'shadow' || effect.dx !== 0 || effect.dy !== 0, 'Offset shadow requires a nonzero offset')
  const before = store.pixels(a, layer.pixels)
  check(before.data.some((value, offset) => offset % 4 === 3 && value), 'Choose a layer with visible pixels')
  const after = effect.type === 'shade' ? interiorShade(before, effect) :
    applyKitEditRecipe(before, { version: 1, operations: Array(width).fill(effect) }).image
  if (fromProject) {
    const composite = store.render(a), protectedMask = protectedRasterMask(store, a)
    for (let i = 3; i < before.data.length; i += 4) {
      if (before.data[i] || !after.data[i]) continue
      check(!protectedMask?.data[i], 'Project contour would enter a protected area')
      check(!composite.data[i], 'Project contour would overlap another visible layer')
    }
  }
  return { a, layer, before, after, ...(fromProject ? { contour: { source: 'project', width, color: effect.color } } : {}) }
}
const previewSize = (image) => {
  const scale = Math.min(1, 256 / Math.max(image.w, image.h))
  return {width:Math.max(1,Math.round(image.w*scale)),height:Math.max(1,Math.round(image.h*scale)),fullResolution:scale===1}
}
const encode = (image, size) => png(size.fullResolution ? image : resize(image, size.width, size.height)).toString('base64')
const example = { assetId: 'drawing', layerId: 'ink', effect: { type: 'shade', color: '#67495a', light: 'top-left', depth: 2 } }
register('pixel_effect.preview', 'Preview the selected raster layer before and after a manual 1 px contour, an opt-in 1–4 px project contour, offset shadow, explicitly height-aware ground shadow companion, or directional interior pixel shade. Never writes.', input, example,
  (c, o) => {
    const { before, after, contour, metadata, groundShadow } = compute(c, o)
    const size=previewSize(before)
    return { before: encode(before,size), after: encode(after,size), mimeType: 'image/png', previewSize:size,
      changed: groundShadow || !before.data.equals(after.data), ...(contour ? { contour } : {}),
      ...(groundShadow ? {groundShadow:metadata} : {}) }
  }, 'read')
register('pixel_effect.apply', 'Copy a static editable asset and apply the requested pixel effect to its selected raster layer only; ground-shadow creates a separately anchored shadow companion from the visible asset.',
  { ...input, name: label.optional() }, example, (c, o) => {
    if(o.effect.type==='ground-shadow')check(o.expectedVersion!==undefined,'Preview the ground shadow before creating its companion')
    if (o.effect.source === 'project') check(o.expectedVersion !== undefined, 'Preview the project contour before saving a copy')
    const { a, layer, before, after, shadow, metadata, groundShadow } = compute(c, o)
    if(groundShadow){
      const normalized=metadata.anchor.map((v,i)=>v/[metadata.width,metadata.height][i])
      const name=o.name??(a.name.slice(0,75)+' (ground shadow)')
      const companion=c.store.add(c.p,name,'Shadows',[{name:'Ground shadow',image:shadow}],{anchor:normalized,pivot:normalized,
        pixelScale:a.pixelScale,worldScale:a.worldScale,tileSize:a.tileSize,perspective:a.perspective,
        references:[a.id],description:'Illustrative 2D projected ground shadow; explicit height '+metadata.estimatedHeight+' px. Source artwork unchanged.'})
      return {...result(companion,[companion.layers[0].id]),layerId:companion.layers[0].id,groundShadow:metadata}
    }
    check(!before.data.equals(after.data), 'The effect does not change any pixels')
    const name = o.name ?? (a.name.slice(0, 82) + ' (pixel effect)')
    const { assetId } = tools.get('asset.duplicate').run(c, { assetId: a.id, name })
    const copy = findAsset(c.p, assetId)
    findLayer(copy, layer.id).pixels = c.store.put(after)
    return { ...result(copy, [layer.id]), layerId: layer.id }
  })
