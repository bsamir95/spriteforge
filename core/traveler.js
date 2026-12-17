import { bitmap, color, adjust, set, line, resize, nearest } from './raster.js'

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
}
const timing = { still: [125], idle: [320, 200, 180, 260, 180, 190, 80, 220], walk: [95], run: [65] }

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
  }
  const match = style.locked ? nearest(style.palette) : (c) => c
  return Object.fromEntries(
    Object.entries(inks).map(([key, ink]) => [key, match(typeof ink === 'string' ? color(ink) : ink)]),
  )
}

function pose(motion, frame, inks, left, hairstyle) {
  const moving = !!steps[motion]
  const running = motion === 'run'
  const dy = rise[motion][frame]
  const lean = running ? 2 : 0
  const parts = []
  // Shared rigid parts use timeline offsets. Only changing silhouettes need cels.
  function part(name, dx = 0, dy = 0) {
    const image = bitmap(32, 32)
    parts.push({ name, image, x: left ? -dx : dx, y: dy })
    return (x, y, ink) => set(image, left ? 31 - x : x, y, inks[ink])
  }
  function stamp(name, x, y, rows, dx = 0, dy = 0) {
    const dot = part(name, dx, dy)
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) if (row[i] !== '.') dot(x + i, y + j, row[i])
    })
  }
  function limb(name, points, fill, light) {
    const dot = part(name)
    for (const radius of [2, 1]) {
      for (let i = 1; i < points.length; i++) {
        line(...points[i - 1], ...points[i], (x, y) => {
          for (let v = -radius; v <= radius; v++)
            for (let u = -radius; u <= radius; u++)
              if (Math.abs(u) + Math.abs(v) <= radius + 1)
                dot(x + u, y + v, radius === 2 ? 'd' : u === -1 ? light : fill)
        })
      }
    }
  }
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
    const handX = shoulder + swing + (running ? 1 : 0)
    const handY = 22 + dy - Math.round(Math.abs(swing) * (running ? 0.45 : 0.24))
    const elbow = [shoulder + Math.round(swing * 0.55) - 1, Math.min(21 + dy, handY + 1)]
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
  arm(false)
  stamp(
    'Scarf',
    10,
    16,
    ['.ddddddddddd.', 'drooorroooord', 'dorrdgrrrfffd', '.dfgdffffddd.', '..dd.d.......'],
    lean,
    dy,
  )
  return parts
}

export function buildTraveler(project, store, options) {
  const inks = palette(options, project.style)
  const { scale, motion, facing } = options
  const size = scale * 32
  const clips = motion === 'set' ? ['idle', 'walk', 'run'] : [motion]
  const draw = (clip, i) =>
    pose(clip, i, inks, facing === 'left', options.hairstyle).map((part) => ({
      ...part,
      image: resize(part.image, size, size),
    }))
  const base = draw(clips[0], 0)
  const asset = store.add(project, options.name, 'Characters', base, {
    source: 'Character template',
    generator: options,
    anchor: [0.5, 29 / 32],
  })
  for (const layer of asset.layers) {
    if (layer.name === 'Backpack') layer.visible = options.backpack
    if (layer.name === 'Feather') layer.visible = options.feather
    if (layer.name === 'Scarf' || layer.name === 'Scarf tail') layer.visible = options.showScarf
  }
  asset.frames = clips.flatMap((clip) =>
    rise[clip].map((_, index) => {
      const overrides = {}
      const parts = index === 0 && clip === clips[0] ? base : draw(clip, index)
      parts.forEach(({ image, x, y }, i) => {
        const layer = asset.layers[i]
        const pixels = store.put(image)
        const offset = {}
        if (pixels !== layer.pixels) offset.pixels = pixels
        if (x) offset.x = x * scale
        if (y) offset.y = y * scale
        if (Object.keys(offset).length) overrides[layer.id] = offset
      })
      const frame = { tag: clip, duration: timing[clip][index] ?? timing[clip][0], overrides }
      // A contact event marks the first grounded frame of each step.
      if (steps[clip] && index % 4 === (clip === 'run' ? 1 : 0))
        frame.event = index < 4 ? 'step_near' : 'step_far'
      return frame
    }),
  )
  return asset
}
