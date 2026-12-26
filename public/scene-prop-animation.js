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
      !Object.keys(animation).every(key=>key==='tag'||key==='phaseMs'||key==='collisionMode')) return null
  if (animation.collisionMode!==undefined && animation.collisionMode!=='fixed-root') return null
  const clip = scenePropAnimationClips(asset).find(item=>item.tag===animation.tag)
  const phaseMs = animation.phaseMs === undefined ? 0 : animation.phaseMs
  if (!clip || !Number.isInteger(phaseMs) || phaseMs < 0 || phaseMs >= clip.totalMs) return null
  let elapsed = phaseMs, initialIndex=0
  while (elapsed >= asset.frames[clip.order[initialIndex]].duration) {
    elapsed -= asset.frames[clip.order[initialIndex]].duration
    initialIndex++
  }
  return {...clip,phaseMs,initialIndex,...(animation.collisionMode==='fixed-root'?{collisionMode:'fixed-root'}:{})}
}


// Explicit source-owned root footprint. The source collision rectangle is
// top-left native coordinates; scene footprints are center-relative.
// Reject fractional anchors/offsets and out-of-bounds source metadata.
export function scenePropRootFootprint(asset) {
  const a=asset?.anchor,c=asset?.collision,w=asset?.width,h=asset?.height
  if(!Array.isArray(a)||a.length!==2||!a.every(v=>Number.isFinite(v)&&v>=0&&v<=1)||
     !Number.isInteger(w)||!Number.isInteger(h)||!c||
     ![c.x,c.y,c.width,c.height].every(Number.isInteger)||
     c.x<0||c.y<0||c.width<1||c.height<1||c.width>64||c.height>64||
     c.x+c.width>w||c.y+c.height>h)return null
  const pixel=a.map((v,i)=>v*[w,h][i])
  if(!pixel.every(v=>Math.abs(v-Math.round(v))<=1e-8))return null
  const anchor=pixel.map(Math.round)
  const box={dx:c.x+c.width/2-anchor[0],dy:c.y+c.height/2-anchor[1],width:c.width,height:c.height}
  if(!Number.isInteger(box.dx)||!Number.isInteger(box.dy))return null
  return {anchor,box}
}

export function validScenePropAnimationCollision(asset,prop) {
  if(prop.animation?.collisionMode!=='fixed-root')return prop.collision===undefined&&prop.collisionFootprints===undefined
  const root=scenePropRootFootprint(asset),box=prop.collisionFootprints?.[0]
  return !!root&&prop.collision===undefined&&Array.isArray(prop.anchor)&&prop.anchor.length===2&&
    prop.anchor.every((v,i)=>v===root.anchor[i])&&
    Array.isArray(prop.collisionFootprints)&&prop.collisionFootprints.length===1&&box&&
    Object.keys(root.box).every(k=>box[k]===root.box[k])&&Object.keys(box).length===4
}
