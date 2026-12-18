import { z } from 'zod'
import { check } from './raster.js'

export const layerMeshSchema = z.strictObject({
  boneId: z.string().regex(/^[a-zA-Z0-9_-]{1,64}$/),
  weights: z.array(z.number().min(0).max(1)).length(9),
})

export function validateLayerMesh(asset, binding, mesh) {
  check(binding, 'Bind this layer directly to its primary bone first')
  check(mesh.boneId !== binding.boneId && asset.skeleton.bones.some(({ id }) => id === mesh.boneId),
    'Mesh requires a different, existing secondary bone')
}
