import { asset, edit, frameIndex, id, label, point, register, result, tools, update, z } from './registry.js'
import { check } from './raster.js'
import { editable, findAsset } from './store.js'
import { clipOrder } from './clips.js'
import { poseLibrarySchema, rotationLimitsSchema } from './rig-pose-schema.js'
import { orderedIkChains, radians, skeletonContacts, solveSkeleton } from './skeleton.js'
import { retargetBody } from './body-profile.js'
import { directionSetMembers } from './direction-set.js'
import { validateGameMetadata } from './game-metadata.js'
import { validateLayerMesh } from './layer-mesh-schema.js'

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
    const existing = rig.bindings.find(({ layerId }) => layerId === layer.id)
    rig.bindings = rig.bindings.filter(({ layerId }) => layerId !== layer.id)
    if (boneId) rig.bindings.push({ layerId: layer.id, boneId, pivot,
      ...(existing?.mesh && existing.boneId === boneId ? { mesh: existing.mesh } : {}) })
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

// Renaming is a symbolic topology edit, not reparenting or rebinding: every
// reference is migrated in place without changing geometry, layer order or pixels.
function validateRenameReferences(a) {
  const rig = a.skeleton
  check(rig, 'Create a skeleton first')
  const bones = new Map()
  for (const bone of rig.bones) {
    check(!bones.has(bone.id) && (!bone.parentId || bones.has(bone.parentId)), 'Invalid skeleton hierarchy')
    bones.set(bone.id, bone)
  }
  const chains = new Set()
  for (const chain of rig.chains) {
    check(!chains.has(chain.id) && bones.has(chain.upperId) &&
      bones.get(chain.lowerId)?.parentId === chain.upperId &&
      bones.get(chain.endId)?.parentId === chain.lowerId, 'Invalid skeleton IK chain')
    chains.add(chain.id)
  }
  const layers = new Set(a.layers.map(l => l.id)), bound = new Set()
  for (const binding of rig.bindings) {
    check(layers.has(binding.layerId) && !bound.has(binding.layerId) && bones.has(binding.boneId),
      'Invalid skeleton layer binding')
    if (binding.mesh) validateLayerMesh(a, binding, binding.mesh)
    bound.add(binding.layerId)
  }
  for (const frame of [...a.frames, ...(a.poseLibrary ?? [])]) {
    check(Object.keys(frame.bonePose ?? {}).every(key => bones.has(key)), 'Frame or saved pose refers to a missing bone')
    check(Object.keys(frame.ikTargets ?? {}).every(key => chains.has(key)), 'Frame or saved pose refers to a missing IK chain')
    orderedIkChains(rig, frame.ikTargets)
  }
  validateGameMetadata(a)
}
function renameKey(record, before, after) {
  if (!record || !Object.hasOwn(record, before)) return record
  return Object.fromEntries(Object.entries(record).map(([key, value]) => [key === before ? after : key, value]))
}
function renameRigIds({p}, a, kind, before, after, linkedSet) {
  check(before !== after, 'Choose a different ID')
  // A single duplicate intentionally carries directional lineage, but it is
  // not a reciprocal member of that group. Only actual members require an
  // atomic multi-view rename. Never rewrite the source group from a draft.
  const linked = Object.values(a.directionSet?.members ?? {}).includes(a.id)
  check(!linked || linkedSet, 'Rename the complete linked direction set explicitly')
  check(linked || !linkedSet, 'Choose a linked directional character')
  const members = linkedSet ? directionSetMembers(p, a.id).assets : [a]
  // Validate every member before editing any. Generator role IDs also drive
  // procedural appearance and motion tools, so only authored rigs are supported.
  for (const member of members) {
    editable(member)
    check(!member.generator, 'Generator-owned rig IDs are semantic; use an authored custom rig')
    validateRenameReferences(member)
    const entries = kind === 'bone' ? member.skeleton.bones : member.skeleton.chains
    check(entries.some(item => item.id === before), 'Choose an existing ' + kind + ' on every selected view')
    check(!entries.some(item => item.id === after), 'The new ' + kind + ' ID already exists')
  }
  for (const member of members) {
    const rig = member.skeleton, frames = [...member.frames, ...(member.poseLibrary ?? [])]
    if (kind === 'bone') {
      const rename = value => value === before ? after : value
      for (const bone of rig.bones) {
        bone.id = rename(bone.id)
        if (bone.parentId === before) bone.parentId = after
      }
      for (const chain of rig.chains)
        for (const key of ['upperId', 'lowerId', 'endId']) chain[key] = rename(chain[key])
      for (const binding of rig.bindings) {
        binding.boneId = rename(binding.boneId)
        if (binding.mesh) binding.mesh.boneId = rename(binding.mesh.boneId)
      }
      for (const frame of frames) {
        if (frame.bonePose) frame.bonePose = renameKey(frame.bonePose, before, after)
        for (const target of Object.values(frame.ikTargets ?? {}))
          if (!Array.isArray(target) && target.boneId === before) target.boneId = after
      }
      for (const socket of member.gameSockets ?? [])
        if (socket.boneId === before) socket.boneId = after
    } else {
      rig.chains.find(chain => chain.id === before).id = after
      for (const frame of frames)
        if (frame.ikTargets) frame.ikTargets = renameKey(frame.ikTargets, before, after)
    }
    validateRenameReferences(member)
    // edit() updates the selected asset once; the other linked assets share the
    // same project transaction and must receive their own asset revision.
    if (member.id !== a.id) update(member)
  }
  return { renamed: { kind, before, after, assetIds: members.map(member => member.id) } }
}

edit(
  'skeleton.rename_bone',
  'Rename an authored bone and all dependent references without changing geometry or pixels. Linked characters require linkedSet=true to rename all views atomically. Generator-owned IDs are not supported.',
  { boneId: id, newBoneId: id, linkedSet: z.boolean().optional() },
  { boneId: 'foot', newBoneId: 'left-foot' },
  (c, { boneId, newBoneId, linkedSet }, a) => renameRigIds(c, a, 'bone', boneId, newBoneId, linkedSet),
)
edit(
  'skeleton.rename_chain',
  'Rename an authored IK chain and its frame and saved-pose targets without changing geometry or pixels. Linked characters require linkedSet=true to rename all views atomically. Generator-owned IDs are not supported.',
  { chainId: id, newChainId: id, linkedSet: z.boolean().optional() },
  { chainId: 'foot', newChainId: 'left-foot' },
  (c, { chainId, newChainId, linkedSet }, a) => renameRigIds(c, a, 'chain', chainId, newChainId, linkedSet),
)

register(
  'skeleton.reuse',
  'Create a separate character from equal-size base artwork. Motion reuse requires at least one usable visible artwork binding; rigOnly=true copies a neutral skeleton without motion clips for manual setup.',
  { ...asset, templateId: id, name: label.optional(), layerMap: z.record(id, id).optional(), tags: z.array(label).min(1).max(32).optional(), rigOnly: z.boolean().optional() },
  { assetId: 'custom-character', templateId: 'rig-template' },
  ({ p, store }, o) => {
    const art = findAsset(p, o.assetId), donor = findAsset(p, o.templateId)
    check(donor.skeleton, 'Choose a template with a skeleton')
    check(art.width === donor.width && art.height === donor.height, 'Match the template canvas size before reusing its skeleton')
    if (o.rigOnly) {
      check(!o.tags, 'Rig-only preparation does not copy motion clips')
      check(art.frames.length === 1 && !art.skeleton && !art.rigs?.length &&
        art.layers.every(layer => !layer.attachment) && !Object.keys(art.frames[0].overrides ?? {}).length,
      'Rig-only preparation requires static unrigged artwork with no frame overrides')
    }
    const fork = store.add(p, o.name || art.name + ' rig', art.category, art.layers.map((layer) => ({
      name: layer.name, image: store.pixels(art, layer.pixels),
    })), {
      source: 'Skeleton template',
      anchor: donor.anchor,
      references: [...new Set([art.id, donor.id])],
      clips: !o.rigOnly && donor.clips ? structuredClone(donor.clips) : undefined,
      poseLibrary: !o.rigOnly && donor.poseLibrary ? structuredClone(donor.poseLibrary) : undefined,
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
    fork.skeleton = {
      ...(donor.skeleton.mirrorX ? { mirrorX: true } : {}),
      bones: structuredClone(donor.skeleton.bones),
      chains: structuredClone(donor.skeleton.chains),
      bindings: donor.skeleton.bindings.flatMap(({ layerId, ...binding }) =>
        match.has(layerId) ? [{ ...structuredClone(binding), layerId: match.get(layerId) }] : [],
      ),
    }
    // A name match alone is not usable: blank, hidden, masked-out or
    // off-canvas bindings cannot make the copied pose visible. Inspect the
    // actual placed native layer at neutral rest, not donor pixels.
    const usableBindings = fork.skeleton.bindings.filter(({ layerId }) => {
      const layer = fork.layers.find(l => l.id === layerId)
      if (!layer.visible || layer.opacity <= 0) return false
      const image = store.render(fork, 0, layerId)
      return image.data.some((alpha, i) => i % 4 === 3 && Math.round(alpha * layer.opacity) > 0)
    }).length
    const coverage = { boundLayers: fork.skeleton.bindings.length, usableBindings }
    if (o.rigOnly) {
      return { ...result(fork), reuse: { mode: 'rig-only', ...coverage, copiedMotionFrames: 0 } }
    }
    check(usableBindings > 0, 'Motion reuse requires at least one visible, nonempty bound artwork layer. Separate or map artwork layers, or choose rig-only preparation.')
    const filter = o.tags ? new Set(o.tags) : null
    const frameMap = new Map(donor.frames.flatMap(({ tag }, index) => !filter || filter.has(tag) ? [[index, 0]] : []))
    let position = 0
    for (const index of frameMap.keys()) frameMap.set(index, position++)
    check(position > 0 && (!filter || o.tags.every((tag) => clipOrder(donor, tag).length)), 'Choose existing template clips')
    if (filter && fork.clips) fork.clips = fork.clips.filter(({ tag }) => filter.has(tag)).map((clip) =>
      clip.order ? { ...clip, order: clip.order.map((index) => frameMap.get(index)) } : clip)
    fork.frames = donor.frames.filter((_, index) => frameMap.has(index)).map(({ tag, duration, event, bonePose, ikTargets, layerOrder }) => ({
      tag, duration, event,
      ...(bonePose ? { bonePose: structuredClone(bonePose) } : {}),
      ...(ikTargets ? { ikTargets: structuredClone(ikTargets) } : {}),
      ...(layerOrder ? { layerOrder: layerOrder.map((id) => match.get(id)).filter(Boolean) } : {}),
      overrides: {},
    }))
    return { ...result(fork), reuse: { mode: 'motion', ...coverage, copiedMotionFrames: fork.frames.length } }
  },
)

edit(
  'skeleton.rotation_limits',
  'Set or remove minimum and maximum local rotation in degrees. Limits affect the solved FK or IK pose but never erase authored frame keys.',
  { boneId: id, limits: rotationLimitsSchema.nullable() },
  { boneId: 'forearm', limits: { min: -55, max: 80 } },
  (_, { boneId, limits }, a) => {
    const bone = a.skeleton?.bones.find((bone) => bone.id === boneId)
    check(bone, 'Choose an existing bone')
    if (limits) bone.rotationLimits = limits
    else delete bone.rotationLimits
  },
)

const findPose = (a, name) => (a.poseLibrary ?? []).find((pose) => pose.name === name)
function rigOrigin(a) {
  const root = a.skeleton?.bones.find((bone) => !bone.parentId)
  check(root, 'Choose an asset with a skeleton')
  return root.offset
}

edit(
  'skeleton.save_pose',
  'Save frame bone keys and IK targets as a named pose on this asset. No pixel or timing data is copied.',
  { name: label, index: frameIndex, replace: z.boolean().default(false) },
  { name: 'Ready', index: 0 },
  (_, { name, index, replace }, a) => {
    const origin = rigOrigin(a)
    const f = a.frames[index]
    check(f, 'Unknown frame')
    const poses = (a.poseLibrary ??= [])
    const found = poses.findIndex((pose) => pose.name === name)
    check(found < 0 ? poses.length < 64 : replace, found < 0 ? 'A rig can have at most 64 saved poses' : 'Pose exists; set replace to overwrite it')
    const saved = {
      name, canvas: [a.width, a.height], origin: [...origin], mirrorX: !!a.skeleton.mirrorX,
      bonePose: structuredClone(f.bonePose ?? {}), ikTargets: structuredClone(f.ikTargets ?? {}),
    }
    poseLibrarySchema.parse([...poses.filter((pose) => pose.name !== name), saved])
    if (found < 0) poses.push(saved)
    else poses[found] = saved
    return { pose: saved }
  },
)

register(
  'skeleton.list_poses',
  'List saved rig poses with their channels and targets, without editing the project.',
  asset,
  { assetId: 'character' },
  ({ p }, { assetId }) => ({ poses: findAsset(p, assetId).poseLibrary ?? [] }),
  'read',
)

edit(
  'skeleton.delete_pose',
  'Delete a named pose from this asset without removing any application of it to frames.',
  { name: label },
  { name: 'Ready' },
  (_, { name }, a) => {
    check(findPose(a, name), 'Unknown saved pose')
    a.poseLibrary = a.poseLibrary.filter((pose) => pose.name !== name)
  },
)

edit(
  'skeleton.apply_pose',
  'Apply a saved pose to a frame or range without changing artwork, timing or events. Supports explicit bone/IK chain mapping, automatic mirroring and optional canvas scaling.',
  { name: label, sourceAssetId: id.optional(), index: frameIndex, through: frameIndex.optional(),
    mode: z.enum(['replace', 'merge']).default('replace'), mirror: z.enum(['auto', 'yes', 'no']).default('auto'),
    scaleToCanvas: z.boolean().default(false), boneMap: z.record(id, id).optional(), chainMap: z.record(id, id).optional() },
  { name: 'Ready', index: 0 },
  ({ p }, o, a) => {
    const origin = rigOrigin(a)
    const source = o.sourceAssetId ? findAsset(p, o.sourceAssetId) : a
    const pose = findPose(source, o.name)
    check(pose, 'Unknown saved pose')
    const end = o.through ?? o.index
    check(end >= o.index && a.frames[end], 'Invalid pose frame range')
    const negate = o.mirror === 'yes' || (o.mirror === 'auto' && pose.mirrorX !== !!a.skeleton.mirrorX) ? -1 : 1
    const sx = o.scaleToCanvas ? a.width / pose.canvas[0] : 1
    const sy = o.scaleToCanvas ? a.height / pose.canvas[1] : 1
    const channels = new Map(), targets = new Map()
    const bone = (name) => {
      const next = Object.hasOwn(o.boneMap ?? {}, name) ? o.boneMap[name] : name
      check(a.skeleton.bones.some((bone) => bone.id === next), 'Missing target bone: ' + next)
      return next
    }
    for (const [name, channel] of Object.entries(pose.bonePose)) {
      const next = bone(name)
      check(!channels.has(next), 'Two pose channels map to the same bone')
      channels.set(next, {
        ...(channel.x === undefined ? {} : { x: channel.x * sx * negate }),
        ...(channel.y === undefined ? {} : { y: channel.y * sy }),
        ...(channel.degrees === undefined ? {} : { degrees: channel.degrees * negate }),
      })
    }
    for (const [name, target] of Object.entries(pose.ikTargets)) {
      const next = Object.hasOwn(o.chainMap ?? {}, name) ? o.chainMap[name] : name
      check(a.skeleton.chains.some((chain) => chain.id === next) && !targets.has(next), 'Missing or duplicate target IK chain: ' + next)
      targets.set(next, Array.isArray(target)
        ? [origin[0] + (target[0] - pose.origin[0]) * sx * negate, origin[1] + (target[1] - pose.origin[1]) * sy]
        : { ...target, boneId: bone(target.boneId), offset: [target.offset[0] * sx * negate, target.offset[1] * sy] })
    }
    const applied = []
    for (let i = o.index; i <= end; i++) {
      const frame = a.frames[i]
      const bonePose = o.mode === 'merge' ? { ...frame.bonePose } : {}
      for (const [id, channel] of channels) {
        const prior = Object.hasOwn(bonePose, id) ? bonePose[id] : {}
        Object.defineProperty(bonePose, id, { value: { ...prior, ...channel }, enumerable: true, configurable: true, writable: true })
      }
      frame.bonePose = bonePose
      frame.ikTargets = { ...(o.mode === 'merge' ? frame.ikTargets : {}), ...Object.fromEntries(targets) }
      applied.push({ frame: i, contacts: skeletonContacts(a.skeleton, frame) })
    }
    return { applied }
  },
)

register(
  'skeleton.inspect_pose',
  'Read solved joint positions, active rotation limits and IK contacts, including the remaining pixel error.',
  { ...asset, index: frameIndex },
  { assetId: 'character', index: 0 },
  ({ p }, { assetId, index }) => {
    const a = findAsset(p, assetId)
    check(a.skeleton && a.frames[index], 'Choose a skeleton frame')
    const frame = a.frames[index]
    const joints = solveSkeleton(a.skeleton, frame)
    return {
      joints: a.skeleton.bones.map((bone) => {
        const joint = joints.get(bone.id), parent = joints.get(bone.parentId)
        return { boneId: bone.id, x: joint.x, y: joint.y, angle: joint.angle / radians,
          localRotation: (joint.angle - (parent?.angle ?? 0)) / radians, limits: bone.rotationLimits ?? null }
      }),
      contacts: skeletonContacts(a.skeleton, frame, joints),
    }
  },
  'read',
)

edit(
  'skeleton.lock_contact',
  'Plant one IK contact over a frame range. Specify canvas pixels per second for world movement; the tool compensates by frame time. Unreachable locks roll back.',
  { chainId: id, start: frameIndex, end: frameIndex,
    target: z.tuple([z.number(), z.number()]).optional(),
    velocity: z.tuple([z.number().min(-4096).max(4096), z.number().min(-4096).max(4096)]).default([0, 0]),
    tolerance: z.number().min(.000001).max(2).default(.01) },
  { chainId: 'near-foot', start: 0, end: 3, velocity: [10, 0] },
  (_, { chainId, start, end, target, velocity, tolerance }, a) => {
    const chain = a.skeleton?.chains.find((c) => c.id === chainId)
    check(chain && end >= start && a.frames[end], 'Choose an existing IK chain and frame range')
    const joint = solveSkeleton(a.skeleton, a.frames[start]).get(chain.endId)
    const origin = target ?? [joint.x, joint.y]
    let elapsed = 0, worstError = 0
    for (let i = start; i <= end; i++) {
      const frame = a.frames[i]
      ;(frame.ikTargets ??= {})[chainId] = origin.map((coordinate, axis) => coordinate - velocity[axis] * elapsed / 1000)
      const contact = skeletonContacts(a.skeleton, frame).find((contact) => contact.chainId === chainId)
      check(contact.error <= tolerance, 'Cannot plant contact on frame ' + (i + 1) + '; reduce motion or revise the rig')
      worstError = Math.max(worstError, contact.error)
      elapsed += frame.duration
    }
    return { contact: { chainId, start, end, velocity, maxError: worstError } }
  },
)

register(
  'skeleton.retarget_dimensions',
  'Create a separate raster humanoid variant with numeric width and height ratios. Keep the root, editable pixels, event timing and IK contacts. The operation rolls back if a contact is unreachable.',
  { ...asset, name: label.optional(), scaleX: z.number().min(.7).max(1.3), scaleY: z.number().min(.7).max(1.3) },
  { assetId: 'character', name: 'Compact variant', scaleX: .94, scaleY: .86 },
  (context, o) => {
    const source = findAsset(context.p, o.assetId)
    const bones = new Set(source.skeleton?.bones.map(({ id }) => id))
    const chains = new Set(source.skeleton?.chains.map(({ id }) => id))
    check(['head', 'hips', 'near-hand', 'far-hand', 'near-foot', 'far-foot'].every((id) => bones.has(id)) &&
      ['near-hand', 'far-hand', 'near-foot', 'far-foot'].every((id) => chains.has(id)),
    'Numeric body proportions require a compatible humanoid rig')
    const { assetId } = tools.get('asset.duplicate').run(context, { assetId: source.id, name: o.name || source.name.slice(0, 74) + ' proportions' })
    const target = findAsset(context.p, assetId)
    retargetBody(target, context.store, [o.scaleX, o.scaleY])
    // The custom rig no longer has a single generator recipe or membership in the source direction set.
    delete target.generator
    delete target.directionSet
    target.rigProportions = { scaleX: o.scaleX, scaleY: o.scaleY }
    return result(target)
  },
)
