export const basketGripOffset = [6, -1]
export const basketArt = [
  '.dddddd..', 'dbugugbdd', 'duuuuuubd', 'dbbbubbbd', '.dhbbbdd.', '..dddd...',
]

export const carryFeet = { 'near-foot': [19, 27], 'far-foot': [15, 27] }
export const carryReady = { hand: [20, 20], hips: 0, torso: 0, held: true, ms: 110 }
const free = { hand: [18, 23], support: [19, 22], hips: 0, torso: 0, held: false, ms: 100 }

export const pickup = [
  free,
  { hand: [19, 24], support: [23, 24], hips: 1, torso: 10, held: false, ms: 135 },
  { hand: [18, 25], hips: 1.7, torso: 15, held: true, event: 'grab', ms: 145 },
  { hand: [19, 22], hips: 0.8, torso: 8, held: true, ms: 115 },
  carryReady,
]

export const carryIdle = [
  { ...carryReady, ms: 235 },
  { ...carryReady, hand: [20, 19.5], hips: -0.35, torso: -2, ms: 150 },
  { ...carryReady, hand: [20, 19], hips: -0.45, torso: -2, ms: 165 },
  { ...carryReady, hand: [20, 19.5], hips: -0.15, torso: -1, ms: 125 },
  { ...carryReady, hand: [20, 20.3], hips: 0.25, ms: 110 },
]

export const putdown = [
  carryReady,
  { hand: [20, 22], hips: 0.6, torso: 7, held: true, ms: 110 },
  { hand: [18, 25], hips: 1.8, torso: 16, held: true, ms: 150 },
  { hand: [18, 25], support: [24, 24], hips: 1.8, torso: 16, held: false, event: 'release', ms: 90 },
  { ...free, hand: [18, 22.5], torso: 1, ms: 160 },
]

export const carryClips = [
  { tag: 'pick-up', loop: false },
  { tag: 'carry-idle', loop: true },
  { tag: 'carry-walk', loop: true },
  { tag: 'put-down', loop: false },
]
