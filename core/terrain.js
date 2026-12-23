import {quietVariantChoice} from './quiet-variant-distribution.js'
import { bitmap, blit, get, set, check, resize, nearest, region } from './raster.js'
import { texture, random } from './content.js'
import { naturalMaterialTile, naturalCoastPixel } from './natural-shore-art.js'
import { mossyStoneTile, mossyPathPixel } from './mossy-path-art.js'
import { sandyShorePixel } from './sandy-shore-art.js'
import { trailMaterialTile } from './trail-material-art.js'
import { organicTrailTile } from './organic-trail-art.js'

const naturalSurface = (material, size, seed, variant, style) => material === 'stone'
  ? mossyStoneTile(size, seed, variant, style)
  : naturalMaterialTile(material, size, seed, variant, style)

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
export function maskAt(grid, x, y, extend = false) {
  return directions.reduce((mask, [dx, dy], k) => {
    let u = x + dx,
      v = y + dy
    if (extend) {
      u = Math.max(0, Math.min(grid[0].length - 1, u))
      v = Math.max(0, Math.min(grid.length - 1, v))
    }
    return grid[v]?.[u] === '1' ? mask | (1 << k) : mask
  }, 0)
}

// Signed distance to the foreground. A missing diagonal cuts an inner arc
// only when both connecting sides are present. The arc meets the straight
// edge at the same inset, including where it continues on the next tile.
export function roundedDistance(mask, edge, size, system, natural = false, sandy = false) {
  // Four-bit masks have no diagonal information. Keep joined edges solid
  // so that a block of full tiles never develops holes at its vertices.
  const simple = system === 'edge16'
  if (simple && edge.some((v, k) => !v && mask & (1 << k))) return size
  const inset = simple ? (natural ? 4 : 1) : Math.max(1.5, size * (sandy ? 0.31 : 0.22))
  const radius = size * 0.21
  let distance = size
  for (let k = 0; k < 4; k++) {
    const next = (k + 1) % 4
    const a = edge[k],
      b = edge[next]
    const side = mask & (1 << k),
      other = mask & (1 << next)
    if (!side) distance = Math.min(distance, a - inset)
    if (!side && !other) {
      const center = inset + radius
      distance = Math.min(distance, radius - Math.hypot(Math.max(0, center - a), Math.max(0, center - b)))
    }
    if (!simple && side && other && !(mask & (16 << k)))
      distance = Math.min(distance, Math.hypot(a, b) - inset)
  }
  return distance
}

function transitionPixel(distance, foreground, background, water) {
  if (distance >= 1.2) return foreground
  if (distance < -3) return background
  const tint = (c, amount) => c.map((v, i) => (i === 3 ? v : Math.max(0, Math.min(255, v + amount))))
  if (distance >= 0) return tint(foreground, 26)
  if (distance >= -1) return tint(foreground, -45)
  if (!water) return background
  return distance >= -2 ? [149, 224, 210, 255] : tint(background, 22)
}
const straightMasks = [55, 110, 155, 205]
const pathRevision = revision => [3, 5, 6, 7, 9].includes(revision)
const variedTrailRevision = revision => revision === 6 || revision === 7 || revision === 9
function surfaceFor(info, material, seed, variant, style) {
  if (info.rendererRevision === 9) return organicTrailTile(material, info.tileSize, seed, variant, style)
  return variedTrailRevision(info.rendererRevision)
    ? trailMaterialTile(material, info.tileSize, seed, variant, style)
    : naturalSurface(material, info.tileSize, seed, variant, style)
}

export function tiles(config, style, transitionVariant = 0) {
  let { tileSize: s, foreground, background, seed, system } = config
  const info = { ...config, ...layout(system) }
  const natural = config.rendererRevision >= 2
  const fg = natural ? surfaceFor(config, foreground, seed, transitionVariant, style) : texture(foreground, s, s, seed, style),
    bg = natural ? surfaceFor(config, background, seed + 1, transitionVariant, style) : texture(background, s, s, seed + 1, style)
  const snap = style?.locked ? nearest(style.palette) : (c) => c
  let { columns, masks } = info,
    image = bitmap(columns * s, Math.ceil(masks.length / columns) * s)
  masks.forEach((m, i) => {
    if (transitionVariant && !straightMasks.includes(m)) return
    for (let y = 0; y < s; y++)
      for (let x = 0; x < s; x++) {
        const edge = [y, s - x - 1, s - y - 1, x],
          thick = Math.max(1, Math.round(s * 0.18))
        if (config.edgeStyle === 'rounded') {
          let distance = roundedDistance(m, edge, s, system, natural, config.rendererRevision === 8)
          // Move the contour a pixel or two inside a tile only. Taper exactly
          // to zero on the joins so it never changes a neighboring tile.
          if (natural && distance > (config.rendererRevision === 8 ? -10 : -5) && distance < 3) {
            const taper = Math.min(1, Math.min(...edge) / 4)
            const phase = (seed % 521) * 0.27 + transitionVariant * 2.21
            distance += config.rendererRevision === 8
              ? taper * (1.9 * Math.sin(x * .19 + y * .17 + phase) + .65 * Math.sin(x * .46 - y * .37 + phase))
              : taper * (1.4 * Math.sin(x * 0.43 + y * 0.31 + phase)
                + 0.55 * Math.sin(x * 0.92 - y * 0.74 + (m & 15) * 0.39))
          }
          const foregroundPixel = get(fg, x, y), backgroundPixel = get(bg, x, y)
          const naturalEdge = config.rendererRevision === 8 ? sandyShorePixel : pathRevision(config.rendererRevision) ? mossyPathPixel : naturalCoastPixel
          const pixel = natural ? naturalEdge(distance, foregroundPixel, backgroundPixel, x, y, s, style)
            : transitionPixel(distance, foregroundPixel, backgroundPixel, background === 'water')
          set(image, (i % columns) * s + x, Math.floor(i / columns) * s + y, snap(pixel))
          continue
        }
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
        set(image, (i % columns) * s + x, Math.floor(i / columns) * s + y, snap(c))
      }
  })
  return { info, image }
}
export function validateTiles(image, info) {
  let { tileSize: s, columns, masks, lookup, system } = info,
    ref = layout(system)
  let errors = []
  const rows = Math.ceil(masks.length / columns)
  const authoredBackgroundRow = info.rendererRevision === 4 && image.h === (rows + 1) * s
  if (columns !== ref.columns || image.w !== columns * s || (!authoredBackgroundRow && image.h !== rows * s))
    errors.push('Atlas size mismatch')
  if (JSON.stringify(ref.masks) !== JSON.stringify(masks) || ref.lookup.some((n, i) => n !== lookup[i]))
    errors.push('Invalid mask mapping')
  const empty = [],
    mismatches = [],
    pairs = new Set()
  const pixel = (i, x, y) =>
    image.data.readUInt32BE(((Math.floor(i / columns) * s + y) * image.w + (i % columns) * s + x) * 4)
  if (!errors.length) {
    for (let i = 0; i < masks.length; i++) if (!(pixel(i, s >> 1, s >> 1) & 255)) empty.push(i)
    // Each neighboring cell has three unknown neighbors outside the shared
    // 3x3 area. Try all eight assignments, then deduplicate atlas pairs.
    for (let k = 0; k < 2; k++) {
      const free = k ? [2, 16, 32] : [1, 16, 128]
      for (let m = 0; m < 256; m++) {
        if (!(m & (1 << k))) continue
        const i = lookup[m]
        const shared = k
          ? 8 | (m & 16 ? 1 : 0) | (m & 32 ? 4 : 0) | (m & 1 ? 128 : 0) | (m & 4 ? 64 : 0)
          : 4 | (m & 16 ? 2 : 0) | (m & 128 ? 8 : 0) | (m & 2 ? 32 : 0) | (m & 8 ? 64 : 0)
        for (let bits = 0; bits < 8; bits++) {
          const neighbor = free.reduce((n, flag, b) => (bits & (1 << b) ? n | flag : n), shared)
          const j = lookup[neighbor]
          const key = (k * 256 + i) * 256 + j
          if (pairs.has(key)) continue
          pairs.add(key)
          for (let u = 0; u < s; u++) {
            if (pixel(i, k ? s - 1 : u, k ? u : 0) !== pixel(j, k ? 0 : u, k ? u : s - 1)) {
              mismatches.push({ tile: i, side: k ? 'east' : 'north', neighbor: j, offset: u })
              break
            }
          }
        }
      }
    }
  }
  if (empty.length) errors.push('Missing tiles')
  return {
    status: errors.length ? 'Failed' : mismatches.length ? 'Warning' : 'Passed',
    combinations: 256,
    unique: masks.length,
    empty,
    pairsChecked: pairs.size,
    seams: mismatches.length,
    examples: mismatches.slice(0, 8),
    errors,
  }
}
export function terrainBackgroundTile(info, style) {
  const { tileSize: s, seed, background } = info
  const blank = info.rendererRevision >= 2
    ? surfaceFor(info, background, seed + 1, 0, style)
    : texture(background, s, s, seed + 1, style)
  if (style?.locked) {
    const snap = nearest(style.palette)
    for (let y = 0; y < s; y++) for (let x = 0; x < s; x++) set(blank, x, y, snap(get(blank, x, y)))
  }
  return blank
}

export function terrainVariants(info, style) {
  if (![2, 3, 5, 6, 7, 8, 9].includes(info.rendererRevision)) return null
  const { tileSize, seed, foreground, background } = info
  const varied = variedTrailRevision(info.rendererRevision)
  const profile = info.renderProfile ?? style
  const grass = Array.from({ length: varied ? 4 : 5 }, (_, i) => surfaceFor(info, foreground, seed, i + 1, profile))
  const water = Array.from({ length: varied ? 5 : 6 }, (_, i) => surfaceFor(info, background, seed + 1, i, profile))
  const transitions = new Map()
  if (info.rendererRevision === 5 || info.rendererRevision === 8 || varied) {
    const { columns, masks } = layout(info.system)
    const alternates = [1, 2].map(variant => tiles(info, profile, variant).image)
    straightMasks.forEach(mask => {
      const index = masks.indexOf(mask)
      transitions.set(index, alternates.map(image =>
        region(image, index % columns * tileSize, Math.floor(index / columns) * tileSize, tileSize, tileSize)))
    })
  }
  return { grass, water, transitions }
}

export function terrainSurfaceChoice(x, y, seed, count) {
  let n = seed ^ Math.imul(x + 1, 0x9e3779b1) ^ Math.imul(y + 1, 0x85ebca77)
  n = Math.imul(n ^ n >>> 16, 0x7feb352d)
  n = Math.imul(n ^ n >>> 15, 0x846ca68b)
  return ((n ^ n >>> 16) >>> 0) % count
}

// Seeded, local 2×2 blocks. No dependence on the map or earlier cells:
// painting elsewhere cannot move variants. Most two-choice blocks alternate;
// occasional stripe blocks and a random phase prevent a global checkerboard.
// Three choices repeat one value on a block diagonal, never a shared edge.
export function terrainSurfaceNeighborChoice(x,y,seed,count) {
  if(count<=1)return 0
  const bx=Math.floor(x/2),by=Math.floor(y/2),pos=(y%2)*2+x%2
  if(count===2){
    const pattern=terrainSurfaceChoice(bx,by,seed^0x54a031cb,8)
    const phase=terrainSurfaceChoice(bx,by,seed^0x765c2ac3,2)
    return phase^(pattern<6?((x^y)&1):pattern===6?x&1:y&1)
  }
  const deck=Array.from({length:count},(_,i)=>i)
  for(let i=count-1;i>0;i--){
    const j=terrainSurfaceChoice(bx,by,seed^Math.imul(i+1,0x7feb352d),i+1)
    ;[deck[i],deck[j]]=[deck[j],deck[i]]
  }
  if(count===3){
    const pattern=terrainSurfaceChoice(bx,by,seed^0x385bc85d,2)
    return deck[(pattern?[1,0,0,2]:[0,1,2,0])[pos]]
  }
  return deck[pos]
}
export function authoredTerrainChoice(info,role,x,y,count) {
  const distribution=info.authored?.distribution
  const roleSeed=info.seed^Math.imul(role+1,0x27d4eb2d)
  if(distribution==='quiet'){
    const material=role===info.lookup[255]?'foreground':role===Math.ceil(info.masks.length/info.columns)*info.columns?'background':undefined
    if(material)return quietVariantChoice(x,y,roleSeed,info.authored.variantWeights[material])
    // Transitional slots still use exact established local variant selection.
  }
  return distribution==='neighbor'||distribution==='quiet'
    ? terrainSurfaceNeighborChoice(x,y,info.seed^Math.imul(role+1,0x27d4eb2d),count)
    : terrainSurfaceChoice(x,y,info.seed,count)
}

export function renderMap(grid, atlas, info, style, target, cells, variants = terrainVariants(info, style)) {
  const { tileSize: s, columns, lookup } = info
  check(
    grid.every((row) => row.length === grid[0].length),
    'Rows must have the same width',
  )
  let w = grid[0].length * s,
    h = grid.length * s
  check(w <= 2048 && h <= 2048, 'Map exceeds 2048px per side')
  let result = target ?? bitmap(w, h)
  const authoredStart = Math.ceil(info.masks.length / columns) * columns
  const authoredChoices = new Map()
  for (const [index,{ mask }] of (info.authored?.variants ?? []).entries()) {
    const baseId = mask === null ? authoredStart : lookup[mask]
    if (!authoredChoices.has(baseId)) authoredChoices.set(baseId,[baseId])
    authoredChoices.get(baseId).push(authoredStart + 1 + index)
  }
  const blank = info.rendererRevision === 4
    ? region(atlas, 0, authoredStart / columns * s, s, s)
    : variants?.water[0] ?? terrainBackgroundTile(info, info.renderProfile ?? style)
  function paint(x, y) {
    const grass = grid[y][x] === '1'
    let i = grass ? lookup[maskAt(grid, x, y, info.extend)] : authoredStart
    const choice = authoredChoices.get(i)
    if (choice) i = choice[authoredTerrainChoice(info,i,x,y,choice.length)]
    let src = grass || (info.rendererRevision===4 && choice) ? atlas : blank
    if (variants) {
      if (!grass) src = variants.water[terrainSurfaceChoice(x, y, info.seed, variants.water.length)]
      else if (i === lookup[255]) {
        const choice = terrainSurfaceChoice(x, y, info.seed, variants.grass.length + 1)
        if (choice) src = variants.grass[choice - 1]
      } else {
        const alternates = variants.transitions.get(i)
        if (alternates) {
          const choice = terrainSurfaceChoice(x, y, info.seed, alternates.length + 1)
          if (choice) src = alternates[choice - 1]
        }
      }
    }
    for (let v = 0; v < s; v++) {
      const offset = src !== atlas ? v * s : (Math.floor(i / columns) * s + v) * atlas.w + (i % columns) * s
      src.data.copy(result.data, ((y * s + v) * w + x * s) * 4, offset * 4, (offset + s) * 4)
    }
  }
  if (cells) {
    for (const index of cells) paint(index % grid[0].length, Math.floor(index / grid[0].length))
  } else {
    for (let y = 0; y < grid.length; y++) for (let x = 0; x < grid[0].length; x++) paint(x, y)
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
  const snap = style.locked ? nearest(style.palette) : (c) => c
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
        set(ground, x + dx, y + dy, snap(c.map((u, i) => (i < 3 ? Math.min(255, Math.max(0, u + v)) : u))))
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
