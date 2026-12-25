import { asset, frameIndex, id, label, register, result, rgb, tools, update, z } from './registry.js'
import { bitmap, check, color, get, hex, map } from './raster.js'
import { editable, findAsset, findLayer } from './store.js'
import { framePlacements } from './layer-placement.js'
import { clipSettings } from './clips.js'
import { protectedRasterMask } from './protected-regions.js'
import { bodyProfiles, retargetBody } from './body-profile.js'
import { keyModularSecondary, secondaryDefaults } from './secondary-motion.js'

// Each appearance slot is a group of independent raster layers. The skeleton,
// drawing order and clip timeline belong to the character receiving the art.
const slots = {
  hair: ['Hair', 'Braid upper', 'Braid end'],
  outfit: ['Tunic', 'Far upper sleeve', 'Far forearm', 'Near upper sleeve', 'Near forearm', 'Coat back', 'Coat hem'],
  headwear: ['Hood', 'Feather', 'Temple helmet'],
  footwear: ['Far boot', 'Near boot'],
  trousers: ['Far thigh', 'Far shin', 'Near thigh', 'Near shin'],
  scarf: ['Scarf', 'Scarf tail'],
  backpack: ['Backpack'],
  prop: ['Hand prop'],
  weapon: ['Sword'],
}

register(
  'character.secondary_motion',
  'Recalculate editable hair, coat and scarf motion keys from the modular character’s clip poses and timings. Set each strength as a percentage.',
  { ...asset, hair: z.int().min(0).max(150).default(secondaryDefaults.hair), coat: z.int().min(0).max(150).default(secondaryDefaults.coat),
    scarf: z.int().min(0).max(150).default(secondaryDefaults.scarf) },
  { assetId: 'character', hair: 120, coat: 80, scarf: 100 },
  ({ p }, { assetId, hair, coat, scarf }) => {
    const target = findAsset(p, assetId)
    editable(target)
    check(target.generator?.motion === 'modular-study' && target.skeleton, 'Choose a modular character with a skeleton')
    return update(target, keyModularSecondary(target, { hair, coat, scarf }))
  },
)

register(
  'character.retarget_body',
  'Create a proportional character variant from a standard modular master, preserving its artwork, clips and editable skeleton.',
  { ...asset, shape: z.enum(Object.keys(bodyProfiles).filter((shape) => shape !== 'standard')), name: label.optional() },
  { assetId: 'character', shape: 'compact' },
  (context, o) => {
    const source = findAsset(context.p, o.assetId)
    check(source.generator?.motion === 'modular-study' && (!source.generator.bodyShape || source.generator.bodyShape === 'standard'),
      'Choose a standard modular master to derive a body profile')
    const { assetId } = tools.get('asset.duplicate').run(context, { assetId: source.id, name: o.name || `${source.name} ${o.shape}` })
    const target = findAsset(context.p, assetId)
    return result(retargetBody(target, context.store, o.shape))
  },
)

function slotLayer(character, name) {
  const layers = character.layers.filter((layer) => layer.name === name)
  check(layers.length === 1, `Slot requires one ${name} layer`)
  return layers[0]
}

// Apply local donor pixels to the selected target cels only.  A pose, skin
// placement or visibility key is not a pixel drawing: it belongs to the target.
// We require the same coordinate/rig contract rather than assuming that similar
// layer names imply compatible anatomy, and never modify base art in this mode.
function scopedAttachment({ p, store }, target, source, o) {
  check(!target.styleFamily && !target.protectedRegions?.length, 'Scoped appearance requires an independent asset without protected regions')
  check(new Set(o.indices).size === o.indices.length && o.indices.every((i) => target.frames[i]), 'Choose distinct existing target frames')
  check(o.sourceFrame === undefined || source.frames[o.sourceFrame], 'Unknown source frame')
  const facing = (a, i) => {
    const authored = clipSettings(a, a.frames[i].tag)?.direction
    const linked = Object.entries(a.directionSet?.members ?? {}).find(([, id]) => id === a.id)?.[0] ?? a.generator?.facing
    check(!authored || authored === 'none' || !linked || authored === linked, 'Clip direction disagrees with the asset facing')
    return authored && authored !== 'none' ? authored : linked ?? 'none'
  }
  const sourceFacings = new Set(o.sourceFrame === undefined
    ? source.frames.map((_, i) => facing(source, i)) : [facing(source, o.sourceFrame)])
  check(sourceFacings.size === 1, 'Donor base facing is ambiguous; choose a source frame')
  check(o.indices.every((i) => sourceFacings.has(facing(target, i))), 'Choose artwork facing the same direction in the selected frames')
  const pairs = o.slot === 'custom' ? o.layerPairs : slots[o.slot].flatMap((name) => {
    // Adding/removing structural layers would affect every frame, so this
    // scoped path never inserts a missing helmet or other part.
    if (name === 'Temple helmet' &&
      !target.layers.some((l) => l.name === name) && !source.layers.some((l) => l.name === name)) return []
    return [{ targetLayerId: slotLayer(target, name).id, sourceLayerId: slotLayer(source, name).id }]
  })
  check(pairs?.length, 'Choose at least one explicit layer pair for a custom slot')
  check(new Set(pairs.map((pair) => pair.targetLayerId)).size === pairs.length &&
    new Set(pairs.map((pair) => pair.sourceLayerId)).size === pairs.length, 'Layer pairs must be one-to-one')
  check(source.width * source.height * pairs.length <= 48000000, 'Scoped appearance exceeds pixel work limit')
  const targetBones = new Map(target.skeleton.bones.map((b) => [b.id, b]))
  const sourceBones = new Map(source.skeleton.bones.map((b) => [b.id, b]))
  const allowed = p.style.locked ? new Set(p.style.palette.map((ink) => parseInt(ink.slice(1), 16))) : null
  const changes = pairs.map(({ targetLayerId, sourceLayerId }) => {
    const dest = findLayer(target, targetLayerId), art = findLayer(source, sourceLayerId)
    editable(target, dest)
    check(!dest.vector && !art.vector && !dest.attachment && !art.attachment &&
      !target.rigs?.some((joint) => joint.layers.includes(dest.id)) &&
      !source.rigs?.some((joint) => joint.layers.includes(art.id)), 'Scoped appearance supports rigid raster layers without legacy joints or sockets')
    check(dest.x === art.x && dest.y === art.y && dest.mask === art.mask, 'Scoped appearance requires identical base placement and mask')
    const d = target.skeleton.bindings.find((binding) => binding.layerId === dest.id)
    const a = source.skeleton.bindings.find((binding) => binding.layerId === art.id)
    check(!d && !a || d && a && !d.mesh && !a.mesh && d.boneId === a.boneId &&
      d.pivot.every((v, i) => v === a.pivot[i]), 'Scoped appearance requires identical rigid bindings or two unbound layers')
    for (let bone = d && targetBones.get(d.boneId); bone; bone = targetBones.get(bone.parentId)) {
      const donor = sourceBones.get(bone.id)
      check(donor && donor.parentId === bone.parentId && bone.offset.every((v, i) => v === donor.offset[i]),
        'Incompatible rest pose for ' + dest.name)
    }
    const pixels = source.frames[o.sourceFrame]?.overrides[art.id]?.pixels ?? art.pixels
    if (allowed) {
      const data = store.pixels(source, pixels).data
      for (let i = 0; i < data.length; i += 4) {
        check(!data[i + 3] || allowed.has(data[i] << 16 | data[i + 1] << 8 | data[i + 2]), 'Donor cel contains colors outside the locked palette')
      }
    }
    check(o.replaceCels || !o.indices.some((i) => target.frames[i].overrides[dest.id]?.pixels),
      'Target ' + dest.name + ' has painted cels in the selection. Explicitly allow replacing them.')
    return { dest, pixels }
  })
  let detachedLinkedCels = 0
  for (const { dest, pixels } of changes) for (const i of o.indices) {
    const f = target.frames[i]
    const { celLink, ...rest } = f.overrides[dest.id] ?? {}
    if (celLink) detachedLinkedCels++
    f.overrides[dest.id] = { ...rest, pixels }
  }
  if (!target.references.includes(source.id)) target.references.push(source.id)
  return { ...update(target, changes.map(({ dest }) => dest.id)), changedFrames: [...o.indices].sort((a,b) => a-b),
    detachedLinkedCels, sourceFrame: o.sourceFrame ?? null }
}

register(
  'character.swap_attachment',
  'Swap a modular character appearance slot from a compatible character asset. Preserve the target rig, pose timeline and all other artwork. Set replaceCels to replace individually painted cels in the chosen slot. With indices, copy only local donor pixels into selected frames without changing their poses or layer keys; sourceFrame selects donor cel (omit for base), and custom requires explicit layerPairs.',
  { ...asset, sourceAssetId: id, slot: z.enum([...Object.keys(slots), 'custom']), replaceCels: z.boolean().default(false),
    indices: z.array(frameIndex).min(1).max(240).optional(), sourceFrame: frameIndex.optional(),
    layerPairs: z.array(z.strictObject({ targetLayerId: id, sourceLayerId: id })).min(1).max(32).optional() },
  { assetId: 'character', sourceAssetId: 'wardrobe', slot: 'outfit' },
  ({ p, store }, o) => {
    const target = findAsset(p, o.assetId), source = findAsset(p, o.sourceAssetId)
    editable(target)
    check(target.id !== source.id, 'Choose another asset as the appearance source')
    check(target.skeleton && source.skeleton && target.width === source.width && target.height === source.height,
      'Appearance requires matching skeletal canvas sizes')
    check(Boolean(target.skeleton.mirrorX) === Boolean(source.skeleton.mirrorX), 'Choose artwork facing the same direction')
    const directions = (a) => [...new Set((a.clips ?? []).map(({ direction }) => direction))].sort().join(',')
    check(o.slot === 'custom' ? o.indices && o.layerPairs : !o.layerPairs, 'Custom slot requires frame indices and explicit layer pairs')
    check(o.sourceFrame === undefined || o.indices, 'A source frame requires selected target frames')
    if (o.indices) return scopedAttachment({ p, store }, target, source, o)
    check(directions(target) === directions(source), 'Choose artwork facing the same direction')
    const targetBones = new Map(target.skeleton.bones.map((bone) => [bone.id, bone]))
    const sourceBones = new Map(source.skeleton.bones.map((bone) => [bone.id, bone]))
    const changes = slots[o.slot].map((name) => {
      const optional = name === 'Temple helmet'
      if (optional) {
        const donors = source.layers.filter((part) => part.name === name)
        const targets = target.layers.filter((part) => part.name === name)
        check(donors.length <= 1 && targets.length <= 1, 'Slot requires at most one Temple helmet layer')
        if (!donors.length && !targets.length) return null
        if (!donors.length) {
          const dest = targets[0]
          editable(target, dest)
          const cels = target.frames.map((frame) => frame.overrides[dest.id]).filter((over) => over?.pixels)
          check(o.replaceCels || !cels.length, 'Target Temple helmet has painted cels. Explicitly allow replacing them to swap this slot.')
          return { dest, art: { pixels: store.put(bitmap(target.width, target.height)), visible: false, opacity: 1, blend: 'normal' }, cels }
        }
        if (!targets.length) {
          if (!donors[0].visible) return null
          const head = slotLayer(target, 'Hood')
          const binding = target.skeleton.bindings.find(({ layerId }) => layerId === head.id)
          check(binding, 'Target headwear requires a bound hood')
          const dest = store.layer(name, bitmap(target.width, target.height))
          dest.x = head.x
          dest.y = head.y
          const eyes = target.layers.findIndex((part) => part.name === 'Eyes')
          target.layers.splice(eyes < 0 ? target.layers.indexOf(head) + 1 : eyes + 1, 0, dest)
          target.skeleton.bindings.push({ layerId: dest.id, boneId: binding.boneId, pivot: [...binding.pivot] })
        }
      }
      const dest = slotLayer(target, name), art = slotLayer(source, name)
      editable(target, dest)
      check(!dest.vector && !art.vector, 'Appearance slots require raster layers')
      const destBinding = target.skeleton.bindings.find(({ layerId }) => layerId === dest.id)
      const sourceBinding = source.skeleton.bindings.find(({ layerId }) => layerId === art.id)
      check(destBinding && sourceBinding && destBinding.boneId === sourceBinding.boneId &&
        destBinding.pivot.every((value, index) => value === sourceBinding.pivot[index]) && dest.x === art.x && dest.y === art.y,
      `Incompatible binding or pivot for ${name}`)
      for (let bone = targetBones.get(destBinding.boneId); bone; bone = targetBones.get(bone.parentId)) {
        const donor = sourceBones.get(bone.id)
        check(donor && donor.parentId === bone.parentId && bone.offset.every((value, index) => value === donor.offset[index]),
          `Incompatible rest pose for ${name}`)
      }
      check(!source.frames.some((frame) => frame.overrides[art.id]?.pixels), `Source ${name} has frame-specific artwork`)
      const cels = target.frames.map((frame) => frame.overrides[dest.id]).filter((over) => over?.pixels)
      check(o.replaceCels || !cels.length, `Target ${name} has painted cels. Explicitly allow replacing them to swap this slot.`)
      return { dest, art, cels }
    }).filter(Boolean)
    for (const { dest, art, cels } of changes) {
      dest.pixels = art.pixels
      dest.visible = art.visible
      dest.opacity = art.opacity
      dest.blend = art.blend
      if (art.mask) dest.mask = art.mask
      else delete dest.mask
      for (const cel of cels) { delete cel.pixels; delete cel.celLink }
    }
    if (!target.references.includes(source.id)) target.references.push(source.id)
    return update(target, changes.map(({ dest }) => dest.id))
  },
)

register(
  'palette.map_layers',
  'Map RGB colors within selected raster layers and their painted cels. Use selectionOnly on a static raster asset to limit edits to the current canvas selection. Opt into skipping saved protected regions on static assets with respectProtectedRegions. Preserve alpha and masks.',
  { ...asset, layerIds: z.array(id).min(1).max(256), mapping: z.array(z.object({ from: rgb, to: rgb })).min(1).max(256),
    selectionOnly: z.boolean().optional(), respectProtectedRegions: z.boolean().optional() },
  { assetId: 'character', layerIds: ['hair'], mapping: [{ from: '#895039', to: '#6a4f8d' }] },
  ({ p, store }, o) => {
    const target = findAsset(p, o.assetId)
    editable(target)
    const layers = [...new Set(o.layerIds)].map((layerId) => findLayer(target, layerId))
    const mapping = new Map(o.mapping.map(({ from, to }) => [from.toLowerCase(), color(to)]))
    check(mapping.size === o.mapping.length, 'Each source color must appear only once')
    if (p.style.locked) {
      const allowed = new Set(p.style.palette.map((ink) => ink.toLowerCase()))
      check(o.mapping.every(({ to }) => allowed.has(to.toLowerCase())), 'Mapped colors must belong to the locked palette')
    }
    if (o.selectionOnly || o.respectProtectedRegions) {
      if(o.selectionOnly)check(target.selection, 'Create a canvas selection first')
      check(target.frames.length === 1 && !target.skeleton && !target.rigs?.length &&
        !target.grid && !target.tileset && !target.styleFamily && layers.every(layer => !layer.attachment),
        'Selection recolor requires a static raster asset with no rig or attachments')
      const mask = o.selectionOnly ? store.pixels(target,target.selection) : null
      const protectedMask = o.respectProtectedRegions ? protectedRasterMask(store,target) : null
      let changed = 0, protectedPixels=0
      for (const layer of layers) {
        editable(target, layer)
        check(!layer.vector, 'Palette mapping requires raster layers')
        const [{ over, x, y }] = framePlacements(target, target.frames[0], layer)
        const visibleCel = over.pixels ? over : layer
        const mapped = map(store.pixels(target, visibleCel.pixels), (rgba, u, v) => {
          const replacement = rgba[3] && mapping.get(hex(rgba))
          if (!replacement || hex(replacement) === hex(rgba) || (mask&&!get(mask,u+x,v+y)[3])) return rgba
          if (protectedMask&&get(protectedMask,u+x,v+y)[3]){protectedPixels++;return rgba}
          changed++
          return [...replacement.slice(0, 3), rgba[3]]
        })
        visibleCel.pixels = store.put(mapped)
      }
      check(changed > 0, protectedPixels?'All matching pixels are in protected regions':
        o.selectionOnly?'No pixels of that color in the canvas selection':'No matching pixels to recolor')
      return { ...update(target, layers.map(({ id }) => id)), changedPixels: changed, ...(o.respectProtectedRegions?{protectedPixels}:{}) }
    }
    for (const layer of layers) {
      editable(target, layer)
      check(!layer.vector, 'Palette mapping requires raster layers')
      for (const cel of [layer, ...target.frames.map((frame) => frame.overrides[layer.id])]) {
        if (!cel?.pixels) continue
        cel.pixels = store.put(map(store.pixels(target, cel.pixels), (rgba) => {
          const replacement = rgba[3] && mapping.get(hex(rgba))
          return replacement ? [...replacement.slice(0, 3), rgba[3]] : rgba
        }))
      }
    }
    return update(target, layers.map(({ id }) => id))
  },
)
