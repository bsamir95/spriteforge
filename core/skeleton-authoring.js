import { asset, edit, id, label, point, register, result, z } from './registry.js'
import { check } from './raster.js'
import { findAsset } from './store.js'
import { clipOrder } from './clips.js'

edit(
  'skeleton.add_bone',
  'Add a root or child bone. The offset is relative to the parent, or the canvas for the root.',
  { boneId: id, parentId: id.optional(), offset: point },
  { boneId: 'root', offset: [16, 29] },
  (_, { boneId, parentId, offset }, a) => {
    const rig = (a.skeleton ??= { bones: [], chains: [], bindings: [] })
    check(rig.bones.length < 128, 'A skeleton can have at most 128 bones')
    check(!rig.bones.some((bone) => bone.id === boneId), 'Bone already exists')
    check(
      rig.bones.length ? rig.bones.some((bone) => bone.id === parentId) : parentId === undefined,
      'Choose an existing parent, or leave it empty for the first bone',
    )
    rig.bones.push({ id: boneId, ...(parentId ? { parentId } : {}), offset })
  },
)

edit(
  'skeleton.rest_pose',
  'Set a bone’s rest offset in its parent’s coordinates, keeping its children and bindings.',
  { boneId: id, offset: point },
  { boneId: 'forearm', offset: [0, 5] },
  (_, { boneId, offset }, a) => {
    const rig = a.skeleton
    const bone = rig?.bones.find((part) => part.id === boneId)
    check(bone, 'Choose an existing bone')
    if (rig.chains.some((chain) => chain.lowerId === boneId || chain.endId === boneId))
      check(Math.hypot(...offset) > 0, 'An IK segment needs nonzero length')
    bone.offset = offset
  },
)

edit(
  'skeleton.bind_layer',
  'Bind a raster or vector layer to a bone at a pivot in the source artwork coordinates. Omit the bone to unbind.',
  { layerId: id.optional(), boneId: id.optional(), pivot: point.optional() },
  { layerId: 'boot', boneId: 'foot', pivot: [16, 27] },
  (_, { boneId, pivot }, a, layer) => {
    const rig = a.skeleton
    check(rig, 'Create a skeleton first')
    if (boneId) {
      check(rig.bones.some((bone) => bone.id === boneId) && pivot, 'Choose a bone and a layer pivot')
      check(!layer.attachment && !a.rigs?.some((joint) => joint.layers.includes(layer.id)), 'Detach the existing layer link or joint first')
    }
    rig.bindings = rig.bindings.filter(({ layerId }) => layerId !== layer.id)
    if (boneId) rig.bindings.push({ layerId: layer.id, boneId, pivot })
  },
)

edit(
  'skeleton.add_chain',
  'Create a two-bone IK chain with an upper bone, its child and an end effector.',
  { chainId: id, upperId: id, lowerId: id, endId: id, bend: z.union([z.literal(1), z.literal(-1)]) },
  { chainId: 'hand', upperId: 'arm', lowerId: 'forearm', endId: 'hand', bend: 1 },
  (_, { chainId, upperId, lowerId, endId, bend }, a) => {
    const rig = a.skeleton
    check(rig, 'Create a skeleton first')
    const bones = new Map(rig.bones.map((bone) => [bone.id, bone]))
    check(bones.get(lowerId)?.parentId === upperId && bones.get(endId)?.parentId === lowerId, 'Choose three consecutive bones')
    check(rig.chains.length < 64 && !rig.chains.some((chain) => chain.id === chainId), 'Invalid or duplicate IK chain')
    check(
      !rig.chains.some((chain) => [chain.upperId, chain.lowerId].some((id) => id === upperId || id === lowerId)),
      'A joint can be driven by only one IK chain',
    )
    check([lowerId, endId].every((id) => Math.hypot(...bones.get(id).offset) > 0), 'IK bones need nonzero lengths')
    rig.chains.push({ id: chainId, upperId, lowerId, endId, bend })
  },
)

register(
  'skeleton.reuse',
  'Create a separate character from base artwork and an equal-size skeleton template. Bind layers with matching names and reuse its pose timelines.',
  { ...asset, templateId: id, name: label.optional(), layerMap: z.record(id, id).optional(), tags: z.array(label).min(1).max(32).optional() },
  { assetId: 'custom-character', templateId: 'rig-template' },
  ({ p, store }, o) => {
    const art = findAsset(p, o.assetId), donor = findAsset(p, o.templateId)
    check(donor.skeleton, 'Choose a template with a skeleton')
    check(art.width === donor.width && art.height === donor.height, 'Match the template canvas size before reusing its skeleton')
    const fork = store.add(p, o.name || art.name + ' rig', art.category, art.layers.map((layer) => ({
      name: layer.name, image: store.pixels(art, layer.pixels),
    })), {
      source: 'Skeleton template',
      anchor: donor.anchor,
      references: [...new Set([art.id, donor.id])],
      clips: donor.clips ? structuredClone(donor.clips) : undefined,
    })
    const layers = new Map()
    const duplicates = new Set()
    for (const [index, layer] of art.layers.entries()) {
      const current = fork.layers[index]
      const { visible, opacity, blend, x, y, mask, vector } = layer
      Object.assign(current, { visible, opacity, blend, x, y, mask, vector })
      if (layers.has(layer.name)) duplicates.add(layer.name)
      layers.set(layer.name, current.id)
    }
    const donorCounts = new Map()
    for (const { name } of donor.layers) donorCounts.set(name, (donorCounts.get(name) ?? 0) + 1)
    const match = new Map(donor.layers
      .filter(({ name }) => donorCounts.get(name) === 1 && layers.has(name) && !duplicates.has(name))
      .map(({ name, id }) => [id, layers.get(name)]))
    // Mapping keys are artwork layers; values are template layers. Explicit mapping wins over a name match.
    const explicit = new Set()
    for (const [sourceId, templateId] of Object.entries(o.layerMap ?? {})) {
      const index = art.layers.findIndex(({ id }) => id === sourceId)
      check(index >= 0 && donor.skeleton.bindings.some(({ layerId }) => layerId === templateId),
        'Map an artwork layer to a bound template layer')
      check(!explicit.has(templateId), 'Choose one artwork layer for each template slot')
      explicit.add(templateId)
      const target = fork.layers[index].id
      for (const [key, value] of match) if (value === target) match.delete(key)
      match.set(templateId, target)
    }
    const filter = o.tags ? new Set(o.tags) : null
    const frameMap = new Map(donor.frames.flatMap(({ tag }, index) => !filter || filter.has(tag) ? [[index, 0]] : []))
    let position = 0
    for (const index of frameMap.keys()) frameMap.set(index, position++)
    check(position > 0 && (!filter || o.tags.every((tag) => clipOrder(donor, tag).length)), 'Choose existing template clips')
    if (filter && fork.clips) fork.clips = fork.clips.filter(({ tag }) => filter.has(tag)).map((clip) =>
      clip.order ? { ...clip, order: clip.order.map((index) => frameMap.get(index)) } : clip)
    fork.skeleton = {
      ...(donor.skeleton.mirrorX ? { mirrorX: true } : {}),
      bones: structuredClone(donor.skeleton.bones),
      chains: structuredClone(donor.skeleton.chains),
      bindings: donor.skeleton.bindings.flatMap(({ layerId, boneId, pivot }) =>
        match.has(layerId) ? [{ layerId: match.get(layerId), boneId, pivot: [...pivot] }] : [],
      ),
    }
    fork.frames = donor.frames.filter((_, index) => frameMap.has(index)).map(({ tag, duration, event, bonePose, ikTargets, layerOrder }) => ({
      tag, duration, event,
      ...(bonePose ? { bonePose: structuredClone(bonePose) } : {}),
      ...(ikTargets ? { ikTargets: structuredClone(ikTargets) } : {}),
      ...(layerOrder ? { layerOrder: layerOrder.map((id) => match.get(id)).filter(Boolean) } : {}),
      overrides: {},
    }))
    return result(fork)
  },
)
