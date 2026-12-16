import { bitmap, blit, get, set, check, resize } from './raster.js'
import { texture, random } from './content.js'

// Low nibble N,E,S,W. High nibble NE,SE,SW,NW.
export const directions = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
  [1, -1],
  [1, 1],
  [-1, 1],
  [-1, -1],
]
export function canonical(raw) {
  let mask = raw & 15
  for (let k = 0; k < 4; k++) if (mask & (1 << k) && mask & (1 << ((k + 1) % 4))) mask |= raw & (16 << k)
  return mask
}
export function layout(system) {
  let remap = Array.from({ length: 256 }, (_, i) =>
    system === 'raw256' ? i : system === 'edge16' ? i & 15 : canonical(i),
  )
  let masks = [...new Set(remap)]
  return {
    system,
    directions,
    masks,
    lookup: remap.map((m) => masks.indexOf(m)),
    columns: system === 'edge16' ? 4 : system === 'raw256' ? 16 : 8,
  }
}
export function maskAt(grid, x, y) {
  return directions.reduce(
    (mask, [dx, dy], k) => (grid[y + dy]?.[x + dx] === '1' ? mask | (1 << k) : mask),
    0,
  )
}
export function tiles(config, style) {
  let { tileSize: s, foreground, background, seed, system } = config
  const info = { ...config, ...layout(system) }
  const fg = texture(foreground, s, s, seed, style),
    bg = texture(background, s, s, seed + 1, style)
  let { columns, masks } = info,
    image = bitmap(columns * s, Math.ceil(masks.length / columns) * s)
  masks.forEach((m, i) => {
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const edge = [y, s - x - 1, s - y - 1, x],
          thick = Math.max(1, Math.round(s * 0.18))
        let gap = s
        for (let k = 0; k < 4; k++) {
          let next = (k + 1) % 4
          if (!(m & (1 << k))) gap = Math.min(gap, edge[k] - thick)
          if (!(m & (16 << k)) && system !== 'edge16' && m & (1 << k) && m & (1 << next))
            gap = Math.min(gap, edge[k] + edge[next] - thick)
          if (!(m & (1 << k)) && !(m & (1 << next))) gap = Math.min(gap, edge[k] + edge[next] - 2 * thick - 1)
        }
        if (system === 'edge16' && edge.includes(0))
          gap = edge.filter((v) => !v).length === 2 ? -2 : m & (1 << edge.indexOf(0)) ? 1 : -2
        let c = get(gap < 0 ? bg : fg, x, y)
        if (gap === -1) c = c.map((v, j) => (j < 3 ? Math.floor(v * 0.78) : v))
        set(image, (i % columns) * s + x, Math.floor(i / columns) * s + y, c)
      }
  })
  return { info, image }
}
export function validateTiles(image, info) {
  let { tileSize: s, columns, masks, lookup, system } = info,
    ref = layout(system)
  let errors = []
  if (image.w !== columns * s || image.h !== Math.ceil(masks.length / columns) * s)
    errors.push('Atlas size mismatch')
  if (JSON.stringify(ref.masks) !== JSON.stringify(masks) || ref.lookup.some((n, i) => n !== lookup[i]))
    errors.push('Invalid mask mapping')
  let empty = [],
    seams = 0
  const pixel = (i, x, y) =>
    image.data.readUInt32BE(((Math.floor(i / columns) * s + y) * image.w + (i % columns) * s + x) * 4)
  if (!errors.length)
    for (let i = 0; i < masks.length; i++) {
      if (!pixel(i, s >> 1, s >> 1)) empty.push(i)
      // Enumerate mutually compatible neighborhoods at shared horizontal and vertical edges.
      for (let k = 0; k < 2; k++)
        for (let m = 0; m < 256; m++) {
          if (!(m & (1 << k)) || lookup[m] !== i) continue
          let n =
            k === 1
              ? 8 | (m & 16 ? 1 : 0) | (m & 32 ? 4 : 0) | (m & 1 ? 128 : 0) | (m & 4 ? 64 : 0)
              : 4 | (m & 16 ? 2 : 0) | (m & 128 ? 8 : 0) | (m & 2 ? 32 : 0) | (m & 8 ? 64 : 0)
          let j = lookup[n]
          for (let u = 0; u < s; u++) {
            if (pixel(i, k ? s - 1 : u, k ? u : 0) !== pixel(j, k ? 0 : u, k ? u : s - 1)) {
              seams++
              break
            }
          }
        }
    }
  if (empty.length) errors.push('Missing tiles')
  return {
    status: errors.length ? 'Failed' : seams ? 'Warning' : 'Passed',
    combinations: 256,
    unique: masks.length,
    empty,
    seams,
    errors,
  }
}
export function renderMap(grid, atlas, info, style) {
  const { tileSize: s, columns, lookup, seed, background } = info
  check(
    grid.every((row) => row.length === grid[0].length),
    'Rows must have the same width',
  )
  let w = grid[0].length * s,
    h = grid.length * s
  check(w <= 2048 && h <= 2048, 'Map exceeds 2048px per side')
  let result = bitmap(w, h),
    blank = texture(background, s, s, seed + 1, style)
  for (let y = 0; y < h / s; y++)
    for (let x = 0; x < w / s; x++) {
      let i = lookup[maskAt(grid, x, y)]
      for (let v = 0; v < s; v++) {
        const src = grid[y][x] === '1' ? atlas : blank
        const offset = src === blank ? v * s : (Math.floor(i / columns) * s + v) * atlas.w + (i % columns) * s
        src.data.copy(result.data, ((y * s + v) * w + x * s) * 4, offset * 4, (offset + s) * 4)
      }
    }
  return result
}
export function environment(o, style, sources) {
  const { cols, rows, tileSize: s, seed, water, density } = o,
    rand = random(seed)
  const grid = Array.from({ length: rows }, (_, y) =>
    Array.from({ length: cols }, (_, x) =>
      Math.abs(x - cols * 0.54 - Math.sin(y * 0.39 + seed) * cols * 0.13) < (cols * water) / 2 ? '0' : '1',
    ).join(''),
  )
  let { image, info } = tiles({ ...o, foreground: 'grass', background: 'water', system: 'blob47' }, style)
  const ground = renderMap(grid, image, info, style),
    objects = bitmap(ground.w, ground.h)
  let placements = []
  // Scatter short, directional blades in the interior of grass patches.
  for (let n = 0; n < cols * rows * 1.2; n++) {
    const x = 1 + Math.floor(rand() * (ground.w - 3)),
      y = 3 + Math.floor(rand() * (ground.h - 4))
    if (
      (get(ground, x, y)[1] || 0) < get(ground, x, y)[2] ||
      grid[Math.floor(y / s)][Math.floor(x / s)] !== '1'
    )
      continue
    let c = get(ground, x, y)
    for (const [dx, dy, v] of [
      [0, 0, -35],
      [0, -1, 22],
      [1, -2, 24],
      [-1, -1, 12],
    ]) {
      const pixel = get(ground, x + dx, y + dy)
      if (pixel[1] > pixel[2])
        set(
          ground,
          x + dx,
          y + dy,
          c.map((u, i) => (i < 3 ? Math.min(255, Math.max(0, u + v)) : u)),
        )
    }
  }
  for (let y = 2; y < rows; y++)
    for (let x = 1; x < cols - 1; x++) {
      if (grid[y][x] === '0' || rand() >= density || !sources.length) continue
      let { id, kind = id, b } = sources[Math.floor(rand() * sources.length)]
      let size = kind === 'mushroom' ? 0.85 : kind === 'rock' ? 1.25 : kind === 'bush' ? 1.5 : 2.6
      let scale = (s * size * (0.8 + rand() * 0.42)) / Math.max(b.w, b.h)
      let w = Math.max(1, Math.round(b.w * scale)),
        h = Math.max(1, Math.round(b.h * scale))
      let left = x * s + (s >> 1) - (w >> 1),
        top = y * s + (s >> 1) - h
      if (
        top < 0 ||
        placements.some(
          (obj) =>
            Math.abs(obj.x + obj.w / 2 - (left + w / 2)) < (obj.w + w) * 0.32 &&
            Math.abs(obj.y + obj.h - top - h) < s * 1.15,
        )
      )
        continue
      blit(objects, resize(b, w, h), left, top)
      placements.push({ id, x: left, y: top, w, h })
    }
  return {
    grid,
    placements,
    layers: [
      { name: 'Terrain', image: ground },
      { name: 'Objects', image: objects },
    ],
  }
}
