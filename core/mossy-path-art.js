import { bitmap, check, color, nearest, set } from './raster.js'
import { random } from './content.js'

const stoneDefault = ['#49483f', '#777262', '#918777', '#aaa08b']
const identity = (rgba) => rgba
const cache = new WeakMap()
function paletteMatch(style) {
  if (!style.locked || !style.palette?.length) return identity
  if (!cache.has(style.palette)) cache.set(style.palette, nearest(style.palette))
  return cache.get(style.palette)
}
const wrap = (value, period) => ((value % period) + period) % period
const mix = (a, b, weight) => [0, 1, 2].map(i => Math.round(a[i] * (1 - weight) + b[i] * weight)).concat(255)
const noise = (seed, x, y) => {
  let n = seed ^ Math.imul(x + 17, 0x7feb352d) ^ Math.imul(y + 31, 0x846ca68b)
  n = Math.imul(n ^ n >>> 16, 0x45d9f3b)
  return (n ^ n >>> 16) >>> 0
}

export function mossyStoneTile(size, seed, variant = 0, style = {}, { varied = false } = {}) {
  check(Number.isInteger(size) && size >= 4 && size <= 64, 'Mossy path tiles must be 4–64 pixels')
  const ramp = style.materials?.stone ?? stoneDefault
  check(Array.isArray(ramp) && ramp.length === 4, 'Expected four stone colors')
  const palette = paletteMatch(style)
  const [seam, dull, main, light] = ramp.map(color)
  const shade = palette(mix(dull, seam, .36))
  const fill = [palette(dull), palette(mix(dull, main, .65)), palette(main)]
  const bevel = [palette(mix(dull, light, .45)), palette(mix(main, light, .6)), palette(light)]
  const crack = palette(mix(dull, seam, .44))
  const moss = palette(mix(seam, color('#79934e'), .76))
  const mossLight = palette(mix(dull, color('#7e9b50'), .72))
  const mortar = palette(seam)
  // Period size - 1 deliberately gives the two facing pixel columns/rows
  // precisely the same sample without a flat border around each tile.
  const period = size - 1, unit = period / 3
  const dist = (a, b) => Math.min(Math.abs(a - b), period - Math.abs(a - b))
  const rng = random(seed)
  const rand = random(seed ^ Math.imul(variant + 1, 0x27d4eb2d))
  // Unequal site spacing gives broad, readable flagstones plus a few
  // smaller infill slabs without a regular row/column cadence.
  const placement = [[.07, .11], [.45, .16], [.76, .32], [.25, .44], [.62, .72], [.04, .77]]
  const sites = placement.map(([x, y], i) => ({
    x: wrap((x + (rng() - .5) * .105) * period, period),
    y: wrap((y + (rng() - .5) * .105) * period, period),
    density: (i === 2 || i === 3 ? 1.16 : .86) + rng() * .22,
    shape: .68 + rng() * .62,
    tone: Math.floor(rng() * 3),
    dx: (rand() - .5) * unit * .66,
    dy: (rand() - .5) * unit * .62,
  }))
  const map = new Int8Array(period * period)
  const gaps = new Float32Array(map.length)
  for (let y = 0; y < period; y++) for (let x = 0; x < period; x++) {
    const edge = Math.min(x, y, period - x, period - y)
    const fade = Math.min(1, Math.max(0, edge - 1) / Math.max(2, unit * .44))
    const strength = varied ? 1.7 + (variant % 3) * .36 : 1
    const waveX = Math.sin(y / period * Math.PI * 4) * unit * .1
    const waveY = Math.cos(x / period * Math.PI * 6) * unit * .075
    let first = Infinity, next = Infinity, index = 0
    sites.forEach((site, i) => {
      const dx = dist(wrap(x + waveX + site.dx * fade * strength, period), site.x)
      const dy = dist(wrap(y + waveY + site.dy * fade * strength, period), site.y)
      // Blend squared and rectilinear metrics: no perfect squares or regular gemstones.
      const d = (dx * dx / site.shape + dy * dy * site.shape + Math.max(dx, dy) ** 2 * .35) * site.density
      if (d < first) { next = first; first = d; index = i }
      else if (d < next) next = d
    })
    map[y * period + x] = index
    gaps[y * period + x] = Math.sqrt(next) - Math.sqrt(first)
  }
  const get = (x, y) => map[wrap(y, period) * period + wrap(x, period)]
  const image = bitmap(size, size)
  for (let yy = 0; yy < size; yy++) for (let xx = 0; xx < size; xx++) {
    const x = wrap(xx, period), y = wrap(yy, period)
    const index = get(x, y), { tone } = sites[index]
    const edge = Math.min(x, y, period - x, period - y)
    const joined = edge <= 1
    const tiny = noise(seed + (joined ? 0 : variant * 761), x, y)
    const cluster = noise(seed, Math.floor(x / 3), Math.floor(y / 3))
    const gap = gaps[y * period + x]
    // At the perimeter use only the site-pair gap; bevel neighbors could
    // otherwise sample variant-specific interior geometry around the join.
    const high = !joined && (get(x - 1, y) !== index || get(x, y - 1) !== index)
    const low = !joined && (get(x + 1, y) !== index || get(x, y + 1) !== index)
    // Keep fixed edge colours, but let slab values change toward the
    // interior. Low-amplitude lighting breaks the repeated dark diamonds.
    const toneFade = varied ? Math.max(0, Math.min(1, (edge - 2) / 8)) : 0
    const alternateTone = (tone + variant + (index % 3 === 0 ? 1 : 0)) % 3
    const toneColor = ramp => toneFade === 0 || variant === 0 ? ramp[tone] :
      palette(mix(ramp[tone], ramp[alternateTone], toneFade * .82))
    let rgba = toneColor(fill)
    const colonized = cluster % 11 < 2
    if (gap < .56) rgba = colonized ? moss : mortar
    else if (gap < 1.45 && colonized && tiny % 7 < 4) rgba = tiny % 3 ? moss : mossLight
    else if (high || gap < .88 && (tiny & 7) === 0) rgba = toneColor(bevel)
    else if (low || gap < .94) rgba = shade
    else if (!joined && (cluster & 31) === 0 && ((x + 2 * y + index) % 7 === 1)) rgba = crack
    else if (tiny % 83 === 0) rgba = toneColor(bevel)
    set(image, xx, yy, rgba)
  }
  return image
}

export function mossyPathPixel(distance, stone, grass, x, y, size, style = {}) {
  const snap = paletteMatch(style)
  if (distance > 1.5) return snap(stone)
  if (distance < -3) return snap(grass)
  const onEdge = x === 0 || y === 0 || x === size - 1 || y === size - 1
  const ragged = !onEdge && noise(121, Math.floor(x / 3), Math.floor(y / 3)) % 8 < 2
  if (distance >= .5) return snap(ragged ? mix(stone, grass, .64) : stone)
  if (distance >= -.6) return snap(mix(stone, grass, ragged ? .88 : .35))
  if (distance >= -1.6) return snap(mix(grass, stone, ragged ? .32 : .2))
  return snap(grass)
}
