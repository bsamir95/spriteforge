import { resize } from './raster.js'
import { radians, solveSkeleton } from './skeleton.js'

const walkFeet = [[19, 27], [18, 27], [17, 27], [16, 27], [15, 27], [15, 25], [17, 24], [18, 25]]
const walkHands = [[10, 21], [10, 22], [12, 23], [15, 23], [18, 22], [17, 22], [15, 23], [12, 22]]
const walkRise = [0, 0.6, 0, -0.6, 0, 0.6, 0, -0.6]
const waterHands = [[18, 23], [21, 17], [22, 19], [22, 19], [21, 20], [18, 22]]
const waterWrist = [0, -13, 27, 27, 19, 0]
const waterTiming = [220, 140, 150, 150, 150, 200]
const waterDrops = [
  [[23, 25], [25, 25], [26, 27]],
  [[24, 25], [26, 26], [25, 28]],
  [[24, 26], [25, 27], [26, 29]],
]

export function buildTravelerSkeleton(project, store, options, art, draw, canUpright, canTipped) {
  const { scale } = options
  const px = ([x, y]) => [x * scale, y * scale]
  const bones = []
  const add = (id, parentId, x, y) => bones.push({ id, ...(parentId ? { parentId } : {}), offset: px([x, y]) })
  add('root', null, 16, 29)
  add('hips', 'root', 0, -8)
  add('torso', 'hips', 0, -3)
  add('head', 'torso', 0, -5)
  const chains = []
  const sources = new Map(art.map(({ name, image }) => [name, image]))
  const { parts, part, stamp, limb } = draw()
  const resting = new Map()
  function bind(name, boneId, x, y) {
    resting.set(name, { boneId, pivot: px([x, y]) })
  }
  for (const [side, hip, shoulder] of [['Far', 17, 19], ['Near', 16, 13]]) {
    const id = side.toLowerCase()
    add(id + '-thigh', 'hips', hip - 16, -1)
    add(id + '-shin', id + '-thigh', 0, 4)
    add(id + '-foot', id + '-shin', 0, 4)
    add(id + '-upper-arm', 'torso', shoulder - 16, 0)
    add(id + '-forearm', id + '-upper-arm', 0, 5)
    add(id + '-hand', id + '-forearm', 0, 5)
    chains.push(
      { id: id + '-foot', upperId: id + '-thigh', lowerId: id + '-shin', endId: id + '-foot', bend: -1 },
      { id: id + '-hand', upperId: id + '-upper-arm', lowerId: id + '-forearm', endId: id + '-hand', bend: 1 },
    )
    const far = side === 'Far'
    const segments = [
      ['thigh', 'thigh', hip, 20, 4, far ? 'p' : 'v', 'v'],
      ['shin', 'shin', hip, 24, 2, far ? 'p' : 'v', 'v'],
      ['upper sleeve', 'upper-arm', shoulder, 18, 5, far ? 'C' : 'T', 'I'],
      ['forearm', 'forearm', shoulder, 23, 5, far ? 'C' : 'T', 'I'],
    ]
    for (const [label, key, x, y, length, fill, light] of segments) {
      const name = side + ' ' + label
      limb(name, [[x, y], [x, y + length]], fill, light)
      bind(name, id + '-' + key, x, y)
    }
    bind(side + ' boot', id + '-foot', 16, 27)
    bind(side + ' glove', id + '-hand', 16, 22)
  }
  for (const name of ['Backpack', 'Tunic', 'Scarf', 'Scarf tail']) bind(name, 'torso', 16, 18)
  for (const name of ['Hood', 'Feather', 'Face', 'Hair', 'Eyes']) bind(name, 'head', 16, 13)
  for (const name of ['Watering can', 'Water drops']) bind(name, 'near-hand', 16, 22)
  stamp('Can upright', 16, 21, canUpright)
  stamp('Can tipped', 16, 21, canTipped)
  for (const [index, drops] of waterDrops.entries()) {
    const dot = part('Spray ' + index)
    for (const [x, y] of drops) dot(x, y, 'W')
  }
  for (const { name, image } of parts) sources.set(name, image)
  const drawOrder = [
    'Scarf tail', 'Far thigh', 'Far shin', 'Far boot', 'Far upper sleeve', 'Far forearm', 'Far glove',
    'Near thigh', 'Near shin', 'Near boot', 'Backpack', 'Tunic', 'Hood', 'Feather', 'Face', 'Hair', 'Eyes',
    'Near upper sleeve', 'Near forearm', 'Watering can', 'Near glove', 'Water drops', 'Scarf',
  ]
  const scaled = new Map([...sources].map(([name, image]) => [name, resize(image, 32 * scale, 32 * scale)]))
  const asset = store.add(project, options.name, 'Characters', drawOrder.map((name) => ({
    name, image: scaled.get(name),
  })), {
    source: 'Character template',
    generator: options,
    anchor: [0.5, 29 / 32],
    clips: [{ tag: 'walk', direction: 'right', loop: true }, { tag: 'water', direction: 'right', loop: false }],
  })
  for (const layer of asset.layers) {
    if (layer.name === 'Backpack') layer.visible = options.backpack
    if (layer.name === 'Feather') layer.visible = options.feather
    if (layer.name === 'Scarf' || layer.name === 'Scarf tail') layer.visible = options.showScarf
  }
  const bindings = asset.layers.map(({ id: layerId, name }) => ({ layerId, ...resting.get(name) }))
  const skeleton = { bones, chains, bindings }
  asset.skeleton = skeleton
  function frame(tag, index, targets, body, wrist) {
    const ikTargets = Object.fromEntries(Object.entries(targets).map(([id, point]) => [id, px(point)]))
    const bonePose = { hips: { y: body * scale }, torso: { degrees: tag === 'walk' ? 3 : 0 } }
    const pose = { tag, duration: tag === 'walk' ? 95 : waterTiming[index], overrides: {}, bonePose, ikTargets }
    const joints = solveSkeleton(skeleton, pose)
    // Keep the boots level during contact and aim the dominant wrist independently of the forearm.
    for (const id of ['near-foot', 'far-foot', 'near-hand', 'far-hand']) {
      const degrees = id === 'near-hand' ? wrist : 0
      bonePose[id] = { degrees: degrees - joints.get(id).angle / radians }
    }
    return pose
  }
  const walk = walkFeet.map((foot, index) => {
    const other = (index + 4) % 8
    const pose = frame('walk', index, {
      'near-foot': foot, 'far-foot': walkFeet[other], 'near-hand': walkHands[index], 'far-hand': walkHands[other],
    }, walkRise[index], 0)
    if (index % 4 === 0) pose.event = index ? 'step_far' : 'step_near'
    return pose
  })
  const can = asset.layers.find((layer) => layer.name === 'Watering can').id
  const drops = asset.layers.find((layer) => layer.name === 'Water drops').id
  const glove = asset.layers.find((layer) => layer.name === 'Near glove').id
  const water = waterHands.map((hand, index) => {
    const pose = frame('water', index, {
      'near-foot': [14, 27], 'far-foot': [19, 27], 'near-hand': hand, 'far-hand': [19, 22],
    }, index === 1 ? -0.65 : 0, waterWrist[index])
    const pouring = Boolean(waterDrops[index - 2])
    pose.overrides[can] = { pixels: store.put(scaled.get(pouring ? 'Can tipped' : 'Can upright')) }
    if (pouring) {
      pose.overrides[drops] = { pixels: store.put(scaled.get('Spray ' + (index - 2))) }
      pose.layerOrder = asset.layers.filter((layer) => layer.id !== can).map((layer) => layer.id)
      pose.layerOrder.splice(pose.layerOrder.indexOf(glove) + 1, 0, can)
    }
    if (index === 2) pose.event = 'pour'
    return pose
  })
  asset.frames = [...walk, ...water]
  return asset
}
