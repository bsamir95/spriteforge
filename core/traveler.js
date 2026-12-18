import { bitmap, color, adjust, set, line, resize, nearest } from './raster.js'
import { axialPose } from './traveler-axial.js'
import { buildTravelerSkeleton } from './traveler-skeleton.js'
import { mirrorSkeletonAsset } from './mirror-skeleton.js'
import { buildAxialSkeleton } from './traveler-axial-skeleton.js'

// Coordinates are on the native 32 px grid. Each row gives the ankle position
// relative to the hip, lift above the ground, and the forward bend of the knee.
// The far leg follows the same cycle half a stride later.
const steps = {
  walk: [
    [5, 0, 0],
    [3, 0, 1],
    [0, 0, 0],
    [-3, 0, 0],
    [-5, 0, 0],
    [-3, 2, 1],
    [0, 3, 2],
    [3, 1, 1],
  ],
  run: [
    [6, 1, 1],
    [4, 0, 2],
    [0, 0, 1],
    [-4, 0, 0],
    [-7, 1, 0],
    [-6, 4, 1],
    [-3, 5, 3],
    [2, 3, 3],
  ],
}
const rise = {
  still: [0],
  idle: [0, 0, -1, -1, -1, 0, 0, 0],
  walk: [0, 1, 0, -1, 0, 1, 0, -1],
  run: [-1, 0, 1, 0, -1, 0, 1, 0],
  water: [0, -1, 0, 1, 0, 0],
}
const timing = {
  still: [125],
  idle: [320, 200, 180, 260, 180, 190, 80, 220],
  walk: [95],
  run: [65],
  water: [220, 140, 150, 150, 150, 200],
}
const wateringHands = [[20, 22], [21, 17], [22, 19], [22, 19], [22, 20], [20, 22]]
const canUpright = ['.ddd.....', 'd...d..d.', 'ddddd.dd.', 'dZZydZd..', 'dZZyZdd..', '.dddd....']
const canTipped = ['.ddd.....', 'd...d....', 'ddddd....', 'dZZyZdd..', '.dZZyZZd.', '..ddddddd']
const drops = [
  [[28, 23], [30, 24], [29, 26]],
  [[29, 24], [28, 26], [30, 27]],
  [[28, 25], [30, 27], [29, 29]],
]

function palette(o, style) {
  const shade = (ink, delta) => adjust(color(ink), { brightness: delta })
  const inks = {
    d: '#241c32',
    h: '#54303a',
    b: '#895039',
    u: '#bc7447',
    H: shade(o.hair, -53),
    B: o.hair,
    U: shade(o.hair, 51),
    w: '#fff5de',
    g: '#ffce58',
    p: '#462e47',
    v: '#64506a',
    j: '#f07f60',
    t: o.hood,
    c: shade(o.hood, -32),
    i: shade(o.hood, 51),
    l: shade(o.hood, 101),
    T: o.outfit || o.hood,
    C: shade(o.outfit || o.hood, -32),
    I: shade(o.outfit || o.hood, 51),
    r: o.scarf,
    f: shade(o.scarf, -51),
    o: shade(o.scarf, 57),
    a: o.skin,
    s: shade(o.skin, -46),
    k: shade(o.skin, 30),
    Z: '#6c8493',
    y: '#a9bdc4',
    W: '#6bc5ea',
    G: '#78a354',
    F: '#456944',
    Q: '#9b4566',
    q: '#da7885',
  }
  const match = style.locked ? nearest(style.palette) : (c) => c
  return Object.fromEntries(
    Object.entries(inks).map(([key, ink]) => [key, match(typeof ink === 'string' ? color(ink) : ink)]),
  )
}

function drawing(inks, left = false, centeredGrip = false) {
  const parts = []
  // Shared rigid parts use timeline offsets. Only changing silhouettes need cels.
  function part(name, dx = 0, dy = 0) {
    const image = bitmap(32, 32)
    const gripShift = left && centeredGrip && ['Near glove', 'Watering can'].includes(name) ? 1 : 0
    // The can inherits the glove's one-pixel offset in the combined directional set.
    parts.push({ name, image, x: left ? -dx - (name === 'Near glove' ? gripShift : 0) : dx, y: dy })
    return (x, y, ink) => set(image, left ? 31 - x + gripShift : x, y, inks[ink])
  }
  function stamp(name, x, y, rows, dx = 0, dy = 0) {
    const dot = part(name, dx, dy)
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) if (row[i] !== '.') dot(x + i, y + j, row[i])
    })
  }
  function limb(name, points, fill, light, thickness = 2) {
    const dot = part(name)
    for (const radius of [thickness, thickness - 1]) {
      for (let i = 1; i < points.length; i++) {
        line(...points[i - 1], ...points[i], (x, y) => {
          for (let v = -radius; v <= radius; v++)
            for (let u = -radius; u <= radius; u++)
              if (Math.abs(u) + Math.abs(v) <= radius + 1)
                dot(x + u, y + v, radius === thickness ? 'd' : u === -1 ? light : fill)
        })
      }
    }
  }
  return { parts, part, stamp, limb }
}

function profilePose(motion, frame, dy, hairstyle, withWater, { part, stamp, limb }) {
  const moving = !!steps[motion]
  const running = motion === 'run'
  const lean = running ? 2 : 0
  const waterHand = motion === 'water' ? wateringHands[frame] : null
  function leg(far) {
    const [reach, lift, bend] = moving ? steps[motion][(frame + (far ? 4 : 0)) % 8] : [far ? 3 : -2, 0, 0]
    const side = far ? 'Far' : 'Near'
    const knee = [16 + Math.round(reach / 2) + bend, 24 + Math.min(0, dy) - Math.floor(lift / 2)]
    limb(side + ' leg', [[far ? 17 : 15, 22 + dy], knee, [16 + reach, 26 - lift]], far ? 'p' : 'v', 'p')
    stamp(
      side + ' boot',
      14,
      25,
      far ? ['dhhhd.', 'dhhhhd', 'dhbbhd', '.dddd.'] : ['duuud.', 'dhgbdd', 'dbuuud', '.dddd.'],
      reach,
      -lift,
    )
  }
  function arm(far) {
    const side = far ? 'Far' : 'Near'
    const shoulder = (far ? 19 : 13) + lean
    const swing = moving ? -steps[motion][(frame + (far ? 4 : 0)) % 8][0] : 0
    const reach = !far && waterHand
    const handX = reach ? waterHand[0] : shoulder + swing + (running ? 1 : 0)
    const handY = reach ? waterHand[1] : 22 + dy - Math.round(Math.abs(swing) * (running ? 0.45 : 0.24))
    const elbow = reach
      ? [17, 22 + dy]
      : [shoulder + Math.round(swing * 0.55) - 1, Math.min(21 + dy, handY + 1)]
    limb(side + ' arm', [[shoulder, 18 + dy], elbow, [handX, handY - 1]], far ? 'C' : 'T', far ? 'T' : 'I')
    stamp(
      side + ' glove',
      14,
      21,
      ['.ddd.', far ? 'dbhhd' : 'dubbd', 'dhhhd', '.ddd.'],
      handX - 16,
      handY - 22,
    )
  }

  const tail = part('Scarf tail')
  const length = running ? 12 : 10
  for (let i = 0; i <= length; i++) {
    const wave = Math.sin((frame * Math.PI) / 4 - i * 0.48)
    const y = 16 + dy + Math.round(i * (moving ? -0.25 : 0.12) + (wave * i) / (moving ? 6 : 4))
    const x = 12 + lean - i
    for (const [j, ink] of [...'dorfd'].entries()) if (i !== length || j < 3) tail(x, y + j, ink)
  }
  leg(true)
  arm(true)
  leg(false)
  stamp(
    'Backpack',
    6,
    16,
    ['.ddddd.', 'duuuubd', 'dbhbhhd', 'dhghhhd', 'dbuubhd', 'dbbbhhd', 'dhhhhhd', '.ddddd.'],
    lean,
    dy,
  )
  stamp(
    'Tunic',
    10,
    16,
    [
      '..dddddddd.',
      '.dCTITTTTCd',
      '.dCTITTgTCd',
      '.dCTITTTTCd',
      '.dChhhghhhd',
      '.dCbubgbbhd',
      'dCTITTTTTCd',
      'dCCCCCCCCCd',
      '.ddddddddd.',
    ],
    running ? 1 : 0,
    dy,
  )
  stamp(
    'Hood',
    7,
    2,
    [
      '.......dddd.......',
      '.....ddillidd.....',
      '...ddiittittdd....',
      '..ditttttttttdd...',
      '.dittittttttttdd..',
      '.dittcccccccccttd.',
      'dittccddddddddcttd',
      'dttccdhhhhhhhhddcd',
      'dtccdhhhhhhhhhhhdd',
      'dtccdhhhhhhhhhhhhd',
      'dcccdhhhhhhhhhhhhd',
      'dcccdhhhhhhhhhhhhd',
      '.dccdhhhhhhhhhhhd.',
      '.dcccdhhhhhhhhhhd.',
      '..dddddddddddddd..',
    ],
    lean,
    dy,
  )
  stamp(
    'Feather',
    6,
    4,
    ['ddd....', 'dwgdd..', 'dggugd.', '.duggd.', '..dudd.', '...dgd.', '....dd.'],
    lean,
    dy,
  )
  stamp(
    'Face',
    13,
    10,
    ['.sssssssss.', 'ssaaaaakkas', 'saakkkkkkaa', 'saakkkkkkaa', 'ssjaaaaajas', '.ssaaaaaas.', '..sssssss..'],
    lean,
    dy,
  )
  stamp(
    'Hair',
    12,
    9,
    [
      '..BBBBUBBBHH',
      '.HUBBBBHHBHH',
      'HBUBHHB..HH.',
      'HBBH..H.....',
      'HBH.........',
      '.H..........',
      ...(hairstyle === 'long' ? ['.HBH........', '.HBBH.......', '..HH........'] : []),
    ],
    lean,
    dy,
  )
  stamp(
    'Eyes',
    17,
    12,
    motion === 'idle' && frame === 6 ? ['.......', 'dd...dd', '.......'] : ['dd...dd', 'wd...wd', 'dd...dd'],
    lean,
    dy,
  )
  if (withWater) {
    if (waterHand) stamp('Watering can', 16, 21, drops[frame - 2] ? canTipped : canUpright)
    else part('Watering can')
  }
  arm(false)
  if (withWater) {
    const dot = part('Water drops')
    if (waterHand) for (const [x, y] of drops[frame - 2] ?? []) dot(x, y, 'W')
  }
  stamp(
    'Scarf',
    10,
    16,
    ['.ddddddddddd.', 'drooorroooord', 'dorrdgrrrfffd', '.dfgdffffddd.', '..dd.d.......'],
    lean,
    dy,
  )
}

export function buildTraveler(project, store, options) {
  const inks = palette(options, project.style)
  const { scale, motion, facing } = options
  if (['rig-study', 'tool-study', 'farm-study', 'modular-study'].includes(motion)) {
    const rest = drawing(inks)
    if (motion === 'modular-study' && ['up', 'down'].includes(facing)) {
      axialPose('still', 0, 0, facing === 'up', options.hairstyle, false, rest)
      return buildAxialSkeleton(project, store, options, rest.parts, () => drawing(inks), canUpright, canTipped)
    }
    profilePose('still', 0, 0, options.hairstyle, true, rest)
    const asset = buildTravelerSkeleton(project, store, options, rest.parts, () => drawing(inks), canUpright, canTipped)
    if (facing === 'left') mirrorSkeletonAsset(asset, store)
    return asset
  }
  const size = scale * 32
  const actions = { set: ['idle', 'walk', 'run'], farming: ['idle', 'walk', 'water'] }[motion] ?? [motion]
  const directions = facing === 'all' ? ['down', 'left', 'right', 'up'] : [facing]
  const tracks = directions.flatMap((direction) =>
    actions.map((action) => ({
      action,
      direction,
      tag: facing === 'all' ? action + '-' + direction : action,
      loop: action !== 'water',
    })),
  )
  const withWater = actions.includes('water')
  function draw({ action, direction }, index) {
    const tools = drawing(inks, direction === 'left', facing === 'all')
    const dy = rise[action][index]
    if (direction === 'up' || direction === 'down')
      axialPose(action, index, dy, direction === 'up', options.hairstyle, withWater, tools)
    else profilePose(action, index, dy, options.hairstyle, withWater, tools)
    return tools.parts.map((part) => ({
      ...part,
      image: resize(part.image, size, size),
    }))
  }
  const base = draw(tracks[0], 0)
  const asset = store.add(project, options.name, 'Characters', base, {
    source: 'Character template',
    generator: options,
    anchor: [0.5, 29 / 32],
    clips: tracks.map(({ tag, direction, loop }) => ({ tag, direction, loop })),
  })
  for (const layer of asset.layers) {
    if (layer.name === 'Backpack') layer.visible = options.backpack
    if (layer.name === 'Feather') layer.visible = options.feather
    if (layer.name === 'Scarf' || layer.name === 'Scarf tail') layer.visible = options.showScarf
  }
  const byName = new Map(asset.layers.map((layer) => [layer.name, layer]))
  const can = byName.get('Watering can')
  const glove = byName.get('Near glove')
  if (withWater) {
    const hand = [(facing === 'left' ? 15 : 16) * scale, 22 * scale]
    can.attachment = { parentId: glove.id, socket: hand, grip: [...hand] }
  }
  asset.frames = tracks.flatMap((track) =>
    rise[track.action].map((_, index) => {
      const { action, direction, tag } = track
      const overrides = {}
      const parts = index === 0 && track === tracks[0] ? base : draw(track, index)
      const order = parts.map(({ name, image, x, y }) => {
        const layer = byName.get(name)
        const pixels = store.put(image)
        const offset = {}
        if (pixels !== layer.pixels) offset.pixels = pixels
        if (x) offset.x = x * scale
        if (y) offset.y = y * scale
        if (Object.keys(offset).length) overrides[layer.id] = offset
        return layer.id
      })
      const frame = { tag, duration: timing[action][index] ?? timing[action][0], overrides }
      // A contact event marks the first grounded frame of each step.
      if (steps[action] && index % 4 === (action === 'run' ? 1 : 0))
        frame.event = index < 4 ? 'step_near' : 'step_far'
      if (action === 'water') {
        if (index === 2) frame.event = 'pour'
        if (drops[index - 2] && direction !== 'up') {
          order.splice(order.indexOf(can.id), 1)
          order.splice(order.indexOf(glove.id) + 1, 0, can.id)
        }
      }
      if (order.some((id, i) => id !== asset.layers[i].id)) frame.layerOrder = order
      return frame
    }),
  )
  return asset
}
