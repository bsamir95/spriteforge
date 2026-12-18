import { humanoidFrame } from './humanoid-rig.js'

// Center of the grip is (16, 22). The blade is short enough for 32 px cells.
export const swordArt = [
  '...d....dddd.', '..dgddddZyZZd', 'ddbgghZyyyyZd', '..dgddddZZdd.', '...d....dd...',
]

const runFeet = [[19, 27], [17, 27], [15, 27], [13, 24], [14, 24], [16, 23], [18, 24], [20, 25]]
const runHands = [[10, 20], [11, 19], [14, 18], [18, 18], [20, 19], [19, 21], [15, 22], [12, 21]]
const runRise = [0.2, 0.7, 0.15, -1, -0.6, -0.2, -0.4, -1]
const axialRunLift = [0, 0, 0, 3, 2, 4, 3, 2]

export function appendHumanoidActions(asset, scale, direction, limbs, axial = false) {
  const back = direction === 'up'
  const near = limbs.find(({ side }) => side === 'Near')
  const far = limbs.find(({ side }) => side === 'Far')
  const frame = (tag, ms, targets, body, wrist = 0, torso = 0) =>
    humanoidFrame(asset.skeleton, scale, tag, ms, targets, body, wrist, torso, 0, true)
  const stand = axial ? { 'near-foot': [near.hip, 27], 'far-foot': [far.hip, 27] }
    : { 'near-foot': [14, 27], 'far-foot': [19, 27] }
  const hand = (limb, y) => [limb.shoulder + (axial ? limb.shoulder < 16 ? -1 : 0.5 : 1), y]
  const sword = asset.layers.find(({ name }) => name === 'Sword').id
  const prop = asset.layers.find(({ name }) => name === 'Hand prop').id
  const run = runFeet.map((foot, i) => {
    const other = (i + 4) % 8, body = runRise[i]
    const targets = axial ? {
      'near-foot': [near.hip, 27 - axialRunLift[i]], 'far-foot': [far.hip, 27 - axialRunLift[other]],
      'near-hand': hand(near, 23 + body + Math.sin(i * Math.PI / 4)),
      'far-hand': hand(far, 23 + body + Math.sin(other * Math.PI / 4)),
    } : { 'near-foot': foot, 'far-foot': runFeet[other], 'near-hand': runHands[i], 'far-hand': runHands[other] }
    const pose = frame('run', 65, targets, body, 0, axial ? 0 : 9)
    if (i % 4 === 0) pose.event = i ? 'step_far' : 'step_near'
    return pose
  })
  const jump = [
    [1.1, 27, 24, 150], [0.6, 27, 21, 95], [-1.1, 25, 19, 105, 'takeoff'],
    [-1.4, 24, 19, 175], [-0.6, 26, 21, 100], [0.9, 27, 24, 130, 'land'], [0, 27, 24, 120],
  ].map(([body, footY, handY, ms, event]) => {
    const targets = { 'near-foot': [stand['near-foot'][0], footY], 'far-foot': [stand['far-foot'][0], footY],
      'near-hand': hand(near, handY + body), 'far-hand': hand(far, handY + body) }
    const pose = frame('jump', ms, targets, body)
    if (event) pose.event = event
    return pose
  })
  const attack = [
    [14, 22, 0, 0, 145], [14, 18, -95, -8, 125], [17, 17, -65, -5, 90],
    [21, 19, -23, 12, 75, 'impact'], [20, 21, 35, 8, 95], [17, 22, 55, 3, 120], [14, 22, 0, 0, 150],
  ].map(([x, y, angle, torso, ms, event]) => {
    const side = back ? -1 : 1
    const attackHand = axial ? [near.shoulder + side * ((x - 21) * 0.5 - 1), y] : [x, y]
    const wrist = back ? 180 - angle : angle
    const pose = frame('attack', ms, { ...stand, 'near-hand': attackHand,
      'far-hand': hand(far, 22) }, 0, wrist, axial ? torso * 0.3 * side : torso)
    if (event) pose.event = event
    return pose
  })
  const hurt = [[0, 23, 0, 90, 'hurt'], [0.7, 21, -15, 120], [0.5, 24, -7, 135], [0, 24, 0, 140]]
    .map(([body, handY, torso, ms, event]) => {
      const pose = frame('hurt', ms, { ...stand, 'near-hand': hand(near, handY + body),
        'far-hand': hand(far, handY + body) }, body, 0, back ? -torso : torso)
      if (event) pose.event = event
      return pose
    })
  const ko = [[0, 0, 100], [1.2, -20, 120], [1.6, 35, 125],
    [2, 50, 170, 'down'], [2, 50, 300]]
    .map(([body, torso, ms, event]) => {
      const reach = (limb) => ({ boneId: 'torso', offset: [limb.shoulder - 16 +
        (limb.shoulder < 16 ? 1 : -1) * (axial ? 3 : -2), axial ? 2.5 : 5] })
      const pose = frame('ko', ms, { ...stand, 'near-hand': reach(near), 'far-hand': reach(far) },
        body, 0, back ? -torso : torso)
      if (event) pose.event = event
      return pose
    })
  for (const [tag, poses] of [['run', run], ['jump', jump], ['attack', attack], ['hurt', hurt], ['ko', ko]]) {
    asset.clips.push({ tag, direction, loop: tag === 'run' })
    asset.frames.push(...poses)
  }
  for (const pose of asset.frames) {
    if (pose.tag !== 'attack') pose.overrides[sword] = { opacity: 0 }
    if (!['idle', 'walk', 'run', 'jump'].includes(pose.tag)) pose.overrides[prop] = { opacity: 0 }
  }
}
