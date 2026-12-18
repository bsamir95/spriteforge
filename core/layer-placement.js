import { check } from './raster.js'
import { solveSkeleton } from './skeleton.js'

export function orderedLayers(layers, order) {
  if (!order) return layers
  const listed = new Set(order)
  const byId = new Map(layers.map((layer) => [layer.id, layer]))
  const sequence = order.map((id) => byId.get(id)).filter(Boolean)
  let index = 0
  return layers.map((layer) => listed.has(layer.id) ? sequence[index++] : layer)
}

export function validateAttachments(layers) {
  const byId = new Map(layers.map((layer) => [layer.id, layer]))
  for (const layer of layers) {
    const seen = new Set([layer.id])
    let attachment = layer.attachment
    while (attachment) {
      const parent = byId.get(attachment.parentId)
      check(parent, 'Missing attachment parent')
      check(!seen.has(parent.id), 'Layers cannot form an attachment cycle')
      seen.add(parent.id)
      attachment = parent.attachment
    }
  }
}

export function mapAttachmentPoints(asset, layer, mapPoint) {
  if (layer.attachment) layer.attachment = { ...layer.attachment, grip: mapPoint(layer.attachment.grip) }
  for (const child of asset.layers) {
    if (child.attachment?.parentId === layer.id)
      child.attachment = { ...child.attachment, socket: mapPoint(child.attachment.socket) }
  }
}

export function framePlacements(asset, frame, onlyLayer) {
  const layers = new Map(asset.layers.map((layer) => [layer.id, layer]))
  const rigs = new Map((asset.rigs ?? []).flatMap((rig) => rig.layers.map((id) => [id, rig])))
  const bindings = new Map(asset.skeleton?.bindings.map((binding) => [binding.layerId, binding]))
  const joints = asset.skeleton ? solveSkeleton(asset.skeleton, frame) : null
  const rest = asset.skeleton?.bindings.some(({ mesh }) => mesh) ? solveSkeleton(asset.skeleton, {}) : null
  const transforms = new Map()
  function transform(layer) {
    if (transforms.has(layer.id)) return transforms.get(layer.id)
    const over = frame.overrides[layer.id] ?? {}
    let x = layer.x + (over.x ?? 0), y = layer.y + (over.y ?? 0)
    let rig = rigs.get(layer.id)
    const binding = bindings.get(layer.id)
    let bone = binding && { joint: joints.get(binding.boneId), pivot: binding.pivot, mirrorX: asset.skeleton.mirrorX }
    if (layer.attachment) {
      const { parentId, socket, grip } = layer.attachment
      const parent = transform(layers.get(parentId))
      x += parent.x + socket[0] - grip[0]
      y += parent.y + socket[1] - grip[1]
      rig ??= parent.rig
      bone ??= parent.bone
    }
    const mesh = binding?.mesh && {
      weights: binding.mesh.weights, primaryRest: rest.get(binding.boneId),
      secondaryRest: rest.get(binding.mesh.boneId), secondaryPose: joints.get(binding.mesh.boneId),
    }
    const placed = { layer, over, x, y, rig, bone, mesh, degrees: rig && !bone ? frame.rigAngles?.[rig.id] ?? 0 : 0 }
    transforms.set(layer.id, placed)
    return placed
  }
  return (onlyLayer ? [onlyLayer] : orderedLayers(asset.layers, frame.layerOrder)).map(transform)
}
