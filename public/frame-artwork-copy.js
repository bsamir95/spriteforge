// UI-only plan for the existing atomic timeline.cel workflow. Link transfers
// pixels but keeps destination keys; immediate unlink makes the drawing
// independent. Restore a temporarily linked donor to its exact prior shape.
export function frameArtworkCopyPlan(asset, layerId, source, targets) {
  const layer = asset.layers.find(l => l.id === layerId)
  if (asset.approved || !layer || layer.locked || layer.vector || asset.styleFamily)
    throw Error('Choose an unlocked editable raster layer.')
  if (!Number.isInteger(source) || !asset.frames[source] || !Array.isArray(targets) ||
      !targets.length || new Set(targets).size !== targets.length ||
      targets.some(i => !Number.isInteger(i) || !asset.frames[i] || i === source))
    throw Error('Choose a source frame outside the target selection.')
  const donor = asset.frames[source].overrides[layerId] ?? {}
  const limit = donor.celLink ? 50 : 49
  if (targets.length > limit) throw Object.assign(Error('Too many target frames for one atomic artwork copy.'), { limit })
  const step = (index, op, from) => ({ tool: 'timeline.cel',
    args: { assetId: asset.id, layerId, index, op, ...(from === undefined ? {} : { from }) } })
  const indices = [...targets].sort((a,b)=>a-b)
  const steps = indices.flatMap(index => [step(index, 'link', source), step(index, 'unlink')])
  // The UI's describe() exposes cel boolean instead of stored pixel hash.
  // Raw test/source descriptors may also expose pixels directly.
  if (!donor.celLink) steps.push(step(source, donor.cel || donor.pixels ? 'unlink' : 'reset'))
  return { steps, indices, limit }
}
