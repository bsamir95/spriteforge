// Materials declared by a producer, not inferred from colour or display names.
export const nativeMaterials=Object.freeze(['wood','stone','metal','glass','water','fabric','foliage','leather',
  'ceramic','roof-tile','paper','liquid','cork','crystal','moss','mixed','unassigned'])
export const isNativeMaterial=value=>nativeMaterials.includes(value)

export function nativeLayerMaterial(asset,layer) {
  const tag=layer.nativeMaterial
  if(asset.generator?.projection!=='item-kit' || asset.generator?.revision!==2) return null
  if(!tag || tag.sourcePixels!==layer.pixels || !isNativeMaterial(tag.kind)) return null
  return tag.kind
}
