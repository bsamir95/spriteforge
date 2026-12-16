import { readFileSync } from 'node:fs'
import {
  bitmap,
  decode,
  resize,
  region,
  map,
  inPolygon,
  adjust,
  clamp,
  get,
  set,
  color,
  nearest,
} from './raster.js'

export const swatches = (
  '221e32 44344e 65546b 897786 ab98a0 ccbcb8 e7ddd0 fff8e8 ' +
  '602734 993e39 c64a35 e96b36 f99b45 f7c453 fbe283 fff3b0 ' +
  '102f34 1d5040 317148 519142 79ae45 a3c94e cde35d edf68a ' +
  '202b50 344579 4466ab 518ed1 64bdeb 74d7d4 a1ebdc d6faf0 ' +
  '392444 624272 90549f c081c9 e99bc4 f2798a c35463 823848'
)
  .split(' ')
  .map((c) => '#' + c)
export const categories = [
  'Architecture',
  'Nature',
  'Props',
  'Terrain',
  'Effects',
  'Characters',
  'Farming',
  'Interiors',
  'Items',
  'UI',
  'Environments',
]
export function newProject(id, name) {
  return {
    id,
    name,
    assets: {},
    categories: [...categories],
    style: {
      id: 'main',
      name: 'Woodland',
      version: 1,
      primary: 'Detailed pixel art',
      secondary: 'Rustic',
      atmosphere: 'Cozy',
      perspective: 'Three-quarter',
      palette: [...swatches],
      locked: false,
      tileSize: 16,
      pixelScale: 1,
      worldScale: 32,
      lighting: 'Upper left',
      shadow: 'Lower right',
      outline: 1,
      outlineColor: '#221e32',
      shading: 'Clustered',
      references: [],
      masters: [],
      constraints: [],
      forbidden: [],
      materials: {},
      notes: '',
    },
  }
}
export const library = [
  ['cottage', 'Forest Cottage', 'Architecture', -1],
  ['oak', 'Oak Tree', 'Nature', 0],
  ['well', 'Stone Well', 'Architecture', 1],
  ['rock', 'Mossy Rocks', 'Nature', 2],
  ['campfire', 'Campfire', 'Effects', 3],
  ['sign', 'Wooden Sign', 'Props', 4],
  ['mushroom', 'Mushrooms', 'Nature', 5],
  ['pine', 'Pine Tree', 'Nature', 6],
  ['chest', 'Treasure Chest', 'Props', 7],
  ['barrel', 'Oak Barrel', 'Props', 8],
]
const originals = new Map()
function original(hero) {
  let name = hero ? 'cottage' : 'woodland'
  if (!originals.has(name))
    originals.set(name, decode(readFileSync(new URL('../sample/' + name + '.png', import.meta.url))))
  return originals.get(name)
}
export function sample(kind, w, h) {
  const idx = library.find((item) => item[0] === kind)[3],
    hero = idx < 0
  let src = original(hero)
  if (!hero) src = region(src, 418 * (idx % 3), 418 * Math.floor(idx / 3), 418, 418)
  const scale = Math.min(w / src.w, h / src.h) * (hero ? 0.88 : 0.94)
  let iw = Math.max(1, Math.round(src.w * scale)),
    ih = Math.max(1, Math.round(src.h * scale))
  const pixels = map(resize(src, iw, ih), (c) => (c[3] >= 145 ? [...c.slice(0, 3), 255] : null))
  const out = () => bitmap(w, h)
  const parts = hero
    ? ['Ground', 'Trees', 'Cottage', 'Roof', 'Foliage', 'Lights']
    : idx === 3
      ? ['Fire pit', 'Flames']
      : idx === 0 || idx === 6
        ? ['Trunk', 'Canopy']
        : ['Base', 'Details']
  let layers = parts.map((name) => ({ name, image: out() }))
  const roof = [
    [0.08, 0.61],
    [0.18, 0.45],
    [0.2, 0.2],
    [0.27, 0.2],
    [0.27, 0.28],
    [0.5, 0.11],
    [0.68, 0],
    [0.91, 0.62],
    [0.84, 0.62],
    [0.65, 0.17],
    [0.46, 0.65],
    [0.25, 0.62],
  ]
  const awning = [
    [0.45, 0.65],
    [0.52, 0.47],
    [0.72, 0.46],
    [0.815, 0.64],
    [0.67, 0.55],
    [0.535, 0.65],
  ]
  for (let v = 0; v < ih; v++)
    for (let u = 0; u < iw; u++) {
      let c = get(pixels, u, v),
        [r, g, b, a] = c
      if (!a) continue
      let x = u / iw,
        y = v / ih,
        k = 0
      if (hero) {
        let light =
          (x > 0.27 && x < 0.42 && y > 0.61 && y < 0.76) ||
          (x > 0.6 && x < 0.67 && y > 0.305 && y < 0.41) ||
          (x > 0.303 && x < 0.331 && y > 0.39 && y < 0.46) ||
          (x > 0.735 && x < 0.78 && y > 0.61 && y < 0.69)
        let green = g > r * 0.85 && g > b * 1.05
        if (light && r > 170 && g > 85 && b < 120) k = 5
        else if (y > 0.845 + 0.03 * Math.sin(12 * x)) k = 0
        else if (
          (x < 0.19 && y < 0.44) ||
          (x < 0.106 && y < 0.6) ||
          (x < 0.46 && y < 0.375 - x * 0.35 && !(x > 0.19 && x < 0.27 && y > 0.19)) ||
          (x > 0.71 && y < x * 1.5 - 0.8 && x > 0.755)
        )
          k = 1
        else if (green || (x < 0.17 && y > 0.63) || (x > 0.81 && y > 0.65)) k = 4
        else if (inPolygon(roof, x, y) || inPolygon(awning, x, y)) k = 3
        else k = 2
      } else if (idx === 3) k = +(y < 0.6 || (y < 0.76 && r > 195 && b < 105))
      else if (idx === 0 || idx === 6) k = +(y < 0.46 || g > r * 0.9)
      else k = +(r + g + b > 470)
      set(layers[k].image, u + Math.floor((w - iw) / 2), v + Math.floor((h - ih) / 2), c)
    }
  return layers
}
export function random(seed) {
  let n = seed | 0
  return () => {
    n = (Math.imul(1664525, n) + 1013904223) | 0
    return (n >>> 0) / 4294967296
  }
}
export const materials = {
  grass: ['#477438', '#639440', '#79a94a', '#98bf56'],
  soil: ['#92533c', '#ac6c48', '#bb8157', '#d69c6b'],
  water: ['#215988', '#277ea5', '#3da4c1', '#7cd4df'],
  stone: ['#46415a', '#57536a', '#77768a', '#aca1a2'],
  wood: ['#704334', '#965331', '#b67446', '#cc8b52'],
  sand: ['#cb915f', '#dfae74', '#edc687', '#f9dc9b'],
  snow: ['#a1b8db', '#bacedf', '#d9e6ef', '#f3f7ff'],
  ice: ['#4a719d', '#7daed5', '#afdff4', '#e0fcff'],
  metal: ['#374058', '#697990', '#9eacb9', '#e0eaf4'],
  glass: ['#325069', '#5996aa', '#80c3cc', '#e6ffff'],
  fabric: ['#49315b', '#77467b', '#a1598d', '#bf7b9c'],
  leather: ['#532e2a', '#844733', '#a76342', '#c9835b'],
  ceramic: ['#204563', '#30849c', '#54b3b5', '#cdede1'],
  leaves: ['#133c34', '#22583b', '#4c9446', '#93c651'],
  bark: ['#301b26', '#542f2b', '#754135', '#a46240'],
  mud: ['#422c29', '#5d3932', '#7e5140', '#a4765a'],
  marble: ['#465366', '#8b9ca3', '#c5caca', '#e7e5da'],
  brick: ['#6c3d44', '#a84e3e', '#c5674a', '#de8c60'],
}
export function texture(type, w, h, seed = 1, style = {}) {
  const rand = random(seed),
    colors = (style.materials?.[type] || materials[type]).map(color)
  let b = bitmap(w, h)
  const phase = rand() * Math.PI * 2 + (seed % 127) * 0.77
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let vx = x === w - 1 ? 0 : x,
        vy = y === h - 1 ? 0 : y
      let a = (vx / w) * Math.PI * 2,
        d = (vy / h) * Math.PI * 2
      let n = Math.sin(a * 2 + Math.sin(d * 2)) + Math.cos(d * 3 + Math.sin(a) * 2) + rand() * 0.8,
        i = n > 0.65 ? 2 : 1
      if (type === 'wood')
        i = Math.floor(
          1.9 + Math.sin(d * 5 + Math.cos(a) * 2 + Math.sin(a * 3 + d) + n * 0.45) * 1.2 + rand() * 0.4,
        )
      if (type === 'water')
        i =
          Math.sin(d * 4 + Math.cos(a * 2) + Math.sin(a * 3 + d)) > 0.86
            ? rand() > 0.76
              ? 3
              : 2
            : n < -0.91
              ? 0
              : 1
      if (type === 'brick')
        i = vy % 6 === 0 || (vx + 6 * Math.floor(vy / 6)) % 12 === 0 ? 0 : vy % 6 === 1 ? 3 : i
      if (type === 'grass' && rand() < 0.085) i = rand() < 0.4 ? 0 : 3
      if (type === 'stone') i = n < -0.6 ? 0 : n < -0.45 ? 3 : i
      if (['snow', 'soil', 'sand'].includes(type) && rand() < 0.05) i = rand() < 0.5 ? 3 : 0
      const ridge = Math.sin(a * 3 + d * 2 + phase + Math.sin(d * 3) * 0.8),
        grain = rand()
      switch (type) {
        case 'ice': {
          const crack = Math.min(
            Math.abs(Math.sin(a + d + phase + 0.28 * Math.sin(d * 4))),
            Math.abs(Math.cos(a - d * 2 + phase + 0.12 * Math.sin(a * 3))),
          )
          i = crack < 0.09 ? 3 : crack < 0.18 ? 0 : ridge < -0.1 ? 1 : 2
          break
        }
        case 'metal': {
          const reflection = Math.cos(d + phase + 0.21 * Math.sin(a) + grain * 0.13)
          i = reflection < -0.55 ? 0 : reflection < 0.2 ? 1 : reflection < 0.85 ? 2 : 3
          if (vx % 16 === 2 && vy % 16 === 2) i = 3
          if (vx % 16 === 3 && vy % 16 === 3) i = 0
          break
        }
        case 'glass': {
          const band = Math.cos(a + d + phase)
          i = band > 0.92 || (band > 0.56 && band < 0.65) ? 3 : band < -0.72 ? 0 : band > 0 ? 2 : 1
          break
        }
        case 'fabric':
          i = ((vx >> 1) + (vy >> 1) + (seed % 2)) % 2 ? (vx % 2 ? 0 : 2) : vy % 2 ? 1 : 3
          break
        case 'leather':
          i = vy % 12 === 3 && vx % 6 < 4 ? 3 : vy % 12 === 4 ? 0 : n + grain > 0.8 ? 2 : 1
          break
        case 'ceramic': {
          const u = vx % 16,
            v = vy % 16
          i =
            !u || !v
              ? 0
              : u === 1 || v === 1 || Math.hypot(u - 7, v - 7) < 2
                ? 3
                : u === 15 || v === 15
                  ? 1
                  : 2
          break
        }
        case 'leaves': {
          const q = ((vx + 4 * Math.floor(vy / 8)) % 9) - 4,
            t = (vy % 8) - 4
          i = Math.abs(q) + 0.72 * Math.abs(t) > 4 ? 0 : Math.abs(q) < 1 ? 3 : q < 0 ? 2 : 1
          break
        }
        case 'bark': {
          const groove = Math.cos(a * 5 + phase + 0.55 * Math.sin(d * 2 + a * 3) + grain * 0.4)
          i = groove < -0.73 ? 0 : groove < 0.05 ? 1 : groove > 0.85 ? 3 : 2
          break
        }
        case 'mud':
          i = n + ridge < -0.9 ? 0 : n + ridge < -0.7 ? 3 : grain < 0.7 ? 1 : 2
          break
        case 'marble': {
          const vein = Math.abs(Math.cos(a + d + phase + Math.sin(a * 2 - d) * 0.7 + ridge * 0.3))
          i = vein < 0.045 ? 0 : vein < 0.14 ? 1 : vein > 0.48 ? 3 : 2
          break
        }
      }
      set(b, x, y, colors[clamp(i, 0, colors.length - 1)])
    }
  for (let y = 0; y < h; y++) set(b, w - 1, y, get(b, 0, y))
  for (let x = 0; x < w; x++) set(b, x, h - 1, get(b, x, 0))
  return b
}
export function adapt(layers, style, hue = 0) {
  const match = style.locked ? nearest(style.palette) : null
  return layers.map(({ name, image }) => ({
    name,
    image: map(image, (c) => {
      if (!c[3]) return
      let changed = hue ? adjust(c, { hue }) : c
      return match ? match(changed) : changed
    }),
  }))
}
