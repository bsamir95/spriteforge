// Shared, pure metadata eligibility for explicit animated decorative props.
// No renderer, browser clock, mutation or inferred clip/direction.
export const scenePropAnimationMaxFrames = 32
export const scenePropAnimationMaxPixels = 16 * 1024 * 1024

export function scenePropAnimationClips(asset) {
  if (!asset || asset.atlasId || asset.tileset || asset.sceneStage || asset.grid ||
      asset.styleFamily || asset.directionSet ||
      !Number.isInteger(asset.width) || !Number.isInteger(asset.height) ||
      asset.width < 1 || asset.height < 1 || asset.width > 256 || asset.height > 256 ||
      !Array.isArray(asset.frames) || asset.frames.length < 2 || !Array.isArray(asset.clips)) return []
  const out = []
  for (const clip of asset.clips) {
    if (!clip || typeof clip.tag !== 'string' || !clip.tag.length || clip.loop !== true ||
        (clip.direction !== undefined && clip.direction !== 'none') ||
        asset.clips.filter(item => item?.tag === clip.tag).length !== 1) continue
    const tagged = asset.frames.flatMap((frame, index) => frame?.tag === clip.tag ? [index] : [])
    const order = clip.order === undefined ? tagged : clip.order
    if (tagged.length < 2 || tagged.length > scenePropAnimationMaxFrames ||
        !Array.isArray(order) || order.length < tagged.length || order.length > scenePropAnimationMaxFrames ||
        !order.every(index => Number.isInteger(index) && tagged.includes(index)) ||
        !tagged.every(index => order.includes(index))) continue
    // This first décor lane is visual only. Do not silently discard authored
    // gameplay/events/audio from a clip that expects a runtime consumer.
    if (order.some(index=>asset.frames[index].event || asset.frames[index].sfx!==undefined || asset.frames[index].gameplay!==undefined)) continue
    const durations = order.map(index => asset.frames[index].duration)
    if (!durations.every(ms => Number.isInteger(ms) && ms >= 10 && ms <= 60000)) continue
    out.push({tag:clip.tag,order:[...order],totalMs:durations.reduce((a,b)=>a+b,0)})
  }
  return out
}

export function scenePropAnimationPlan(asset, animation) {
  if (!animation || typeof animation !== 'object' || Array.isArray(animation) ||
      !Object.keys(animation).every(key=>key==='tag'||key==='phaseMs')) return null
  const clip = scenePropAnimationClips(asset).find(item=>item.tag===animation.tag)
  const phaseMs = animation.phaseMs === undefined ? 0 : animation.phaseMs
  if (!clip || !Number.isInteger(phaseMs) || phaseMs < 0 || phaseMs >= clip.totalMs) return null
  let elapsed = phaseMs, initialIndex=0
  while (elapsed >= asset.frames[clip.order[initialIndex]].duration) {
    elapsed -= asset.frames[clip.order[initialIndex]].duration
    initialIndex++
  }
  return {...clip,phaseMs,initialIndex}
}
