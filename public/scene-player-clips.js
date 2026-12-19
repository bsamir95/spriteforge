// Shared by the Scene Editor picker and server-side export validation.
// Match one native view with unambiguous authored idle and walk tags.
export function scenePlayerClips(asset) {
  if (!asset || asset.atlasId || asset.tileset || asset.sceneStage ||
      !Number.isInteger(asset.width) || !Number.isInteger(asset.height) ||
      asset.width < 1 || asset.height < 1 || asset.width > 256 || asset.height > 256 ||
      !Array.isArray(asset.frames)) return null
  const result = {}
  for (const state of ['idle', 'walk']) {
    const matches = asset.frames.flatMap((frame, index) =>
      typeof frame.tag === 'string' && frame.tag.toLowerCase() === state ? [index] : [])
    if (matches.length < (state === 'walk' ? 2 : 1) || matches.length > 32) return null
    const actual = asset.frames[matches[0]].tag
    if (!matches.every(index => asset.frames[index].tag === actual)) return null
    const order = (Array.isArray(asset.clips) ? asset.clips.find(clip => clip.tag === actual)?.order : undefined) ?? matches
    if (!Array.isArray(order) || order.length !== matches.length || new Set(order).size !== matches.length ||
        !order.every(index => matches.includes(index))) return null
    if (!order.every(index => Number.isInteger(asset.frames[index].duration) &&
        asset.frames[index].duration >= 10 && asset.frames[index].duration <= 60000)) return null
    result[state] = order
  }
  return result
}
