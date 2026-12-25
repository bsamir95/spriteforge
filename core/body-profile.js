import { check, get, inside, map } from './raster.js'
import { radians, skeletonPixel, skeletonToWorld, solveSkeleton } from './skeleton.js'
import { fitHumanoidArms } from './humanoid-rig.js'
import { scaleGameMetadata } from './game-metadata.js'
import { bodyChainRoles, resolveBodyRoles } from './body-roles.js'

export const bodyProfiles = {
  standard: [1, 1],
  compact: [0.94, 0.86],
  slender: [0.82, 0.98],
}

function fitBodyContacts(skeleton, frame, wrist, scale, roles) {
  const joints = solveSkeleton(skeleton, frame)
  const bones = new Map(skeleton.bones.map((bone) => [bone.id, bone]))
  let lowerHips = 0
  for (const chain of [roles.nearFoot, roles.farFoot]) {
    const target = frame.ikTargets?.[chain.id]
    if (!Array.isArray(target)) continue
    const start = joints.get(chain.upperId)
    const reach = [chain.lowerId, chain.endId].reduce((length, id) => {
      const [x, y] = bones.get(id).offset, pose = frame.bonePose?.[id]
      return length + Math.hypot(x + (pose?.x ?? 0), y + (pose?.y ?? 0))
    }, 0)
    const dx = target[0] - start.x
    if (Math.abs(dx) < reach)
      lowerHips = Math.max(lowerHips, target[1] - start.y - Math.sqrt(reach * reach - dx * dx))
  }
  if (lowerHips > 1e-8) {
    const hips = ((frame.bonePose ??= {})[roles.hips] ??= {})
    hips.y = (hips.y ?? 0) + lowerHips
  }
  if (Array.isArray(frame.ikTargets?.[roles.nearHand.id]) && frame.ikTargets[roles.farHand.id]?.boneId === roles.nearHand.endId) {
    fitHumanoidArms(skeleton, frame, wrist, scale, roles)
    return
  }
  // For a free arm, shorten the requested reach to the new physical limb.
  // Bone-relative support-hand constraints retain their exact grip offsets.
  for (const { id, endId } of [roles.nearHand, roles.farHand]) {
    const target = frame.ikTargets?.[id]
    if (!Array.isArray(target)) continue
    const joint = solveSkeleton(skeleton, frame).get(endId)
    if (Math.hypot(target[0] - joint.x, target[1] - joint.y) > 1e-8) frame.ikTargets[id] = [joint.x, joint.y]
  }
}

// Nearest-neighbor keeps normal pixel-art sampling, but can skip an entire
// painted or erased cel detail on a smaller body. Give skipped edits one
// chance at their projected pixel, without replacing an already sampled edit.
function retainSparseCelEdits(cel, resized, base, inverse, forward, mirrorX) {
  const sampledX = new Set(Array.from({ length: resized.w }, (_, x) => inverse(x, 0)[0]))
  const sampledY = new Set(Array.from({ length: resized.h }, (_, y) => inverse(0, y)[1]))
  const candidates = new Map()
  const diff = (i) => (cel.data[i + 3] || base.data[i + 3]) &&
    cel.data.readUInt32BE(i) !== base.data.readUInt32BE(i)
  for (let y = 0; y < cel.h; y++) for (let u = 0; u < cel.w; u++) {
    const x = mirrorX ? cel.w - 1 - u : u
    if (sampledX.has(x) && sampledY.has(y)) continue
    const index = 4 * (y * cel.w + x)
    if (!diff(index)) continue
    const projected = forward([x, y])
    const [tx, ty] = skeletonPixel(...projected, mirrorX)
    if (!inside(resized, tx, ty)) continue
    const [ox, oy] = inverse(tx, ty)
    if (inside(cel, ox, oy) && diff(4 * (oy * cel.w + ox))) continue
    const out = 4 * (ty * resized.w + tx)
    const distance = (tx - projected[0]) ** 2 + (ty - projected[1]) ** 2
    if (!candidates.has(out) || distance < candidates.get(out).distance - 1e-9) candidates.set(out, { index, distance })
  }
  for (const [out, { index }] of candidates) {
    if (cel.data[index + 3]) cel.data.copy(resized.data, out, index, index + 4)
    else resized.data.fill(0, out, out + 4)
  }
}

// Keep the editing cell and ground anchor fixed while retargeting the rest
// skeleton, source art, animation translations, IK targets and equipment pivots.
export function retargetBody(asset, store, shape, declaration) {
  const preset = typeof shape === 'string'
  const [sx, sy] = preset ? bodyProfiles[shape] : shape
  if ((preset && shape === 'standard') || (sx === 1 && sy === 1)) return asset
  check(asset.skeleton && !asset.rigs?.length && !asset.layers.some((layer) => layer.vector || layer.attachment),
    'Body retargeting requires raster artwork bound to the modular skeleton')
  const skeleton = asset.skeleton
  const roles = resolveBodyRoles(skeleton, declaration)
  check(roles, 'Numeric body proportions require a compatible humanoid rig; specify head, hips and four independent limb chains')
  const anchor = skeleton.bones.find(({ parentId }) => !parentId).offset
  const delta = ([x, y]) => [x * sx, y * sy]
  const point = ([x, y]) => [anchor[0] + (x - anchor[0]) * sx, anchor[1] + (y - anchor[1]) * sy]
  const head = solveSkeleton(skeleton, {}).get(roles.head)
  const newHead = point([head.x, head.y])
  const headShift = skeletonPixel(newHead[0] - head.x, newHead[1] - head.y, skeleton.mirrorX)
  const headBones = new Set([roles.head])
  for (const bone of skeleton.bones) if (headBones.has(bone.parentId)) headBones.add(bone.id)
  const headLayers = new Set(skeleton.bindings.filter(({ boneId }) => headBones.has(boneId)).map(({ layerId }) => layerId))
  const moveHead = ([x, y]) => [x + headShift[0], y + headShift[1]]
  const poses = [...asset.frames, ...(asset.poseLibrary ?? [])]
  const angles = poses.map((frame) => solveSkeleton(skeleton, frame))
  const cache = new Map()
  const originalBase = new Map(asset.layers.map((layer) => [layer.id, layer.pixels]))
  const inverse = (x, y) => skeletonPixel(anchor[0] + (x - anchor[0]) / sx,
    anchor[1] + (y - anchor[1]) / sy, skeleton.mirrorX)
  function pixels(id, isHead = false, base) {
    const preserve = base && base !== id && !isHead && (sx < 1 || sy < 1)
    const key = `${id}:${isHead}:${preserve ? base : ''}`
    if (!cache.has(key)) {
      const image = store.pixels(asset, id)
      const next = map(image, (_, x, y) => isHead ? get(image, x - headShift[0], y - headShift[1]) :
        get(image, ...inverse(x, y)))
      if (preserve) retainSparseCelEdits(image, next, store.pixels(asset, base), inverse, point, skeleton.mirrorX)
      cache.set(key, store.put(next))
    }
    return cache.get(key)
  }
  for (const layer of asset.layers) {
    const isHead = headLayers.has(layer.id)
    layer.pixels = pixels(layer.pixels, isHead)
    if (layer.mask) layer.mask = pixels(layer.mask, isHead)
    if (!isHead) {
      layer.x = Math.round(layer.x * sx)
      layer.y = Math.round(layer.y * sy)
    }
  }
  if (asset.selection) asset.selection = pixels(asset.selection)
  for (const bone of skeleton.bones) {
    if (!headBones.has(bone.parentId)) bone.offset = bone.parentId ? delta(bone.offset) : point(bone.offset)
  }
  for (const binding of skeleton.bindings) binding.pivot = headLayers.has(binding.layerId) ? moveHead(binding.pivot) : point(binding.pivot)
  for (const [index, frame] of poses.entries()) {
    for (const [layerId, over] of Object.entries(frame.overrides ?? {})) {
      const isHead = headLayers.has(layerId)
      if (over.pixels) over.pixels = pixels(over.pixels, isHead, originalBase.get(layerId))
      if (!isHead) {
        if (over.x !== undefined) over.x = Math.round(over.x * sx)
        if (over.y !== undefined) over.y = Math.round(over.y * sy)
      }
    }
    for (const [id, pose] of Object.entries(frame.bonePose ?? {})) {
      if (id !== roles.head && headBones.has(id)) continue
      if (pose.x !== undefined) pose.x *= sx
      if (pose.y !== undefined) pose.y *= sy
    }
    for (const [id, target] of Object.entries(frame.ikTargets ?? {})) {
      frame.ikTargets[id] = Array.isArray(target) ? point(target) : {
        ...target, offset: headBones.has(target.boneId) ? target.offset : delta(target.offset),
      }
    }
    fitBodyContacts(skeleton, frame, angles[index].get(roles.nearHand.endId).angle / radians, asset.height / 32, roles)
    // End effector angles are expressed locally. Recalculate them relative to
    // the retargeted parent chain to keep planted boots and prop grips level.
    for (const {id, endId} of bodyChainRoles.map(role => roles[role])) {
      if (!frame.ikTargets?.[id] || frame.ikTargets[id].align) continue
      const original = angles[index].get(endId), current = solveSkeleton(skeleton, frame).get(endId)
      const pose = ((frame.bonePose ??= {})[endId] ??= {})
      pose.degrees = (pose.degrees ?? 0) + (original.angle - current.angle) / radians
    }
    const solved = solveSkeleton(skeleton, frame)
    for (const [id, target] of Object.entries(frame.ikTargets ?? {})) {
      const chain = skeleton.chains.find((chain) => chain.id === id)
      const joint = solved.get(chain.endId)
      const expected = Array.isArray(target) ? target : skeletonToWorld({ joint: solved.get(target.boneId), pivot: [0, 0] }, ...target.offset)
      check(Math.hypot(joint.x - expected[0], joint.y - expected[1]) < 1e-5, `Body profile cannot reach ${id} in frame ${index + 1}`)
    }
  }
  scaleGameMetadata(asset, sx, sy, { origin: anchor, preserveSocketBones: headBones })
  if (preset) asset.generator.bodyShape = shape
  return asset
}
