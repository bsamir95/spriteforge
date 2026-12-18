import { humanoidFrame } from './humanoid-rig.js'

export const fieldToolLayers = ['Pickaxe', 'Scythe', 'Fishing rod']

// Tuples: ms, profile grip X, grip Y, wrist angle, hip drop, torso lean, event.
const clips = [
  ['mine', 'Pickaxe', [
    [125, 18, 22, -32, 0, 0],
    [150, 16, 17, -107, -0.35, -7],
    [95, 15, 15, -128, -0.55, -9],
    [55, 18, 18, -39, -0.15, 0],
    [100, 19, 22, 39, 0.7, 9, 'mine_impact'],
    [95, 19, 23, 44, 0.5, 6],
    [150, 18, 22, -32, 0, 0],
  ]],
  ['scythe', 'Scythe', [
    [120, 16, 23, 13, 0, 0],
    [135, 13, 21, -127, 0.2, -8],
    [60, 16, 21, -78, 0.1, -3],
    [55, 19, 22, 0, 0.5, 5, 'cut_grass'],
    [90, 20, 24, 26, 0.65, 9],
    [105, 18, 24, 33, 0.3, 4],
    [150, 16, 23, 13, 0, 0],
  ]],
  ['fish-cast', 'Fishing rod', [
    [130, 16, 22, -43, 0, 0],
    [155, 15, 18, -104, -0.2, -5],
    [85, 14, 17, -135, -0.4, -7],
    [55, 18, 18, -60, 0, 3],
    [85, 19, 20, -18, 0.35, 7, 'cast_line'],
    [180, 18, 22, -15, 0, 0],
  ]],
]

const source = [
  ['Pickaxe', 11, 18, [
    '..........dddd..', '........ddyyZd..', '.......dyyZd....', '.dddddddyd......',
    'dubbuubbdZ......', '.dddddddZd......', '........dZd.....', '.........dd.....',
  ]],
  ['Scythe', 12, 18, [
    '........dd....', '.......dyd....', '.......dyZd...', '.dddddddZyyd..',
    'duubbuubddZZd.', '.ddddddd..ddd.',
  ]],
  ['Fishing rod', 12, 19, [
    '.............dd', '..........dddu.', '.......ddduud..', '.ddddddubdd....',
    'duubuddbd......', '.dddd.dyd......', '.......d.......',
  ]],
]

export function drawFieldTools({ part, stamp }, bind) {
  for (const [name, x, y, rows] of source) {
    part(name)
    bind(name, 'near-hand', 16, 22)
    stamp(name + ' cel', x, y, rows)
  }
}

export function appendFieldTools(asset, store, scaled, scale, direction, limbs, axial = false) {
  const id = (name) => asset.layers.find((layer) => layer.name === name).id
  const near = limbs.find(({ side }) => side === 'Near')
  const far = limbs.find(({ side }) => side === 'Far')
  const back = direction === 'up', sign = back ? -1 : 1
  const glove = id('Far glove'), forearm = id('Far forearm'), handProp = id('Hand prop')
  const order = asset.layers.map(({ id }) => id)
  const stance = { 'near-foot': [near.hip, 27], 'far-foot': [axial ? far.hip : 19, 27] }
  for (const [tag, name, poses] of clips) {
    const layer = id(name), pixels = store.put(scaled.get(name + ' cel'))
    const twoHands = tag !== 'scythe'
    const gripOrder = order.filter((id) => id !== glove && id !== forearm)
    gripOrder.splice(gripOrder.indexOf(layer), 1, forearm, layer, glove)
    asset.clips.push({ tag, direction, loop: false })
    for (const [ms, x, y, angle, hips, torso, event] of poses) {
      const wrist = axial ? (back ? -180 - angle * 0.62 : angle * 0.72) : angle
      const hand = axial ? [near.hip + sign * (x - 16) * 0.65, y] : [x, y]
      const support = twoHands
        ? { boneId: 'near-hand', offset: [-3, 0], align: true }
        : [far.shoulder - sign * 1.25, 22 + hips]
      const pose = humanoidFrame(asset.skeleton, scale, tag, ms, {
        ...stance, 'near-hand': hand, 'far-hand': support,
      }, hips, wrist, torso * sign * (axial ? 0.4 : 1), 0, true)
      pose.overrides[layer] = { pixels }
      pose.overrides[handProp] = { opacity: 0 }
      if (twoHands) pose.layerOrder = gripOrder
      if (event) pose.event = event
      asset.frames.push(pose)
    }
  }
}
