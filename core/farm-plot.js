export const seedArt = ['.dd.', 'dggd', '.dd.']
export const beetArt = [
  '.dd..dd.', 'dGGddGGd', '.dFGGFd.', '..dFFd..',
  '..dQQqd.', '.dQqqQQd', '.dQqQQQd', '..dQQQd.', '...dQd..', '....d...',
]
export const hoeArt = [
  '...........ddd',
  '.dddddddddddZd',
  'duubbuubbuubyd',
  '.dddddddddddyZd',
  '...........dZZd',
  '...........dddd',
]
const hoeGrip = { boneId: 'near-hand', offset: [-4, 0], align: true }

const ready = { hand: [18, 23], support: [19, 22], angle: 0, ms: 110 }
const hoe = { hand: [18, 22], support: hoeGrip, angle: -13, item: 'hoe', ms: 110 }
export const plotClips = [
  {
    tag: 'till',
    poses: [
      hoe,
      { ...hoe, hand: [17, 18], angle: -67, hips: -0.25, torso: -6, ms: 135 },
      { ...hoe, hand: [18, 17], angle: -90, hips: -0.4, torso: -8, ms: 100 },
      { ...hoe, hand: [20, 19], angle: -8, torso: 4, ms: 70 },
      { ...hoe, hand: [20, 21], angle: 35, hips: 0.75, torso: 11, event: 'till_soil', ms: 120 },
      { ...hoe, hand: [19, 22], angle: 6, hips: 0.2, torso: 3, ms: 155 },
    ],
  },
  {
    tag: 'plant',
    poses: [
      ready,
      { hand: [18, 21], support: [20, 22], angle: -15, item: 'seed', ms: 130 },
      { hand: [19, 23], support: [21, 22], angle: 10, hips: 0.9, torso: 8, item: 'seed', ms: 120 },
      { hand: [20, 25], support: [21, 23], angle: 20, hips: 1.8, torso: 14, item: 'seed', ms: 125 },
      { hand: [20, 26], support: [21, 23], angle: 12, hips: 1.9, torso: 15, event: 'plant_seed', ms: 105 },
      { ...ready, hand: [18, 22], torso: 2, ms: 160 },
    ],
  },
  {
    tag: 'harvest',
    poses: [
      ready,
      { hand: [19, 24], support: [21, 22], angle: 16, hips: 1, torso: 7, ms: 135 },
      { hand: [20, 26], support: [23, 24], angle: 22, hips: 1.9, torso: 15, ms: 165 },
      { hand: [20, 23], support: [22, 23], angle: 7, hips: 1.05, torso: 8, item: 'beet', event: 'harvest_crop', ms: 90 },
      { hand: [18, 20], support: [21, 21], angle: -14, hips: -0.4, torso: -4, item: 'beet', ms: 115 },
      { hand: [19, 21], support: [21, 22], angle: 0, item: 'beet', ms: 175 },
    ],
  },
]
