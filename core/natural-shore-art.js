import { bitmap, check, color, nearest, set } from './raster.js'
import { materials, random } from './content.js'

const natural = {
  grass: ['#577943', '#67864a', '#749354', '#839d5c'],
  water: ['#386a79', '#407887', '#4d8791', '#69a1a6'],
}
const clamp = (v) => Math.max(0, Math.min(255, v))
const tint = (rgba, offset) => offset.map((delta, i) => clamp(rgba[i] + delta)).concat(255)
const identity = (rgba) => rgba
const snaps = new WeakMap()
function paletteMatch(style) {
  if (!style.locked || !style.palette?.length) return identity
  if (!snaps.has(style.palette)) snaps.set(style.palette, nearest(style.palette))
  return snaps.get(style.palette)
}
const onEdge = (x, y, size) => x === 0 || y === 0 || x === size - 1 || y === size - 1
const stamp = (out, points, colors, x, y) => {
  for (const [dx, dy, tone] of points) {
    const xx = x + dx, yy = y + dy
    if (xx > 0 && yy > 0 && xx < out.w - 1 && yy < out.h - 1) set(out, xx, yy, colors[tone])
  }
}
const grassStamps = [
  [[-2, 1, 0], [-1, 1, 0], [0, 1, 0], [1, 1, 0], [-1, 0, 2], [0, 0, 2], [1, 0, 2],
    [2, 0, 0], [3, 0, 0], [-3, 0, 0], [-2, -1, 2], [0, -1, 2], [1, -2, 3], [2, -2, 2]],
  [[-3, 1, 0], [-2, 1, 0], [-1, 1, 0], [0, 1, 0], [1, 1, 0], [2, 1, 0],
    [-1, 0, 2], [0, 0, 2], [1, 0, 2], [3, 0, 0], [-2, -1, 2], [0, -1, 2],
    [2, -1, 2], [3, -2, 2], [4, -2, 3]],
  [[-2, 0, 0], [-1, 0, 0], [0, 0, 2], [1, 0, 2], [2, 0, 0], [1, 1, 0],
    [-1, -1, 2], [0, -1, 2], [1, -2, 2], [0, -3, 3]],
  [[-2, 1, 0], [-1, 1, 0], [0, 1, 0], [-1, 0, 2], [0, 0, 2], [1, 0, 2], [2, -1, 3]],
]
function ripple(rand) {
  const length = 3 + Math.floor(rand() * 5)
  const shift = rand() < .55 ? 0 : rand() < .5 ? -1 : 1
  const split = 1 + Math.floor(rand() * (length - 1))
  const broken = length >= 5 && rand() < .48
  const dark = rand() < .24
  const glint = !dark && rand() < .23
  return Array.from({ length }, (_, i) => [i - Math.floor(length / 2),
    i < split ? 0 : shift, dark ? 0 : glint && i > 0 && i < split ? 3 : 2])
    .filter((_, i) => !broken || i !== split)
}
export function naturalMaterialTile(material, size, seed, variant = 0, style = {}) {
  const ramp = style.materials?.[material] ?? natural[material] ?? materials[material]
  check(Array.isArray(ramp) && ramp.length === 4, 'Expected a four-color material ramp')
  const snap = paletteMatch(style)
  const colors = ramp.map((hex) => snap(color(hex)))
  const rand = random((seed ^ Math.imul(variant + 1, 0x7feb352d) ^ (material === 'water' ? 31 : 71)) >>> 0)
  const out = bitmap(size, size)
  for (let i = 0; i < out.data.length; i += 4) out.data.set(colors[1], i)
  if (size < 3) return out
  const water = material === 'water'
  const count = Math.max(2, Math.round(size * size / (water ? 175 : 125)))
  const claimed = []
  for (let attempt = 0; attempt < count * 6 && claimed.length < count; attempt++) {
    const x = 1 + Math.floor(rand() * (size - 2)), y = 1 + Math.floor(rand() * (size - 2))
    if (claimed.some(([xx, yy]) => Math.abs(xx - x) + Math.abs(yy - y) <= (size < 12 ? 2 : water ? 5 : 6))) continue
    claimed.push([x, y])
    const naturalPoints = water ? ripple(rand) : grassStamps[Math.floor(rand() * grassStamps.length)]
    const points = rand() < .5 ? naturalPoints : naturalPoints.map(([dx, dy, tone]) => [-dx, dy, tone])
    stamp(out, points, colors, x, y)
  }
  return out
}

export function naturalCoastPixel(distance, foreground, background, x, y, size, style = {}) {
  const snap = paletteMatch(style)
  if (distance >= 1.2) return snap(foreground)
  if (distance < -3) return snap(background)
  // All variation is in a few low-contrast classes, keeping a small ramp.
  // Suppress accent on shared edges; opposite edges remain identical for
  // matching signed distances. Break the glint into small groups inland.
  const edge = onEdge(x, y, size)
  const bx = x === size - 1 ? 0 : x, by = y === size - 1 ? 0 : y
  const hash = Math.imul(Math.floor(bx / 2) + 37, 0x45d9f3b) ^
    Math.imul(Math.floor(by / 2) + 17, 0x27d4eb2d)
  if (distance >= 0) return snap(tint(foreground, edge || (hash & 7) > 1 ? [5, 5, -1] : [11, 9, -2]))
  if (distance >= -1) return snap(tint(foreground, [2, -14, -6]))
  if (distance >= -2) return snap(tint(background, edge || (hash & 7) > 1 ? [9, 13, 9] : [17, 22, 17]))
  return snap(tint(background, [2, 4, 3]))
}
