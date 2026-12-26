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
    if (!Array.isArray(order) || order.length < matches.length || order.length > 32 ||
        !order.every(index => matches.includes(index)) || !matches.every(index => order.includes(index))) return null
    if (!order.every(index => Number.isInteger(asset.frames[index].duration) &&
        asset.frames[index].duration >= 10 && asset.frames[index].duration <= 60000)) return null
    result[state] = order
  }
  return result
}

const cardinalViews = ['down', 'left', 'right', 'up']
export const eightScenePlayerDirections = [...cardinalViews, 'down-left', 'down-right', 'up-left', 'up-right']

// Eight-view playback is explicit and accepts only a fully registered,
// native-aligned actor. Legacy cardinal/single selection is unchanged.
function alignedAnchor(member, selected) {
  const nativePoint = asset => {
    const a = asset?.anchor
    if (!Array.isArray(a) || a.length !== 2 || !a.every(v => Number.isFinite(v) && v >= 0 && v <= 1)) return null
    const pixels = a.map((v,i) => v * [asset.width,asset.height][i])
    return pixels.every(v => Math.abs(v - Math.round(v)) <= 1e-8) ? pixels.map(Math.round) : null
  }
  const a = nativePoint(member), b = nativePoint(selected)
  return Boolean(a && b && a.every((v,i) => v === b[i]))
}

function oneShotOrder(member, tag) {
  const clip = member.clips?.find(clip => clip.tag === tag && clip.loop === false)
  if (!clip) return null
  const tagged = member.frames.flatMap((f,index) => f.tag === tag ? [index] : [])
  const frames = clip.order ?? tagged
  return tagged.length > 0 && tagged.length <= 32 && frames.length === tagged.length &&
    new Set(frames).size === frames.length && frames.every(index =>
      tagged.includes(index) && Number.isInteger(member.frames[index].duration) &&
      member.frames[index].duration >= 10 && member.frames[index].duration <= 60000) ? frames : null
}

// Run is explicitly enabled only on a complete linked set of authored loop clips.
// Use identical validation to locomotion, plus explicit loop/direction metadata.
function runOrder(member, direction) {
  const tagged = member.frames.flatMap((f,index) =>
    typeof f.tag === 'string' && f.tag.toLowerCase() === 'run' ? [index] : [])
  if (tagged.length < 2 || tagged.length > 32) return null
  const tag = member.frames[tagged[0]].tag
  if (!tagged.every(index => member.frames[index].tag === tag)) return null
  const matching = member.clips?.filter(clip => clip.tag === tag) ?? []
  if (matching.length !== 1 || matching[0].loop !== true || matching[0].direction !== direction) return null
  const frames = matching[0].order ?? tagged
  return Array.isArray(frames) && frames.length >= tagged.length && frames.length <= 32 &&
    frames.every(index => tagged.includes(index) && Number.isInteger(member.frames[index].duration) &&
      member.frames[index].duration >= 10 && member.frames[index].duration <= 60000) &&
    tagged.every(index => frames.includes(index)) ? frames : null
}

// One selected member can drive the whole linked actor. An incomplete set
// remains usable as a single view instead of breaking existing saved scenes.
export function scenePlayerViews(selected, getAsset, directionMode, runEnabled = false) {
  const eight = directionMode === 'eight', directions = eight ? eightScenePlayerDirections : cardinalViews
  if (runEnabled && !eight && directionMode !== undefined) return null
  const set = selected?.directionSet
  if (!set || !directions.some(direction => set.members?.[direction] === selected.id)) return null
  if ((eight || runEnabled) && (typeof set.id !== 'string' || !set.id || Object.keys(set.members).length !== directions.length)) return null
  const views = {}
  for (const direction of directions) {
    const memberId = set.members[direction]
    const member = typeof memberId === 'string' ? getAsset(memberId) : null
    const order = scenePlayerClips(member)
    if (!order || member.directionSet?.id !== set.id ||
        !directions.every(name => member.directionSet.members?.[name] === set.members[name]) ||
        member.width !== selected.width || member.height !== selected.height) return null
    if ((eight || runEnabled) && (member.id !== memberId || Object.keys(member.directionSet.members).length !== directions.length ||
        !alignedAnchor(member, selected))) return null
    const dig = oneShotOrder(member, 'dig')
    if (dig) order.dig = dig
    if (eight) {
      const mine = oneShotOrder(member, 'mine')
      if (mine) order.mine = mine
    }
    if (runEnabled) {
      const run = runOrder(member, direction)
      if (!run) return null
      order.run = run
    }
    views[direction] = {asset:member, orders:order}
  }
  if (new Set(Object.values(views).map(({asset})=>asset.id)).size !== directions.length) return null
  // Keep the control predictable: digging is either available in every
  // direction or absent, never a direction-specific surprise.
  for (const action of eight ? ['dig', 'mine'] : ['dig'])
    if (Object.values(views).some(({orders}) => !orders[action]))
      for (const {orders} of Object.values(views)) delete orders[action]
  return views
}
