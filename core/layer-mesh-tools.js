import { asset as assetFields, edit, frameIndex, id, register } from './registry.js'
import { layerMeshSchema, validateLayerMesh } from './layer-mesh-schema.js'
import { findAsset } from './store.js'
import { check, png, resize } from './raster.js'

edit(
  'skeleton.layer_mesh',
  'Set a layer-only two-bone mesh using nine secondary-bone weights (row-major 3 by 3, 0 = primary, 1 = secondary), or omit mesh to return to rigid binding.',
  { layerId: id, mesh: layerMeshSchema.optional() },
  { layerId: 'sleeve', mesh: { boneId: 'forearm', weights: [0, 0, 0, .5, .5, .5, 1, 1, 1] } },
  (_, { mesh }, asset, layer) => {
    const binding = asset.skeleton?.bindings.find(({ layerId }) => layerId === layer.id)
    check(binding, 'Bind this layer directly to its primary bone first')
    if (mesh) {
      validateLayerMesh(asset, binding, mesh)
      binding.mesh = mesh
    } else delete binding.mesh
  },
)

register(
  'skeleton.preview_layer_mesh',
  'Preview a temporary mesh on this frame without changing the project. Omit mesh for a rigid comparison.',
  { ...assetFields, layerId: id, index: frameIndex, mesh: layerMeshSchema.optional() },
  { assetId: 'cottage', layerId: 'sleeve', index: 0 },
  ({ p, store }, { assetId, layerId, index, mesh }) => {
    const original = findAsset(p, assetId)
    const draft = { ...original, skeleton: structuredClone(original.skeleton) }
    const binding = draft.skeleton?.bindings.find((part) => part.layerId === layerId)
    check(binding, 'Bind this layer directly to its primary bone first')
    if (mesh) {
      validateLayerMesh(draft, binding, mesh)
      binding.mesh = mesh
    } else delete binding.mesh
    check(original.width * original.height * original.layers.length <= 24000000,
      'Try a smaller canvas or fewer layers for mesh preview')
    const full = store.render(draft, index)
    const factor = Math.min(1, 256 / Math.max(full.w, full.h))
    const preview = factor < 1 ? resize(full, Math.max(1, Math.round(full.w * factor)), Math.max(1, Math.round(full.h * factor))) : full
    return { data: png(preview).toString('base64'), mimeType: 'image/png', fileName: 'layer-mesh-preview.png' }
  }, 'read',
)
