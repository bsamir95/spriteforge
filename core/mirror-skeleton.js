import { get, map } from './raster.js'

// Reflect the editable rig and its source artwork around the same pixel axis.
export function mirrorSkeletonAsset(asset, store) {
  const axis = asset.width - 1
  const reflect = ([x, y]) => [axis - x, y]
  const celIds = new Map()
  function mirrorCel(id) {
    if (!celIds.has(id)) {
      const cel = store.pixels(asset, id)
      celIds.set(id, store.put(map(cel, (_, x, y) => get(cel, axis - x, y))))
    }
    return celIds.get(id)
  }
  for (const layer of asset.layers) {
    layer.pixels = mirrorCel(layer.pixels)
    if (layer.mask) layer.mask = mirrorCel(layer.mask)
    layer.x = -layer.x
  }
  const skeleton = asset.skeleton
  skeleton.mirrorX = true
  for (const bone of skeleton.bones)
    bone.offset = bone.parentId ? [-bone.offset[0], bone.offset[1]] : reflect(bone.offset)
  for (const binding of skeleton.bindings) {
    binding.pivot = reflect(binding.pivot)
    if (binding.mesh) {
      const w = binding.mesh.weights
      binding.mesh.weights = [w[2], w[1], w[0], w[5], w[4], w[3], w[8], w[7], w[6]]
    }
  }
  for (const chain of skeleton.chains) chain.bend = -chain.bend
  for (const frame of asset.frames) {
    for (const over of Object.values(frame.overrides)) {
      if (over.pixels) over.pixels = mirrorCel(over.pixels)
      if (over.x !== undefined) over.x = -over.x
    }
    for (const pose of Object.values(frame.bonePose ?? {})) {
      if (pose.x !== undefined) pose.x = -pose.x
      if (pose.degrees !== undefined) pose.degrees = -pose.degrees
    }
    for (const [id, target] of Object.entries(frame.ikTargets ?? {})) {
      frame.ikTargets[id] = Array.isArray(target) ? reflect(target) : {
        ...target, offset: [-target.offset[0], target.offset[1]],
      }
    }
  }
}
