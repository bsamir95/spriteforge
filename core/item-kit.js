import { bitmap, blit, check, color, nearest, resize } from './raster.js'

export const itemKitSubjects = Object.freeze(['lantern', 'potion', 'chest', 'gem', 'rock', 'mushroom'])
export const itemKitFullSubjects = Object.freeze(['potion', 'mushroom', 'chest'])
export const itemKitCamera = Object.freeze({ yaw: 26, pitch: 32, projection: 'orthographic' })
export const itemKitFrontCamera = Object.freeze({ yaw: 0, pitch: 0, projection: 'orthographic' })
export const itemKitCameras = Object.freeze({'Three-quarter':itemKitCamera,Front:itemKitFrontCamera})
export const itemKitPerspective = (camera) => camera?.yaw===0?'Front':'Three-quarter'
const radians = Math.PI / 180
const S = 6.7
const ramp = {
  brass: ['#572f36', '#87513d', '#ac7148', '#ce9662', '#ecc47f', '#f7df9a'],
  ember: ['#ac7148', '#ce9662', '#ecc47f', '#f7df9a', '#fff1be', '#fff9db'],
  wood: ['#302334', '#572f36', '#633b39', '#87513d', '#ac7148', '#ce9662'],
  glass: ['#16343d', '#294e49', '#4e7982', '#81a7a1', '#a5c5b5', '#d2e8ca'],
  crystal: ['#202b50', '#344579', '#366581', '#4e7982', '#81a7a1', '#d2e8ca'],
  stone: ['#302334', '#384c66', '#54566d', '#716071', '#a099a3', '#c0d2b4'],
  moss: ['#294e49', '#4e7556', '#79a161', '#b7c977', '#c0d2b4', '#e9ebd4'],
  red: ['#572f36', '#7c4550', '#993e39', '#ae6259', '#db8c73', '#edaa87'],
  cream: ['#87513d', '#ac7148', '#ce9662', '#ecc47f', '#f7df9a', '#fff9db'],
}
const physicalMaterial=(kind, layer, rampName)=>{
  // A ramp is also an artistic palette. Explicitly handle the places where its
  // name is not the material of the geometry that won the raster depth test.
  if(kind==='potion'){
    if(layer==='Cork')return 'cork'
    if(layer==='Paper label')return 'paper'
    if(layer==='Etched glint')return 'glass'
  }
  if(kind==='gem'&&layer==='Crystals')return 'crystal'
  if(kind==='rock'&&layer==='Lichen')return 'moss'
  if(kind==='mushroom')return 'unassigned'
  return {brass:'metal',glass:'glass',stone:'stone',wood:'wood'}[rampName]??'unassigned'
}
const mix = (a, b, k) => a.map((v, i) => Math.round(v * (1 - k) + b[i] * k))

function plan(emit, recipe, rand) {
  const loft = (rings, material, layer) => {
    const len = rings[0].length
    emit(rings[0], material, layer)
    for (let n = 1; n < rings.length; n++)
      for (let i = 0; i < len; i++) {
        const j = (i + 1) % len
        emit([rings[n - 1][i], rings[n][i], rings[n][j], rings[n - 1][j]], material, layer)
      }
    emit([...rings.at(-1)].reverse(), material, layer)
  }
  const rect = (x, z, y, w, d) => [
    [x - w / 2, y, z - d / 2],
    [x + w / 2, y, z - d / 2],
    [x + w / 2, y, z + d / 2],
    [x - w / 2, y, z + d / 2],
  ]
  const box = (x, z, y, w, d, h, material, layer) =>
    loft([rect(x, z, y, w, d), rect(x, z, y + h, w, d)], material, layer)
  const plates = (x, z, rows, material, layer) =>
    loft(
      rows.map(([y, w, d]) => rect(x, z, y, w, d)),
      material,
      layer,
    )
  const round = (x, z, rows, material, layer, sides = 10, spin = 0) =>
    loft(
      rows.map(([y, w, d]) =>
        Array.from({ length: sides }, (_, i) => {
          const a = (i * Math.PI * 2) / sides + spin
          return [x + Math.cos(a) * w, y, z + Math.sin(a) * d]
        }),
      ),
      material,
      layer,
    )
  const bead = (x, y, z, sz, mat, layer) =>
    round(
      x,
      z,
      [
        [y, sz, sz],
        [y + sz * 0.72, sz, sz],
        [y + sz * 1.25, sz * 0.5, sz * 0.5],
      ],
      mat,
      layer,
      6,
      0.16,
    )
  const c = recipe.kind
  if (c === 'lantern') {
    const h = 1.75 + rand() * 0.25
    plates(
      0,
      0,
      [
        [0, 1.64, 1.35],
        [0.13, 1.72, 1.42],
        [0.29, 1.43, 1.14],
      ],
      'brass',
      'Frame',
    )
    plates(
      0,
      0,
      [
        [0.25, 1.24, 0.95],
        [h, 1.18, 0.89],
      ],
      'glass',
      'Glass',
    )
    for (const x of [-0.61, 0.61])
      for (const z of [-0.48, 0.48]) box(x, z, 0.25, 0.15, 0.14, h - 0.16, 'brass', 'Frame')
    plates(
      0,
      0,
      [
        [h - 0.12, 1.54, 1.24],
        [h + 0.03, 1.72, 1.43],
        [h + 0.32, 0.83, 0.71],
        [h + 0.43, 0.64, 0.56],
      ],
      'brass',
      'Frame',
    )
    for (const x of [-0.3, 0.3]) box(x, 0, h + 0.4, 0.14, 0.24, 0.51, 'wood', 'Handle')
    box(0, 0, h + 0.9, 0.74, 0.24, 0.14, 'brass', 'Handle')
    const x = (rand() - 0.5) * 0.24
    emit(
      [
        [x - 0.29, 0.41, 0.506],
        [x + 0.28, 0.41, 0.506],
        [x + 0.25, 0.9, 0.506],
        [x - 0.27, 0.82, 0.506],
      ],
      'ember',
      'Glow',
      true,
    )
    emit(
      [
        [x - 0.26, 0.85, 0.509],
        [x + 0.26, 0.91, 0.509],
        [x + 0.02, 1.27, 0.509],
      ],
      'ember',
      'Glow',
      true,
    )
    box(-0.38, 0.51, 1.27, 0.09, 0.03, 0.38, 'cream', 'Glint')
  } else if (c === 'chest') {
    const w = 2.04 + rand() * 0.2,
      d = 1.36 + rand() * 0.2
    plates(
      0,
      0,
      [
        [0, w - 0.1, d],
        [0.14, w, d],
        [0.86, w, d],
      ],
      'wood',
      'Wood',
    )
    plates(
      0,
      0,
      [
        [0.83, w + 0.13, d + 0.08],
        [1.02, w + 0.13, d + 0.08],
        [1.33, w - 0.17, d - 0.27],
        [1.48, w - 0.47, d - 0.57],
      ],
      'wood',
      'Lid',
    )
    for (const sign of [-1, 1]) {
      const x = sign * w * 0.32
      box(x, d / 2 + 0.04, 0, 0.18, 0.11, 0.99, 'brass', 'Bands')
      plates(
        x,
        0,
        [
          [0.94, 0.2, d + 0.17],
          [1.06, 0.2, d + 0.16],
          [1.37, 0.19, d - 0.22],
          [1.5, 0.17, d - 0.53],
        ],
        'brass',
        'Bands',
      )
    }
    box(0, d / 2 + 0.11, 0.63, 0.34, 0.17, 0.31, 'brass', 'Latch')
    box(0, d / 2 + 0.217, 0.72, 0.095, 0.029, 0.099, 'wood', 'Latch')
    const gap = 0.35 + rand() * 0.19
    box(0, d / 2 + 0.003, gap, w - 0.23, 0.019, 0.034, 'brass', 'Grain')
  } else if (c === 'potion') {
    const w = 0.71 + rand() * 0.14
    round(
      0,
      0,
      [
        [0, w * 0.66, w * 0.56],
        [0.11, w * 0.88, w * 0.71],
        [0.28, w, w * 0.79],
        [1.14, w * 0.93, w * 0.72],
        [1.63, 0.3, 0.28],
        [1.99, 0.25, 0.21],
      ],
      'glass',
      'Bottle',
      10,
      0.16,
    )
    round(
      0,
      0,
      [
        [1.86, 0.33, 0.29],
        [2.01, 0.33, 0.29],
        [2.06, 0.27, 0.24],
      ],
      'glass',
      'Rim',
      12,
    )
    round(
      0,
      0,
      [
        [2.02, 0.23, 0.2],
        [2.28, 0.27, 0.235],
        [2.36, 0.235, 0.21],
      ],
      'brass',
      'Cork',
      10,
    )
    const high = 0.78 + rand() * 0.26
    box(0.09, w * 0.72, 0.54, 0.65, 0.057, high - 0.47, 'cream', 'Paper label')
    bead(-0.22, high + 0.18, w * 0.74, 0.08, 'cream', 'Etched glint')
    if (rand() > 0.42) bead(-0.32, high + 0.35, w * 0.69, 0.054, 'cream', 'Etched glint')
    box(0.14, w * 0.77, 0.61, 0.2, 0.019, 0.11, 'red', 'Seal')
  } else if (c === 'gem') {
    const crystal = (x, z, w, h, t, spin) =>
      round(
        x,
        z,
        [
          [0, w * 0.74, w * 0.67],
          [h * 0.33, w, w * 0.84],
          [h * 0.79, w * 0.86, w * 0.73],
          [h, 0.028, 0.024],
        ],
        t,
        'Crystals',
        5,
        spin,
      )
    crystal(-0.32, -0.02, 0.52, 1.87 + rand() * 0.64, 'crystal', 0.23 + rand() * 0.44)
    crystal(0.53, -0.27, 0.38, 1.22 + rand() * 0.49, 'crystal', -0.2)
    crystal(0.43, 0.37, 0.4, 0.81 + rand() * 0.43, 'moss', 0.22)
    crystal(-0.76, 0.38, 0.31, 0.79 + rand() * 0.25, 'crystal', 0.47)
    bead(-0.68, 0.02, 0.66, 0.23, 'stone', 'Foot')
  } else if (c === 'rock') {
    const stone = (x, z, w, h, angle) =>
      round(
        x,
        z,
        [
          [0, w * 0.87, w * 0.72],
          [h * 0.48, w, w * 0.9],
          [h, w * 0.62, w * 0.49],
        ],
        'stone',
        'Stone',
        5,
        angle,
      )
    const h = 0.91 + rand() * 0.35
    stone(-0.26, -0.13, 1.01, h, rand() * 0.56)
    stone(0.61, 0.34, 0.6, 0.53 + rand() * 0.21, 0.41)
    stone(-0.61, 0.6, 0.4, 0.36 + rand() * 0.17, 0.74)
    for (let i = 0; i < 3; i++) {
      const x = -0.6 + rand() * 0.61,
        z = -0.32 + rand() * 0.42
      round(
        x,
        z,
        [
          [h + 0.016, 0.19, 0.16],
          [h + 0.034, 0.22, 0.18],
        ],
        'moss',
        'Lichen',
        6,
        0.2 + i,
      )
    }
  } else if (c === 'mushroom') {
    const cluster = (x, z, h, w, mat) => {
      round(
        x,
        z,
        [
          [0, w * 0.28, w * 0.25],
          [h * 0.18, w * 0.22, w * 0.21],
          [h * 0.7, w * 0.19, w * 0.18],
        ],
        'cream',
        'Stems',
        8,
        0.2,
      )
      round(
        x,
        z,
        [
          [h * 0.64, w * 0.67, w * 0.59],
          [h * 0.72, w, w * 0.86],
          [h * 0.81, w * 0.93, w * 0.8],
          [h * 0.99, w * 0.36, w * 0.32],
          [h * 1.02, w * 0.05, w * 0.05],
        ],
        mat,
        'Caps',
        12,
        0.17,
      )
      bead(x + w * 0.2, h * 0.94, z + w * 0.2, w * 0.12, 'cream', 'Spots')
      bead(x - w * 0.38, h * 0.88, z + w * 0.23, w * 0.1, 'cream', 'Spots')
    }
    cluster(-0.26, -0.21, 1.94 + rand() * 0.31, 0.81, 'red')
    cluster(0.66, 0.4, 1.01 + rand() * 0.35, 0.53, 'red')
    cluster(-0.68, 0.65, 0.7 + rand() * 0.24, 0.33, 'brass')
  }
}

export function renderItemKit(recipe, profile = {}) {
  check(
    itemKitSubjects.includes(recipe.kind) &&
      recipe.style === 'pixel' &&
      recipe.revision === 2 &&
      recipe.width === recipe.height &&
      [32, 64].includes(recipe.width) &&
      recipe.resolution === 32,
    'Item Kit requires a supported subject, pixel style, revision 2, 32 or 64 square canvas and resolution 32',
  )
  check(recipe.framing === undefined || (recipe.framing === 'full' && itemKitFullSubjects.includes(recipe.kind)),
    'Full framing is only available for Item Kit potion, mushroom and chest')
  let state = (recipe.seed ^ 0x197ae2bd) >>> 0
  const rand = () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0
    return state / 4294967296
  }
  // Constant per-subject proportions; seed variation never moves or fits the camera.
  const form = {
    lantern: [1.12, 1.07, 1.06],
    potion: [1.29, 1.18, 1.19],
    chest: [1, 1, 1],
    gem: [1.19, 1.25, 1.12],
    rock: [1.35, 1.18, 1.18],
    mushroom: [1.23, 1.19, 1.14],
  }[recipe.kind]
  const stretch = [0.92 + rand() * 0.16, 0.94 + rand() * 0.1, 0.91 + rand() * 0.18].map(
    (n, i) => n * form[i],
  )
  if (recipe.framing === 'full') {
    stretch[0] *= 1.26
    stretch[1] *= 1.16
    stretch[2] *= 1.26
  }
  const renderLayer = new Map()
  const z = new Float64Array(1024).fill(-Infinity),
    shade = new Array(1024), declarations = new Map()
  const match = profile.locked ? nearest(profile.palette) : (a) => a
  const ink = match(color(profile.outlineColor || '#302334'))
  const right = recipe.light === 'right' || (!recipe.light && /right/i.test(profile.lighting || ''))
  const light = [right ? 0.84 : -0.84, 1.05, 0.44]
  const camera=recipe.camera??itemKitCamera
  const cx = Math.cos(camera.yaw * radians), sx = Math.sin(camera.yaw * radians)
  const cy = Math.cos(camera.pitch * radians), sy = Math.sin(camera.pitch * radians)
  const project = (p) => {
    const d = sx * p[0] + cx * p[2]
    return [16 + S * (cx * p[0] - sx * p[2]), 25 + S * (sy * d - cy * p[1]), cy * d + sy * p[1]]
  }
  const edge = (a, b, x, y) => (x - a[0]) * (b[1] - a[1]) - (y - a[1]) * (b[0] - a[0])
  const emit = (face, mat, layer, bright = false) => {
    const pts = face.map((p) => p.map((v, i) => v * stretch[i]))
    const [a, b, c] = pts,
      u = b.map((v, i) => v - a[i]),
      v = c.map((n, i) => n - a[i])
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]
    const l = Math.hypot(...n)
    if (l < 1e-8) return
    const lambert = n.reduce((s, x, i) => s + x * light[i], 0) / l / Math.hypot(...light)
    const tone = bright ? 5 : Math.max(0, Math.min(5, Math.round(2.2 + 2.85 * lambert)))
    let rgba = color(ramp[mat][tone])
    if (recipe.accent && (mat === 'glass' || mat === 'red' || mat === 'crystal'))
      rgba = mix(rgba, color(recipe.accent), 0.33)
    rgba = match(rgba)
    if (!renderLayer.has(layer)) renderLayer.set(layer, bitmap(32, 32))
    const material=physicalMaterial(recipe.kind,layer,mat)
    const projected = pts.map(project)
    for (let i = 1; i < projected.length - 1; i++) {
      const [a, b, c] = [projected[0], projected[i], projected[i + 1]]
      const den = edge(a, b, c[0], c[1])
      if (Math.abs(den) < 1e-8) continue
      for (
        let y = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
        y <= Math.min(31, Math.ceil(Math.max(a[1], b[1], c[1])));
        y++
      )
        for (
          let x = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
          x <= Math.min(31, Math.ceil(Math.max(a[0], b[0], c[0])));
          x++
        ) {
          const pa = edge(b, c, x + 0.5, y + 0.5) / den,
            pb = edge(c, a, x + 0.5, y + 0.5) / den,
            pc = 1 - pa - pb
          if (Math.min(pa, pb, pc) < -1e-7) continue
          const depth = pa * a[2] + pb * b[2] + pc * c[2],
            at = y * 32 + x
          if (depth <= z[at] + 1e-7) continue
          z[at] = depth
          shade[at] = [layer, rgba, material]
        }
    }
  }
  plan(emit, recipe, rand)
  check(
    !shade.some((ink, i) => ink && (i % 32 < 1 || i % 32 >= 31 || i < 32 || i >= 992)),
    'Projected art touches the safety margin',
  )
  const parts = [],
    outline = bitmap(32, 32)
  if (recipe.shadow) {
    const shadow = bitmap(32, 32),
      dir = right ? -1 : 1
    const shadowInk = match(color('#384c66'))
    for (let y = 23; y < 31; y++)
      for (let x = 4; x < 28; x++) {
        const d = ((x - 16 - 2 * dir) / 9) ** 2 + ((y - 27) / 2.5) ** 2
        if (d < 0.5 || (d < 1 && ((x + y) & 1) === 0)) shadow.data.set(shadowInk, (y * 32 + x) * 4)
      }
    parts.push({ name: 'Ground shadow', image: shadow, material:'unassigned' })
  }
  for (let y = 1; y < 31; y++)
    for (let x = 1; x < 31; x++) {
      const i = y * 32 + x
      if (shade[i]) {
        const [layer, rgba, material] = shade[i]
        renderLayer.get(layer).data.set(rgba, i * 4)
        if(!declarations.has(layer)) declarations.set(layer,new Set())
        declarations.get(layer).add(material)
      } else if ([i - 1, i + 1, i - 32, i + 32].some((a) => shade[a])) outline.data.set(ink, i * 4)
    }
  parts.push({ name: 'Outline', image: outline, material:'unassigned' })
  for (const [name, image] of renderLayer)
    if (image.data.some((n, i) => i % 4 === 3 && n)) {
      const kinds=declarations.get(name)
      parts.push({name,image,material:kinds.size===1?[...kinds][0]:'mixed'})
    }
  for (const part of parts) part.image = resize(part.image, recipe.width, recipe.height)
  const image = bitmap(recipe.width, recipe.height)
  for (const part of parts) blit(image, part.image)
  return { image, parts, svg: null }
}
