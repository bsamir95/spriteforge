import { radians, solveSkeleton } from './skeleton.js'
import { check } from './raster.js'
import { resolveBodyRoles } from './body-roles.js'

export const profileLimbs = [
  { side: 'Far', hip: 17, shoulder: 19 },
  { side: 'Near', hip: 16, shoulder: 13 },
]

export const modularProfileLimbs = profileLimbs.map((limb) => ({ ...limb, armUpper: 4, armLower: 4 }))

// The reference humanoid and its costume art use the same 32 px rest canvas.
export function createProfileHumanoid(scale, limbs = profileLimbs) {
  const bones = [], chains = []
  const addBone = (id, parentId, x, y) =>
    bones.push({ id, ...(parentId ? { parentId } : {}), offset: [x * scale, y * scale] })
  addBone('root', null, 16, 29)
  addBone('hips', 'root', 0, -8)
  addBone('torso', 'hips', 0, -3)
  addBone('head', 'torso', 0, -5)
  for (const { side, hip, shoulder, kneeBend = -1, elbowBend = 1, armUpper = 5, armLower = 5 } of limbs) {
    const id = side.toLowerCase()
    addBone(id + '-thigh', 'hips', hip - 16, -1)
    addBone(id + '-shin', id + '-thigh', 0, 4)
    addBone(id + '-foot', id + '-shin', 0, 4)
    addBone(id + '-upper-arm', 'torso', shoulder - 16, 0)
    addBone(id + '-forearm', id + '-upper-arm', 0, armUpper)
    addBone(id + '-hand', id + '-forearm', 0, armLower)
    chains.push(
      { id: id + '-foot', upperId: id + '-thigh', lowerId: id + '-shin', endId: id + '-foot', bend: kneeBend },
      { id: id + '-hand', upperId: id + '-upper-arm', lowerId: id + '-forearm', endId: id + '-hand', bend: elbowBend },
    )
  }
  return { bones, chains, addBone }
}

function inside(point, center, reach) {
  return Math.hypot(point[0] - center[0], point[1] - center[1]) <= reach + 1e-8
}

function project(point, center, reach) {
  if (inside(point, center, reach)) return point
  const dx = point[0] - center[0], dy = point[1] - center[1]
  const length = Math.hypot(dx, dy)
  return [center[0] + dx * reach / length, center[1] + dy * reach / length]
}

function sharedGrip(point, a, b, radiusA, radiusB) {
  const first = project(point, a, radiusA)
  if (inside(first, b, radiusB)) return first
  const second = project(point, b, radiusB)
  if (inside(second, a, radiusA)) return second
  const dx = b[0] - a[0], dy = b[1] - a[1], distance = Math.hypot(dx, dy)
  check(distance > 0 && distance <= radiusA + radiusB, 'The two tool grips exceed the character arm reach')
  const middle = (radiusA * radiusA - radiusB * radiusB + distance * distance) / (2 * distance)
  const height = Math.sqrt(Math.max(0, radiusA * radiusA - middle * middle))
  const x = a[0] + middle * dx / distance, y = a[1] + middle * dy / distance
  const candidates = [[x - height * dy / distance, y + height * dx / distance], [x + height * dy / distance, y - height * dx / distance]]
  return candidates.sort((u, v) => Math.hypot(u[0] - point[0], u[1] - point[1]) - Math.hypot(v[0] - point[0], v[1] - point[1]))[0]
}

export function fitHumanoidArms(skeleton, pose, wrist, scale, roles = resolveBodyRoles(skeleton)) {
  const { ikTargets, bonePose } = pose
  const rest = solveSkeleton(skeleton, { bonePose, ikTargets: {} })
  const arms = [roles.nearHand, roles.farHand].map((chain) => {
    const shoulder = rest.get(chain.upperId)
    const reach = [chain.lowerId, chain.endId].reduce((length, part) => length + Math.hypot(...skeleton.bones.find(({ id }) => id === part).offset), 0)
    return { center: [shoulder.x, shoulder.y], reach: reach - scale * 0.35 }
  })
  const [near, far] = arms
  const target = ikTargets[roles.nearHand.id], support = ikTargets[roles.farHand.id]
  if (Array.isArray(target) && support?.boneId === roles.nearHand.endId) {
    const [x, y] = support.offset, angle = wrist * radians
    const delta = [x * Math.cos(angle) - y * Math.sin(angle), x * Math.sin(angle) + y * Math.cos(angle)]
    const otherCenter = far.center.map((value, index) => value - delta[index])
    ikTargets[roles.nearHand.id] = sharedGrip(target, near.center, otherCenter, near.reach, far.reach)
    return
  }
  if (Array.isArray(target)) ikTargets[roles.nearHand.id] = project(target, near.center, near.reach)
  if (Array.isArray(support)) ikTargets[roles.farHand.id] = project(support, far.center, far.reach)
}

export function humanoidFrame(skeleton, scale, tag, duration, targets, body, wrist, torso = 0, sway = 0, shortArms = false) {
  const px = ([x, y]) => [x * scale, y * scale]
  const ikTargets = Object.fromEntries(Object.entries(targets).map(([id, point]) => [
    id, Array.isArray(point) ? px(point) : { ...point, offset: px(point.offset) },
  ]))
  const bonePose = { hips: { y: body * scale }, torso: { degrees: torso } }
  if (sway) bonePose.hips.x = sway * scale
  const pose = { tag, duration, overrides: {}, bonePose, ikTargets }
  if (shortArms) fitHumanoidArms(skeleton, pose, wrist, scale)
  const joints = solveSkeleton(skeleton, pose)
  for (const id of ['near-foot', 'far-foot', 'near-hand', 'far-hand']) {
    if (ikTargets[id]?.align) continue
    bonePose[id] = { degrees: (id === 'near-hand' ? wrist : 0) - joints.get(id).angle / radians }
  }
  return pose
}
