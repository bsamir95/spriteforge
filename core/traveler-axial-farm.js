import { humanoidFrame } from './humanoid-rig.js'
import { axeArt, axeGripOffset, toolClips } from './traveler-chop.js'
import { carryClips, carryIdle, carryReady, pickup, putdown } from './farm-carry.js'
import { beetArt, hoeArt, plotClips, seedArt } from './farm-plot.js'
import { waterDrops, waterHands, waterTiming, waterWrist } from './traveler-skeleton.js'

export const farmLayers = ['Watering can', 'Axe', 'Basket', 'Hoe', 'Seeds', 'Harvest beet']
export const axialFarmClips = [
  { tag: 'water', loop: false },
  ...toolClips.map(({ tag }) => ({ tag, loop: false })),
  ...carryClips,
  ...plotClips.map(({ tag }) => ({ tag, loop: false })),
]

const basketArt = [
  '..ddddddddddd..', '.dbugugububugd.', 'duuuuuuuuuuuuubd', 'dbububububububd',
  '.dhbububububhd.', '..dbbbbbbbbhd..', '...ddddddddd...',
]

function stampFacing(stamp, name, x, y, rows, flipped) {
  if (!flipped) return stamp(name, x, y, rows)
  const width = Math.max(...rows.map((row) => row.length))
  return stamp(name, 32 - x - width + 1, y, rows.map((row) => [...row.padEnd(width, '.')].reverse().join('')))
}

export function drawAxialFarm({ part, stamp }, bind, back, upright, tipped) {
  for (const layer of [...farmLayers, 'Water drops', 'Basket rim']) {
    part(layer)
    bind(layer, 'near-hand', 16, 22)
  }
  stampFacing(stamp, 'Can upright', 16, 21, upright, back)
  stampFacing(stamp, 'Can tipped', 16, 21, tipped, back)
  stamp('Axe cel', 11, 17, axeArt)
  stampFacing(stamp, 'Basket cel', 10, 20, basketArt, !back)
  if (back) stamp('Basket rim cel', 10, 20, basketArt.map((row) => row.slice(0, 5)))
  stamp('Hoe cel', 11, 20, hoeArt)
  stampFacing(stamp, 'Seeds cel', 17, 22, seedArt, back)
  stampFacing(stamp, 'Beet cel', 16, 19, beetArt, back)
  for (const [index, drops] of waterDrops.entries()) {
    const dot = part(`Spray ${index}`)
    for (const [x, y] of drops) dot(back ? 32 - x : x, back ? 44 - y : y, 'W')
  }
}

export function appendAxialFarm(asset, store, scaled, scale, limbs, back) {
  const layer = (name) => asset.layers.find((l) => l.name === name).id
  const cel = (name) => store.put(scaled.get(name))
  const near = limbs.find(({ side }) => side === 'Near'), far = limbs.find(({ side }) => side === 'Far')
  const stand = { 'near-foot': [near.hip, 27], 'far-foot': [far.hip, 27] }
  const can = layer('Watering can'), axe = layer('Axe'), basket = layer('Basket'), drops = layer('Water drops')
  const canUpright = cel('Can upright'), canTipped = cel('Can tipped'), axePixels = cel('Axe cel'), basketPixels = cel('Basket cel')
  const basketRim = back ? cel('Basket rim cel') : null
  const nearGlove = layer('Near glove'), farGlove = layer('Far glove'), farForearm = layer('Far forearm')
  const backSign = back ? -1 : 1
  const nearHand = ([x, y]) => [near.hip + backSign * ((x - 18) * 0.6 - 1.2), y]
  const farHand = ([x, y]) => [far.hip + backSign * (x - 19) * 0.6, y]
  const grip = (offset) => ({ boneId: 'near-hand', offset, align: true })
  function angle(degrees) {
    const projected = Math.max(-75, Math.min(70, degrees))
    // Rear-view swings project toward the tile above the character.
    return back ? -110 - (projected + 75) * 0.35 : projected
  }
  const frame = (tag, ms, hand, support, hips = 0, wrist = 0, torso = 0, feet = stand) =>
    humanoidFrame(asset.skeleton, scale, tag, ms, { ...feet,
      'near-hand': nearHand(hand), 'far-hand': Array.isArray(support) ? farHand(support) : support,
    }, hips, wrist, torso * 0.3 * backSign, 0, true)
  function heldOrder(prop) {
    const order = asset.layers.map(({ id }) => id).filter((id) => id !== farGlove && id !== farForearm)
    order.splice(order.indexOf(prop), 1, farForearm, prop, farGlove)
    return order
  }
  function pourOrder() {
    const order = asset.layers.map(({ id }) => id).filter((id) => id !== can)
    order.splice(order.indexOf(nearGlove) + 1, 0, can)
    return order
  }
  const water = waterHands.map((hand, i) => {
    const pose = frame('water', waterTiming[i], hand, [19, 22], i === 1 ? -0.65 : 0, waterWrist[i])
    const pouring = Boolean(waterDrops[i - 2])
    pose.overrides[can] = { pixels: pouring ? canTipped : canUpright }
    if (pouring) {
      pose.overrides[drops] = { pixels: cel(`Spray ${i - 2}`) }
      pose.layerOrder = pourOrder()
    }
    if (i === 2) pose.event = 'pour'
    return pose
  })
  asset.frames.push(...water)
  asset.frames.push(...toolClips.flatMap(({ tag, poses }) => poses.map((recipe) => {
    const { hand, support, hips = 0, angle: wrist, torso = 0, item, event, ms } = recipe
    const isAxe = item === 'axe'
    const pose = frame(tag, ms, hand, support ?? grip(axeGripOffset), hips, isAxe ? angle(wrist) : wrist, torso)
    pose.overrides[isAxe ? axe : can] = { pixels: isAxe ? axePixels : canUpright }
    if (isAxe) pose.layerOrder = heldOrder(axe)
    if (event) pose.event = event
    return pose
  })))
  function carryFrame(tag, { hand, support, hips, torso, held, event, ms }, feet = stand) {
    const offset = [back ? 8 : -8, -1]
    const heldHand = back && held ? [hand[0] + 3.4, Math.min(24, hand[1] + 3)] : hand
    const pose = frame(tag, ms, heldHand, held ? grip(offset) : support, hips, 0, torso, feet)
    if (held) {
      pose.overrides[basket] = { pixels: basketPixels }
      if (basketRim) pose.overrides[layer('Basket rim')] = { pixels: basketRim }
      pose.layerOrder = heldOrder(basket)
    }
    if (event) pose.event = event
    return pose
  }
  const lift = [0, 0, 0, 0, 0, 2, 3, 1], rise = [0, 0.35, 0, -0.45, 0, 0.35, 0, -0.45]
  asset.frames.push(...pickup.map((pose) => carryFrame('pick-up', pose)),
    ...carryIdle.map((pose) => carryFrame('carry-idle', pose)),
    ...lift.map((height, i) => carryFrame('carry-walk', {
      ...carryReady, hand: [20, 20 + rise[i]], hips: rise[i], ms: 95,
      event: i === 0 ? 'step_near' : i === 4 ? 'step_far' : undefined,
    }, { 'near-foot': [near.hip, 27 - height], 'far-foot': [far.hip, 27 - lift[(i + 4) % 8]] })),
    ...putdown.map((pose) => carryFrame('put-down', pose)))
  const plotItems = new Map([['seed', ['Seeds', 'Seeds cel']], ['beet', ['Harvest beet', 'Beet cel']], ['hoe', ['Hoe', 'Hoe cel']]]
    .map(([item, [name, art]]) => [item, { layerId: layer(name), pixels: cel(art) }]))
  asset.frames.push(...plotClips.flatMap(({ tag, poses }) => poses.map(({ hand, support, angle: wrist,
    hips = 0, torso = 0, item, event, ms }) => {
    const isHoe = item === 'hoe'
    const contactHand = event === 'till_soil' && !back ? [hand[0], hand[1] - 1] : hand
    const pose = frame(tag, ms, contactHand, support, hips, isHoe ? angle(event === 'till_soil' ? 45 : wrist) : wrist * backSign, torso)
    if (item) {
      const { layerId, pixels } = plotItems.get(item)
      pose.overrides[layerId] = { pixels }
      if (isHoe) pose.layerOrder = heldOrder(layerId)
    }
    if (event) pose.event = event
    return pose
  })))
}
