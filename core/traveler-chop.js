// The axe's main grip aligns with the near hand's [16,22] art pivot.
export const axeGripOffset = [-4, 0]
export const axeArt = [
  '............ddd.',
  '...........dyyd.',
  '..........dyyyZd',
  '.ddddddddddyyZZd',
  'duubbuubbbdZZyZd',
  '.ddddddddddZZddd',
  '...........ddd..',
]

const ready = { hand: [18, 22], angle: -35, item: 'axe', ms: 110 }
const settle = { ...ready, hand: [18, 23], angle: -29, ms: 120 }
const canLow = { hand: [18, 22], support: [19, 22], angle: 0, item: 'can', ms: 80 }
const canStart = { ...canLow, hand: [18, 23] }

export const toolClips = [
  {
    tag: 'equip-axe',
    poses: [
      canLow,
      { ...canLow, hand: [17, 20], angle: -15, ms: 105 },
      { ...ready, hand: [17, 21], angle: -48, event: 'equip_axe', ms: 95 },
      ready,
    ],
  },
  {
    tag: 'chop',
    poses: [
      ready,
      { ...ready, hand: [17, 17], angle: -105, hips: -0.4, torso: -5, ms: 145 },
      { ...ready, hand: [16, 15], angle: -135, hips: -0.6, torso: -9, ms: 100 },
      { ...ready, hand: [20, 16], angle: -28, torso: -1, ms: 65 },
      { ...ready, hand: [20, 20], angle: 38, hips: 0.65, torso: 11, event: 'contact', ms: 95 },
      { ...ready, hand: [20, 22], angle: 55, hips: 0.6, torso: 8, ms: 90 },
      { ...ready, hand: [19, 23], angle: 14, torso: 3, ms: 105 },
      settle,
    ],
  },
  {
    tag: 'equip-can',
    poses: [
      settle,
      { ...ready, hand: [16, 21], angle: -55, ms: 100 },
      { ...canLow, hand: [17, 20], angle: -10, event: 'equip_can', ms: 90 },
      canStart,
    ],
  },
]
