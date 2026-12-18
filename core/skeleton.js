export const radians = Math.PI / 180

function rotate([x, y], angle) {
  const cos = Math.cos(angle), sin = Math.sin(angle)
  return [x * cos - y * sin, x * sin + y * cos]
}

export function orderedIkChains(skeleton, targets = {}) {
  const active = skeleton.chains.filter((chain) => Object.hasOwn(targets, chain.id))
  const parents = new Map(skeleton.bones.map((bone) => [bone.id, bone.parentId]))
  function within(id, root) {
    for (let boneId = id; boneId; boneId = parents.get(boneId)) {
      if (boneId === root) return true
    }
    return false
  }
  const visiting = new Set(), finished = new Set(), order = []
  function visit(chain) {
    if (finished.has(chain.id)) return
    if (visiting.has(chain.id)) throw new Error('IK targets form a dependency cycle')
    visiting.add(chain.id)
    const target = targets[chain.id]
    if (!Array.isArray(target) && !parents.has(target.boneId)) throw new Error('IK target refers to a missing bone')
    for (const dependency of active) {
      if (
        within(target.boneId, dependency.upperId) ||
        within(parents.get(chain.upperId), dependency.upperId)
      ) visit(dependency)
    }
    visiting.delete(chain.id)
    finished.add(chain.id)
    order.push(chain)
  }
  for (const chain of active) visit(chain)
  return order
}

// Authored FK degrees are clamped as written. IK angles are periodic, so pick the
// equivalent angle nearest the centre of the allowed local interval first.
function limitRotation(bone, angle, periodic = false) {
  if (!bone.rotationLimits) return angle
  const lower = bone.rotationLimits.min * radians, upper = bone.rotationLimits.max * radians
  if (periodic) {
    const middle = (lower + upper) / 2, circle = 2 * Math.PI
    angle += Math.round((middle - angle) / circle) * circle
  }
  return Math.max(lower, Math.min(upper, angle))
}

export function solveSkeleton(skeleton, frame) {
  const byId = new Map(skeleton.bones.map((bone) => [bone.id, bone]))
  const poses = new Map(Object.entries(frame.bonePose ?? {}))
  const rotations = new Map()
  const joints = new Map()
  function offset(bone) {
    const pose = poses.get(bone.id)
    return [bone.offset[0] + (pose?.x ?? 0), bone.offset[1] + (pose?.y ?? 0)]
  }
  function world(id) {
    if (joints.has(id)) return joints.get(id)
    const bone = byId.get(id)
    const parent = bone.parentId ? world(bone.parentId) : { x: 0, y: 0, angle: 0 }
    const [x, y] = rotate(offset(bone), parent.angle)
    const angle = rotations.get(id) ?? limitRotation(bone, (poses.get(id)?.degrees ?? 0) * radians)
    const joint = { x: parent.x + x, y: parent.y + y, angle: parent.angle + angle }
    joints.set(id, joint)
    return joint
  }
  for (const chain of orderedIkChains(skeleton, frame.ikTargets)) {
    const target = frame.ikTargets[chain.id]
    const source = Array.isArray(target) ? null : world(target.boneId)
    const [x, y] = source ? skeletonToWorld({ joint: source, pivot: [0, 0] }, ...target.offset) : target
    const upper = byId.get(chain.upperId), lower = byId.get(chain.lowerId), end = byId.get(chain.endId)
    const start = world(upper.id)
    const [ax, ay] = offset(lower), [bx, by] = offset(end)
    const a = Math.hypot(ax, ay), b = Math.hypot(bx, by)
    if (!a || !b) continue
    const dx = x - start.x, dy = y - start.y
    const axis = Math.hypot(dx, dy) ? Math.atan2(dy, dx) : start.angle + Math.atan2(ay, ax)
    const distance = Math.min(a + b, Math.max(Math.abs(a - b), Math.hypot(dx, dy), 1e-8))
    const cosine = (a * a + distance * distance - b * b) / (2 * a * distance)
    const first = axis + chain.bend * Math.acos(Math.max(-1, Math.min(1, cosine)))
    const second = Math.atan2(distance * Math.sin(axis) - a * Math.sin(first),
      distance * Math.cos(axis) - a * Math.cos(first))
    const upperAngle = first - Math.atan2(ay, ax)
    const parentAngle = upper.parentId ? world(upper.parentId).angle : 0
    const desiredUpper = upperAngle - parentAngle
    const appliedUpper = limitRotation(upper, desiredUpper, true)
    rotations.set(upper.id, appliedUpper)
    const upperWorld = appliedUpper === desiredUpper ? upperAngle : parentAngle + appliedUpper
    let secondSegment = second
    if (Math.abs(Math.sin((appliedUpper - desiredUpper) / 2)) > 1e-10) {
      const [elbowX, elbowY] = rotate([ax, ay], upperWorld)
      const aimX = dx - elbowX, aimY = dy - elbowY
      if (Math.hypot(aimX, aimY) > 1e-10) secondSegment = Math.atan2(aimY, aimX)
    }
    const lowerAngle = secondSegment - Math.atan2(by, bx)
    const desiredLower = lowerAngle - upperWorld
    const appliedLower = limitRotation(lower, desiredLower, true)
    rotations.set(lower.id, appliedLower)
    const lowerWorld = appliedLower === desiredLower ? lowerAngle : upperWorld + appliedLower
    if (source && target.align)
      rotations.set(end.id, limitRotation(end, source.angle - lowerWorld, true))
    joints.clear()
  }
  for (const bone of skeleton.bones) world(bone.id)
  return joints
}

export function skeletonContacts(skeleton, frame, joints = solveSkeleton(skeleton, frame)) {
  return skeleton.chains.flatMap((chain) => {
    const target = frame.ikTargets?.[chain.id]
    if (!target) return []
    const joint = joints.get(chain.endId)
    const point = Array.isArray(target) ? [...target] :
      skeletonToWorld({ joint: joints.get(target.boneId), pivot: [0, 0] }, ...target.offset)
    return [{ chainId: chain.id, target: point, actual: [joint.x, joint.y], error: Math.hypot(joint.x - point[0], joint.y - point[1]) }]
  })
}

export function skeletonToLocal({ joint, pivot }, x, y) {
  const [u, v] = rotate([x - joint.x, y - joint.y], -joint.angle)
  return [u + pivot[0], v + pivot[1]]
}

export function skeletonToWorld({ joint, pivot }, x, y) {
  const [u, v] = rotate([x - pivot[0], y - pivot[1]], joint.angle)
  return [u + joint.x, v + joint.y]
}

export function skeletonPixel(x, y, mirrorX = false) {
  // Quantize half-pixel ties in opposite directions for opposed views.
  const epsilon = 1e-9
  return [Math.round(x + (mirrorX ? -epsilon : epsilon)), Math.round(y + epsilon)]
}
