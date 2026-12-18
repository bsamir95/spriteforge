import { resize } from './raster.js'
import { axeArt, axeGripOffset, toolClips } from './traveler-chop.js'
import { createProfileHumanoid, humanoidFrame, modularProfileLimbs, profileLimbs } from './humanoid-rig.js'
import { drawOrchardKeeper, keyOrchardSecondary, orchardSecondary } from './orchard-keeper.js'
import { basketGripOffset, basketArt, carryClips, carryFeet, carryIdle, carryReady, pickup, putdown } from './farm-carry.js'
import { seedArt, beetArt, hoeArt, plotClips } from './farm-plot.js'
import { appendHumanoidActions, swordArt } from './humanoid-actions.js'
import { appendExtendedActions } from './extended-actions.js'
import { keyModularSecondary } from './secondary-motion.js'
import { appendFieldTools, drawFieldTools, fieldToolLayers } from './field-tools.js'

const walkFeet = [[19, 27], [18, 27], [17, 27], [16, 27], [15, 27], [15, 25], [17, 24], [18, 25]]
const walkHands = [[10, 21], [10, 22], [12, 23], [15, 23], [18, 22], [17, 22], [15, 23], [12, 22]]
const walkRise = [0, 0.6, 0, -0.6, 0, 0.6, 0, -0.6]
export const waterHands = [[18, 23], [21, 17], [22, 19], [22, 19], [21, 20], [18, 22]]
export const waterWrist = [0, -13, 27, 27, 19, 0]
export const waterTiming = [220, 140, 150, 150, 150, 200]
export const waterDrops = [
  [[23, 25], [25, 25], [26, 27]],
  [[24, 25], [26, 26], [25, 28]],
  [[24, 26], [25, 27], [26, 29]],
]
export const handProps = {
  lantern: ['..ddd..', '..d.d..', '.ddddd.', '.dgygd.', '.dygyd.', '.dgygd.', '..ddd..'],
  parcel: ['...ddd.', '..ddbd.', '.dugudd', '.dububd', '.dbgbbd', '.dbbbbd', '..dddd.'],
}

export function buildTravelerSkeleton(project, store, options, art, draw, canUpright, canTipped) {
  const { scale } = options
  const direction = options.facing
  const modular = options.motion === 'modular-study'
  const withCarry = options.motion === 'farm-study' || modular
  const withAxe = options.motion === 'tool-study' || withCarry
  const orchard = options.character === 'orchard-keeper'
  const limbs = modular ? modularProfileLimbs : profileLimbs
  const px = ([x, y]) => [x * scale, y * scale]
  const { bones, chains, addBone } = createProfileHumanoid(scale, limbs)
  const sources = new Map(art.map(({ name, image }) => [name, image]))
  const drawing = draw()
  const { parts, part, stamp, limb } = drawing
  const resting = new Map()
  function bind(name, boneId, x, y) {
    resting.set(name, { boneId, pivot: px([x, y]) })
  }
  for (const { side, hip, shoulder, armUpper = 5, armLower = 5 } of limbs) {
    const id = side.toLowerCase()
    const far = side === 'Far'
    const segments = [
      ['thigh', 'thigh', hip, 20, 4, far ? 'p' : 'v', 'v'],
      ['shin', 'shin', hip, 24, 2, far ? 'p' : 'v', 'v'],
      ['upper sleeve', 'upper-arm', shoulder, 18, armUpper, far ? 'C' : 'T', 'I'],
      ['forearm', 'forearm', shoulder, 18 + armUpper, modular ? armLower - 1 : armLower, far ? 'C' : 'T', 'I'],
    ]
    for (const [label, key, x, y, length, fill, light] of segments) {
      const name = side + ' ' + label
      limb(name, [[x, y], [x, y + length]], fill, light, modular && key === 'forearm' ? 1 : 2)
      bind(name, id + '-' + key, x, y)
    }
    bind(side + ' boot', id + '-foot', 16, 27)
    bind(side + ' glove', id + '-hand', 16, 22)
  }
  for (const name of ['Backpack', 'Tunic', 'Scarf', 'Scarf tail']) bind(name, 'torso', 16, 18)
  for (const name of ['Hood', 'Feather', 'Face', 'Hair', 'Eyes']) bind(name, 'head', 16, 13)
  for (const name of ['Watering can', 'Water drops']) bind(name, 'near-hand', 16, 22)
  if (orchard || modular) {
    if (orchard) drawOrchardKeeper(drawing, options.hairstyle === 'long')
    else for (const { layer } of orchardSecondary) part(layer)
    for (const { layer, id, parent, offset, pivot } of orchardSecondary) {
      addBone(id, parent, ...offset)
      bind(layer, id, ...pivot)
    }
  }
  if (modular) {
    bind('Hand prop', 'near-hand', 16, 22)
    const rows = handProps[options.handProp]
    if (rows) stamp('Hand prop', 13, 21, rows)
    else part('Hand prop')
    bind('Sword', 'near-hand', 16, 22)
    stamp('Sword', 13, 20, swordArt)
    drawFieldTools(drawing, bind)
  }
  if (withAxe) {
    bind('Axe', 'near-hand', 16, 22)
    part('Axe')
    stamp('Axe cel', 11, 17, axeArt)
  }
  if (withCarry) {
    bind('Basket', 'near-hand', 16, 22)
    part('Basket')
    stamp('Basket cel', 15, 20, basketArt)
    bind('Seeds', 'near-hand', 16, 22)
    part('Seeds')
    stamp('Seeds cel', 17, 22, seedArt)
    bind('Harvest beet', 'near-hand', 16, 22)
    part('Harvest beet')
    stamp('Beet cel', 16, 19, beetArt)
    bind('Hoe', 'near-hand', 16, 22)
    part('Hoe')
    stamp('Hoe cel', 11, 20, hoeArt)
  }
  stamp('Can upright', 16, 21, canUpright)
  stamp('Can tipped', 16, 21, canTipped)
  for (const [index, drops] of waterDrops.entries()) {
    const dot = part('Spray ' + index)
    for (const [x, y] of drops) dot(x, y, 'W')
  }
  for (const { name, image } of parts) sources.set(name, image)
  const drawOrder = [
    ...(orchard || modular ? orchardSecondary.map(({ layer }) => layer) : []),
    'Scarf tail', 'Far thigh', 'Far shin', 'Far boot', 'Far upper sleeve', 'Far forearm', 'Far glove',
    'Near thigh', 'Near shin', 'Near boot', 'Backpack', 'Tunic', 'Hood', 'Feather', 'Face', 'Hair', 'Eyes',
    'Near upper sleeve', 'Near forearm', 'Watering can', ...(withAxe ? ['Axe'] : []),
    ...(withCarry ? ['Basket', 'Hoe', 'Seeds', 'Harvest beet'] : []),
    ...(modular ? ['Hand prop', 'Sword', ...fieldToolLayers] : []), 'Near glove', 'Water drops', 'Scarf',
  ]
  const scaled = new Map([...sources].map(([name, image]) => [name, resize(image, 32 * scale, 32 * scale)]))
  const asset = store.add(project, options.name, 'Characters', drawOrder.map((name) => ({
    name, image: scaled.get(name),
  })), {
    source: 'Character template',
    generator: options,
    anchor: [0.5, 29 / 32],
    clips: [
      ...(modular ? [{ tag: 'idle', direction, loop: true }] : []),
      { tag: 'walk', direction, loop: true },
      { tag: 'water', direction, loop: false },
      ...(withAxe ? toolClips.map(({ tag }) => ({ tag, direction, loop: false })) : []),
      ...(withCarry ? [
        ...carryClips.map((clip) => ({ ...clip, direction })),
        ...plotClips.map(({ tag }) => ({ tag, direction, loop: false })),
      ] : []),
    ],
  })
  for (const layer of asset.layers) {
    if (layer.name === 'Backpack') layer.visible = options.backpack
    if (layer.name === 'Feather') layer.visible = options.feather
    if (layer.name === 'Scarf' || layer.name === 'Scarf tail') layer.visible = options.showScarf
  }
  const bindings = asset.layers.map(({ id: layerId, name }) => ({ layerId, ...resting.get(name) }))
  const skeleton = { bones, chains, bindings }
  asset.skeleton = skeleton
  function frame(tag, duration, targets, body, wrist, torso = 0) {
    return humanoidFrame(skeleton, scale, tag, duration, targets, body, wrist, torso, 0, modular)
  }
  const walk = walkFeet.map((foot, index) => {
    const other = (index + 4) % 8
    const swing = (shoulder, phase) => [shoulder + [-2, -1, 0, 2, 3, 2, 0, -1][phase], [22, 23, 24, 23, 22, 23, 24, 23][phase]]
    const pose = frame('walk', 95, {
      'near-foot': foot, 'far-foot': walkFeet[other], 'near-hand': modular ? swing(13, index) : walkHands[index], 'far-hand': modular ? swing(19, other) : walkHands[other],
    }, walkRise[index], 0, 3)
    if (index % 4 === 0) pose.event = index ? 'step_far' : 'step_near'
    return pose
  })
  const idle = modular ? [0, -0.35, -0.55, -0.2].map((hips, index) => frame('idle', [320, 210, 260, 210][index], {
    'near-foot': [16, 27], 'far-foot': [19, 27], 'near-hand': [14, 24 + hips], 'far-hand': [19, 24 + hips],
  }, hips, 0)) : []
  const can = asset.layers.find((layer) => layer.name === 'Watering can').id
  const drops = asset.layers.find((layer) => layer.name === 'Water drops').id
  const glove = asset.layers.find((layer) => layer.name === 'Near glove').id
  const water = waterHands.map((hand, index) => {
    const pose = frame('water', waterTiming[index], {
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
  asset.frames = [...idle, ...walk, ...water]
  function heldOrder(prop) {
    const farGlove = asset.layers.find((layer) => layer.name === 'Far glove').id
    const farForearm = asset.layers.find((layer) => layer.name === 'Far forearm').id
    const order = asset.layers.map((layer) => layer.id).filter((id) => id !== farGlove && id !== farForearm)
    order.splice(order.indexOf(prop), 1, farForearm, prop, farGlove)
    return order
  }
  if (withAxe) {
    const axe = asset.layers.find((layer) => layer.name === 'Axe').id
    const drawAxe = heldOrder(axe)
    const axePixels = store.put(scaled.get('Axe cel')), canPixels = store.put(scaled.get('Can upright'))
    asset.frames.push(...toolClips.flatMap(({ tag, poses }) =>
      poses.map(({ hand, support, angle, torso, hips = 0, item, event, ms }) => {
        const pose = frame(tag, ms, {
          'near-foot': [14, 27], 'far-foot': [19, 27], 'near-hand': hand,
          'far-hand': support ?? { boneId: 'near-hand', offset: axeGripOffset, align: true },
        }, hips, angle, torso)
        const [layer, pixels] = item === 'axe' ? [axe, axePixels] : [can, canPixels]
        pose.overrides[layer] = { pixels }
        if (item === 'axe') pose.layerOrder = [...drawAxe]
        if (event) pose.event = event
        return pose
      }),
    ))
  }
  if (withCarry) {
    const basket = asset.layers.find((layer) => layer.name === 'Basket').id
    const order = heldOrder(basket)
    const pixels = store.put(scaled.get('Basket cel'))
    function carryFrame(tag, { hand, support, hips, torso, held, event, ms }, feet = carryFeet) {
      if (modular) hips = Math.max(-0.4, hips)
      const pose = frame(tag, ms, {
        ...feet, 'near-hand': hand,
        'far-hand': held ? { boneId: 'near-hand', offset: basketGripOffset, align: true } : support,
      }, hips, 0, torso)
      if (held) {
        pose.overrides[basket] = { pixels }
        pose.layerOrder = [...order]
      }
      if (event) pose.event = event
      return pose
    }
    asset.frames.push(
      ...pickup.map((pose) => carryFrame('pick-up', pose)),
      ...carryIdle.map((pose) => carryFrame('carry-idle', pose)),
      ...walkFeet.map((foot, index) => carryFrame('carry-walk', {
        ...carryReady, hand: [20, 20 + walkRise[index]], hips: walkRise[index], ms: 95,
        event: index === 0 ? 'step_near' : index === 4 ? 'step_far' : undefined,
      }, { 'near-foot': foot, 'far-foot': walkFeet[(index + 4) % 8] })),
      ...putdown.map((pose) => carryFrame('put-down', pose)),
    )
    const plotItems = new Map([['seed', ['Seeds', 'Seeds cel']], ['beet', ['Harvest beet', 'Beet cel']], ['hoe', ['Hoe', 'Hoe cel']]]
      .map(([item, [name, art]]) => [
        item,
        { layerId: asset.layers.find((layer) => layer.name === name).id, pixels: store.put(scaled.get(art)) },
      ]))
    asset.frames.push(...plotClips.flatMap(({ tag, poses }) =>
      poses.map(({ hand, support, angle, hips = 0, torso, item, event, ms }) => {
        const pose = frame(tag, ms, {
          'near-foot': [14, 27], 'far-foot': [19, 27], 'near-hand': hand, 'far-hand': support,
        }, hips, angle, torso)
        if (item) {
          const { layerId, pixels } = plotItems.get(item)
          pose.overrides[layerId] = { pixels }
          if (item === 'hoe') pose.layerOrder = heldOrder(layerId)
        }
        if (event) pose.event = event
        return pose
      }),
    ))
  }
  if (modular) appendHumanoidActions(asset, scale, direction, limbs)
  if (modular) appendFieldTools(asset, store, scaled, scale, direction, limbs, draw)
  if (modular && options.actionPack === 'extended') appendExtendedActions(asset, scale, direction, limbs)
  if (modular) keyModularSecondary(asset)
  else if (orchard) keyOrchardSecondary(asset)
  return asset
}
