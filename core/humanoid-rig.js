import { radians, solveSkeleton } from './skeleton.js'

export const profileLimbs = [
  { side: 'Far', hip: 17, shoulder: 19 },
  { side: 'Near', hip: 16, shoulder: 13 },
]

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

export function humanoidFrame(skeleton, scale, tag, duration, targets, body, wrist, torso = 0, sway = 0) {
  const px = ([x, y]) => [x * scale, y * scale]
  const ikTargets = Object.fromEntries(Object.entries(targets).map(([id, point]) => [
    id, Array.isArray(point) ? px(point) : { ...point, offset: px(point.offset) },
  ]))
  const bonePose = { hips: { y: body * scale }, torso: { degrees: torso } }
  if (sway) bonePose.hips.x = sway * scale
  const pose = { tag, duration, overrides: {}, bonePose, ikTargets }
  const joints = solveSkeleton(skeleton, pose)
  for (const id of ['near-foot', 'far-foot', 'near-hand', 'far-hand']) {
    if (ikTargets[id]?.align) continue
    bonePose[id] = { degrees: (id === 'near-hand' ? wrist : 0) - joints.get(id).angle / radians }
  }
  return pose
}
