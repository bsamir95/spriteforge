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

// One selected member can drive the whole linked actor. An incomplete set
// remains usable as a single view instead of breaking existing saved scenes.
export function scenePlayerViews(selected, getAsset) {
  const set = selected?.directionSet
  if (!set || !cardinalViews.some(direction => set.members?.[direction] === selected.id)) return null
  const views = {}
  for (const direction of cardinalViews) {
    const memberId = set.members[direction]
    const member = typeof memberId === 'string' ? getAsset(memberId) : null
    const order = scenePlayerClips(member)
    if (!order || member.directionSet?.id !== set.id ||
        !cardinalViews.every(name => member.directionSet.members?.[name] === set.members[name]) ||
        member.width !== selected.width || member.height !== selected.height) return null
    const dig = member.clips?.find(clip => clip.tag === 'dig' && clip.loop === false)
    if (dig) {
      const tagged = member.frames.flatMap((f,index)=>f.tag === dig.tag ? [index] : [])
      const frames = dig.order ?? tagged
      if (tagged.length > 0 && tagged.length <= 32 && frames.length === tagged.length &&
          new Set(frames).size === frames.length && frames.every(index =>
            tagged.includes(index) && Number.isInteger(member.frames[index].duration) &&
            member.frames[index].duration >= 10 && member.frames[index].duration <= 60000)) order.dig = frames
    }
    views[direction] = {asset:member, orders:order}
  }
  if (new Set(Object.values(views).map(({asset})=>asset.id)).size !== cardinalViews.length) return null
  // Keep the control predictable: digging is either available in every
  // direction or absent, never a direction-specific surprise.
  if (Object.values(views).some(({orders})=>!orders.dig))
    for (const {orders} of Object.values(views)) delete orders.dig
  return views
}
