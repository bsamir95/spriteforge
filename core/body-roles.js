// Resolve only declared humanoid anatomy; no geometric guessing or automatic
// role labels. An IK chain's identifier need not match its endpoint bone.
export const bodyChainRoles = ['nearFoot', 'farFoot', 'nearHand', 'farHand']
const defaultEnds = { nearFoot: 'near-foot', farFoot: 'far-foot', nearHand: 'near-hand', farHand: 'far-hand' }

export function resolveBodyRoles(skeleton, declaration) {
  if (!skeleton) return null
  const bones = new Map(skeleton.bones.map(bone => [bone.id, bone]))
  const chains = new Map(skeleton.chains.map(chain => [chain.id, chain]))
  const head = declaration?.head ?? 'head', hips = declaration?.hips ?? 'hips'
  const within = (child, ancestor) => {
    const visited = new Set()
    for (let id = child; id && !visited.has(id); id = bones.get(id)?.parentId) {
      if (id === ancestor) return true
      visited.add(id)
    }
    return false
  }
  if (!bones.get(head)?.parentId || !bones.get(hips)?.parentId || head === hips || !within(head, hips)) return null
  const result = { head, hips }
  const occupied = new Set([head, hips])
  for (const role of bodyChainRoles) {
    const candidates = declaration ? [chains.get(declaration[role])] :
      skeleton.chains.filter(chain => chain.endId === defaultEnds[role])
    if (candidates.length !== 1 || !candidates[0]) return null
    const chain = candidates[0]
    if (bones.get(chain.lowerId)?.parentId !== chain.upperId ||
      bones.get(chain.endId)?.parentId !== chain.lowerId || !within(chain.upperId, hips) ||
      within(chain.upperId, head) || within(head, chain.upperId) ||
      [chain.upperId, chain.lowerId, chain.endId].some(id => occupied.has(id))) return null
    for (const id of [chain.upperId, chain.lowerId, chain.endId]) occupied.add(id)
    result[role] = chain
  }
  // Nested limb chains are not independent humanoid limbs.
  for (const role of bodyChainRoles) for (const other of bodyChainRoles)
    if (role !== other && within(result[role].upperId, result[other].upperId)) return null
  return result
}

// UI may offer explicit mapping without pretending a custom rig is recognised.
export const canDeclareBodyRoles = skeleton => !!skeleton &&
  skeleton.bones.length >= 15 && skeleton.chains.length >= 4
