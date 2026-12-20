import { resize } from './raster.js'
import { createProfileHumanoid, humanoidFrame } from './humanoid-rig.js'
import { keyModularSecondary } from './secondary-motion.js'
import { handProps } from './traveler-skeleton.js'
import { appendFieldTools, drawFieldTools, fieldToolLayers } from './field-tools.js'
import { appendHumanoidActions, swordArt } from './humanoid-actions.js'
import { appendExtendedActions } from './extended-actions.js'
import { appendAxialFarm, axialFarmClips, drawAxialFarm, farmLayers } from './traveler-axial-farm.js'

export function axialLimbs(back) {
  return ['Far', 'Near'].map((side) => {
    const left = (side === 'Far') !== back
    return { side, hip: left ? 12 : 20, shoulder: left ? 10 : 22, armUpper: 4, armLower: 4,
      kneeBend: left ? 1 : -1, elbowBend: left ? 1 : -1 }
  })
}

function orchardAxial({ part, stamp }, back, longHair) {
  stamp('Hood', 7, 2, back ? [
    '.......dddd.......', '.....ddgiidd......', '...ddgittttidd....', '..dgittttttttcd...',
    '.ditttttttttttcd..', '.dtttttttttttttcd.', 'dtttttttctttttttcd', 'dcccccttcttccccccd',
    '.dddddddddddddddd.',
  ] : [
    '.......dddd.......', '.....ddgiidd......', '...ddgittttidd....', '..dgittttttttcd...',
    '.ditttttttttttcd..', '.dtttttttttttttcd.', 'dtttccccccccctttcd', 'dccccddddddddccccd',
    '.dddddddddddddddd.',
  ])
  stamp('Feather', back ? 22 : 6, 4, ['.dd..', 'digd.', 'dgggd', '.dgd.', '..d..'])
  stamp('Hair', 9, back ? 9 : 8, back ? [
    '.HBUUBBBBUUHB.', 'HBUUBBBBBBBUHH', 'HBBBBBBBBBBBHH', '.HBBBBBBBBBHH.', '..HHBBBBBHHH..', '....HHHHHH....',
  ] : [
    '..HBUUBBBBHH..', '.HBUUBBHBBHHH.', 'HBUUBH..BHHHHH', 'HBBH......HBHH', 'HH..........HH',
    'H............H',
  ])
  stamp('Tunic', 8, 15, back ? [
    '..dddddddddddd..', '.dCTIITTTTTTTCd.', 'dCTTTTTTTTTTTCd', 'dCTTTTTTTTTTTCd',
    'dCTTTTTTTTTTTCd', 'dChhhhhhhhhhhCd', 'dCTTTTTTTTTTTCd', 'dCTTTTTTTTTTTCd',
    '.dCCCCCCCCCCCCd.', '..dddddddddddd..',
  ] : [
    '..dddddddddddd..', '.dCTIITgTTTTTCd.', 'dCTITTTgTTTTTCd', 'dCTITTTgTTTTTCd',
    'dCTITTTgTTTTTCd', 'dChhhhbgghhhhCd', 'dCTITTTgTTTTTCd', 'dCTITTTgTTTTTCd',
    '.dCCCCCCCCCCCCd.', '..dddddddddddd..',
  ])
  stamp('Scarf', 10, 16, ['.dddddddddd.', 'droooorrrrod', '.drrrffrrrd.', '..dddddddd..'])
  part('Scarf tail')
  if (longHair) {
    stamp('Braid upper', back ? 20 : 7, 12, ['..ddd', '.dBHd', 'dBUHd', 'dBHBd', '.dBBd', '.dHd.'])
    stamp('Braid end', back ? 20 : 7, 16, ['.ddd.', 'dHBd.', 'dBUd.', '.dHd.', '..gd.', '..dd.'])
  } else {
    part('Braid upper')
    part('Braid end')
  }
  stamp('Coat back', 8, 19, ['.dddddddddddddd.', 'dTTTTTTTTTTTTTCd', 'dTTTTTTTTTTTTTCd', 'dCTTTTTTTTTTTCd'])
  // A short rear hem leaves the foreshortened planted boot readable at 1x.
  stamp('Coat hem', 8, 23, back
    ? ['dTTTTTTTTTTTTTCd', '.dddddddddddddd.']
    : ['dTTTTTTTTTTTTTCd', 'dTTTTTTTTTTTTTCd', 'dTTTTTTTTTTTTTCd', '.dCCCCCCCCCCCCd.', '..dddddddddddd..'])
}

export function buildAxialSkeleton(project, store, options, art, draw, canUpright, canTipped) {
  const { facing: direction, scale } = options
  const back = direction === 'up'
  const limbs = axialLimbs(back)
  const { bones, chains, addBone } = createProfileHumanoid(scale, limbs)
  const rest = new Map(art.map(({ name, image }) => [name, image]))
  const drawing = draw(), { part, stamp, limb } = drawing
  const bindings = new Map()
  const bind = (name, boneId, x, y) => bindings.set(name, { boneId, pivot: [x * scale, y * scale] })
  for (const { side, hip, shoulder } of limbs) {
    const id = side.toLowerCase(), far = side === 'Far'
    for (const [name, bone, x, y, length, fill, light] of [
      ['thigh', 'thigh', hip, 20, 4, far ? 'p' : 'v', 'v'],
      ['shin', 'shin', hip, 24, 2, far ? 'p' : 'v', 'v'],
      ['upper sleeve', 'upper-arm', shoulder, 18, 4, far ? 'C' : 'T', 'I'],
      ['forearm', 'forearm', shoulder, 22, 3, far ? 'C' : 'T', 'I'],
    ]) {
      limb(`${side} ${name}`, [[x, y], [x, y + length]], fill, light, bone === 'forearm' ? 1 : 2)
      bind(`${side} ${name}`, `${id}-${bone}`, x, y)
    }
    // The axial raster boot is drawn at its hip's x position on the rest canvas.
    const bootX = hip === 20 ? 19 : hip
    bind(`${side} boot`, `${id}-foot`, bootX, 27)
    bind(`${side} glove`, `${id}-hand`, 16, 22)
  }
  for (const name of ['Backpack', 'Tunic', 'Scarf', 'Scarf tail']) bind(name, 'torso', 16, 18)
  for (const name of ['Hood', 'Feather', 'Face', 'Hair', 'Eyes']) bind(name, 'head', 16, 13)
  const braidX = back ? 22 : 9
  const accessories = [
    ['Braid upper', 'braid-root', 'head', braidX - 16, 0, braidX, 13],
    ['Braid end', 'braid-tip', 'braid-root', 0, 4, braidX, 17],
    ['Coat back', 'coat-root', 'torso', 0, 1, 16, 19],
    ['Coat hem', 'coat-hem', 'coat-root', 0, 4, 16, 23],
  ]
  if (options.character === 'orchard-keeper') orchardAxial(drawing, back, options.hairstyle === 'long')
  else for (const [name] of accessories) part(name)
  for (const [name, id, parent, x, y, pivotX, pivotY] of accessories) {
    addBone(id, parent, x, y)
    bind(name, id, pivotX, pivotY)
  }
  bind('Hand prop', 'near-hand', 16, 22)
  const rows = handProps[options.handProp]
  if (rows) stamp('Hand prop', 13, 21, rows)
  else part('Hand prop')
  bind('Sword', 'near-hand', 16, 22)
  stamp('Sword', 13, 20, swordArt)
  drawFieldTools(drawing, bind)
  drawAxialFarm(drawing, bind, back, canUpright, canTipped)
  for (const { name, image } of drawing.parts) rest.set(name, image)
  const legs = ['Far thigh', 'Far shin', 'Far boot', 'Near thigh', 'Near shin', 'Near boot']
  const arms = (side) => [`${side} upper sleeve`, `${side} forearm`, ...(side === 'Near' ? [...farmLayers, 'Hand prop', 'Sword', ...fieldToolLayers] : []), `${side} glove`]
  const head = ['Hood', 'Feather', 'Face', 'Hair', 'Eyes', 'Braid upper', 'Braid end']
  const drawOrder = back
    ? [...legs, ...arms('Far'), ...arms('Near'), 'Water drops', 'Coat back', 'Coat hem', 'Tunic', 'Backpack', 'Basket rim', 'Scarf tail', 'Scarf', ...head]
    : ['Coat back', 'Coat hem', ...legs, 'Backpack', 'Tunic', 'Scarf tail', ...head, 'Scarf', ...arms('Far'), ...arms('Near'), 'Water drops', 'Basket rim']
  const scaled = new Map([...rest].map(([name, image]) => [name, resize(image, 32 * scale, 32 * scale)]))
  const asset = store.add(project, options.name, 'Characters', drawOrder.map((name) => ({
    name, image: scaled.get(name),
  })), {
    source: 'Character template', generator: options, anchor: [0.5, 29 / 32],
    clips: [...['idle', 'walk'].map((tag) => ({ tag, direction, loop: true })), ...axialFarmClips.map((clip) => ({ ...clip, direction }))],
  })
  for (const layer of asset.layers) {
    if (layer.name === 'Backpack') layer.visible = options.backpack
    if (layer.name === 'Feather') layer.visible = options.feather
    if (layer.name === 'Scarf' || layer.name === 'Scarf tail') layer.visible = options.showScarf
  }
  const skeleton = asset.skeleton = { bones, chains,
    bindings: asset.layers.map(({ id: layerId, name }) => ({ layerId, ...bindings.get(name) })) }
  // Eight 95 ms samples move 8 logical pixels per cycle. Counter that
  // travel by one pixel per stance sample, then clear the floor in recovery.
  // Front and rear use opposite travel signs, not just a different costume.
  const walkFeetY = back
    ? [24, 25, 26, 27, 28, 26, 24, 23]
    : [28, 27, 26, 25, 24, 22, 23, 25]
  const armSwing = [0.6, 0, -0.6, -0.75, -0.6, 0, 0.6, 0.75]
  function pose(tag, index, body, duration) {
    const targets = {}
    for (const { side, hip, shoulder } of limbs) {
      const id = side.toLowerCase(), phase = (index + (side === 'Far' ? 4 : 0)) % 8
      const swing = tag === 'walk' ? armSwing[phase] * (back ? -1 : 1) : 0
      targets[id + '-foot'] = [hip, tag === 'walk' ? walkFeetY[phase] : 27]
      targets[id + '-hand'] = [shoulder + (shoulder < 16 ? -1 : 0.5), 24.8 + body + swing]
    }
    const frame = humanoidFrame(skeleton, scale, tag, duration, targets, body, 0, 0, 0, true)
    if (tag === 'walk' && index % 4 === 0) frame.event = index ? 'step_far' : 'step_near'
    return frame
  }
  asset.frames = [
    ...[0, -0.35, -0.55, -0.2].map((body, index) => pose('idle', index, body, [320, 210, 260, 210][index])),
    ...[0, 0.35, 0, -0.45, 0, 0.35, 0, -0.45].map((body, index) => pose('walk', index, body, 95)),
  ]
  appendAxialFarm(asset, store, scaled, scale, limbs, back)
  appendHumanoidActions(asset, scale, direction, limbs, true)
  appendFieldTools(asset, store, scaled, scale, direction, limbs, draw, true)
  if (options.actionPack === 'extended') appendExtendedActions(asset, scale, direction, limbs, true)
  keyModularSecondary(asset)
  return asset
}
