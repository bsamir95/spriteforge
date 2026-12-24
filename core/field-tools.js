import { humanoidFrame } from './humanoid-rig.js'
import { line, resize } from './raster.js'
import { framePlacements } from './layer-placement.js'
import { skeletonPixel, skeletonToLocal, solveSkeleton } from './skeleton.js'

export const fieldToolLayers = ['Pickaxe', 'Scythe', 'Fishing rod', 'Fishing line', 'Shovel']

// Tuples: ms, profile grip X, grip Y, wrist angle, hip drop, torso lean, event.
const clips = [
  ['mine', 'Pickaxe', [
    [125, 18, 22, -32, 0, 0],
    [150, 16, 17, -107, -0.35, -7],
    [95, 15, 15, -128, -0.55, -9],
    [55, 18, 18, -39, -0.15, 0],
    [100, 19, 22, 39, 0.7, 9, 'mine_impact'],
    [95, 19, 23, 44, 0.5, 6],
    [150, 18, 22, -32, 0, 0],
  ]],
  ['scythe', 'Scythe', [
    [120, 16, 23, 13, 0, 0],
    [135, 13, 21, -127, 0.2, -8],
    [60, 16, 21, -78, 0.1, -3],
    [55, 19, 22, 0, 0.5, 5, 'cut_grass'],
    [90, 20, 24, 26, 0.65, 9],
    [105, 18, 24, 33, 0.3, 4],
    [150, 16, 23, 13, 0, 0],
  ]],
  ['fish-cast', 'Fishing rod', [
    [130, 16, 22, -43, 0, 0],
    [155, 15, 18, -104, -0.2, -5],
    [85, 14, 17, -135, -0.4, -7],
    [55, 18, 18, -60, 0, 3],
    [85, 19, 20, -18, 0.35, 7, 'cast_line'],
    [180, 18, 22, -15, 0, 0, 'line_land'],
  ]],
  ['fish-wait', 'Fishing rod', [
    [240, 18, 22, -15, 0, 0],
    [240, 18, 21.8, -17, -0.2, 0],
    [240, 18, 22, -15, 0, 0],
    [240, 18, 22.2, -13, 0.2, 0],
  ]],
  ['fish-reel', 'Fishing rod', [
    [125, 18, 22, -15, 0, 0],
    [110, 19, 22, -10, 0.35, 4],
    [75, 17, 19, -58, -0.2, -4, 'reel_pull'],
    [120, 16, 18, -76, -0.4, -6],
    [105, 17, 21, -44, 0, 2],
    [165, 16, 22, -30, 0, 0, 'line_clear'],
  ]],
  ['dig', 'Shovel', [
    [135, 17, 20, -16, 0, 0],
    [125, 17, 18, -30, -0.15, -4],
    [90, 19, 22, 50, 0.7, 8, 'dig_ground'],
    [125, 18, 23, 35, 0.9, 9],
    [95, 18, 20, -24, -0.3, -4, 'lift_soil'],
    [90, 19, 20, -51, 0, -6],
    [150, 17, 20, -16, 0, 0],
  ]],
]

const source = [
  ['Pickaxe', 11, 18, [
    '..........dddd..', '........ddyyZd..', '.......dyyZd....', '.dddddddyd......',
    'dubbuubbdZ......', '.dddddddZd......', '........dZd.....', '.........dd.....',
  ]],
  ['Scythe', 12, 18, [
    '........dd....', '.......dyd....', '.......dyZd...', '.dddddddZyyd..',
    'duubbuubddZZd.', '.ddddddd..ddd.',
  ]],
  ['Shovel', 12, 19, [
    '............dd', '...........dyd', '.ddddddddddyyZ',
    'duubuubbudyyyZ', '.ddddddddddZZd', '...........dd.',
  ]],
  ['Fishing rod', 12, 19, [
    '.............dd', '..........dddu.', '.......ddduud..', '.ddddddubdd....',
    'duubuddbd......', '.dddd.dyd......', '.......d.......',
  ]],
]

export function drawFieldTools({ part, stamp }, bind) {
  part('Fishing line')
  bind('Fishing line', 'near-hand', 16, 22)
  for (const [name, x, y, rows] of source) {
    part(name)
    bind(name, 'near-hand', 16, 22)
    stamp(name + ' cel', x, y, rows)
  }
}

// Nearest-neighbour inverse sampling can lose individual texels on a
// rotated, one-pixel line, even though the authored local path is connected.
// At the authored pose, repair only disconnected rod/line components by
// inserting the smallest useful adjacent native line texel(s). Source colours,
// bobber, layer binding and pose do not change. This is not global dilation
// or a claim about arbitrary later rotations/retargeting.
function joinAuthoredLine(asset, store, pose, local, scale, lineInk) {
  const layer = asset.layers.find(({ name }) => name === 'Fishing line')
  const rod = asset.layers.find(({ name }) => name === 'Fishing rod')
  const linePart = framePlacements(asset, pose, layer)[0]
  const rodPart = framePlacements(asset, pose, rod)[0]
  if (!linePart.bone || !rodPart.bone || !lineInk?.[3]) return local
  const width = asset.width, height = asset.height
  const rodImage = store.placedLayer(asset, rodPart).image
  const opaque = image => new Set(Array.from({ length: width * height }, (_, i) => i).filter(i => image.data[i * 4 + 3]))
  const fixed = opaque(rodImage)
  const project = image => opaque(store.placedLayer(asset, linePart, resize(image, width, height)).image)
  const neighbors = (i, w, h) => {
    const x = i % w, y = Math.floor(i / w), out = []
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const u = x + dx, v = y + dy
      if ((dx || dy) && u >= 0 && u < w && v >= 0 && v < h) out.push(v * w + u)
    }
    return out
  }
  function components(cells) {
    const remaining = new Set(cells); let count = 0
    while (remaining.size) {
      const i = remaining.values().next().value, queue = [i]
      count++; remaining.delete(i)
      while (queue.length) for (const j of neighbors(queue.pop(), width, height)) if (remaining.delete(j)) queue.push(j)
    }
    return count
  }
  const initial = project(local)
  let joined = new Set([...fixed, ...initial]), disconnected = components(joined)
  if (disconnected <= 1) return local
  // Precompute exact nearest-source lookup, using the renderer's mirror tie
  // convention and the same integer logical-to-scaled texel mapping.
  const lookup = new Map()
  for (let y = 1; y < height - 1; y++) for (let x = 1; x < width - 1; x++) {
    const [u, v] = skeletonToLocal(linePart.bone, x, y)
    const [sx, sy] = skeletonPixel(u - linePart.x, v - linePart.y, linePart.bone.mirrorX)
    if (sx < 0 || sy < 0 || sx >= width || sy >= height) continue
    const i = Math.floor(sy / scale) * local.w + Math.floor(sx / scale)
    if (!lookup.has(i)) lookup.set(i, [])
    lookup.get(i).push(y * width + x)
  }
  const before = Buffer.from(local.data)
  // Keep any pre-existing pixels and reject a partial repair.
  // The deterministic bound avoids a runaway search on unfamiliar poses.
  for (let pass = 0; pass < 6 && disconnected > 1; pass++) {
    let best
    for (let i = 0; i < local.w * local.h; i++) {
      if (local.data[4 * i + 3] || !lookup.has(i) || !neighbors(i, local.w, local.h).some(j => local.data[4 * j + 3])) continue
      const projected = lookup.get(i).filter(j => !joined.has(j))
      if (!projected.length) continue
      const merged = new Set([...joined, ...projected]), n = components(merged)
      if (n >= disconnected) continue
      if (!best || n < best.n || n === best.n && projected.length < best.added) best = { i, n, added: projected.length }
    }
    if (!best) break
    local.data.set(lineInk, 4 * best.i)
    const actual = project(local)
    if ([...actual].some(i => !initial.has(i) && (i % width === 0 || i % width === width - 1 || Math.floor(i / width) === 0 || Math.floor(i / width) === height - 1))) {
      local.data.set(before); return local
    }
    joined = new Set([...fixed, ...actual]); disconnected = components(joined)
  }
  if (disconnected > 1) local.data.set(before)
  return local
}

// The generated compact/slender bodies are resampled after the original
// source poses were authored. At native 32px only, give independently
// generated fishing cels the same final-pose repair. User-authored or saved
// projects and higher-density retargeted art are intentionally untouched.
export function repairGeneratedFishingLines(asset, store) {
  if (asset.width !== 32 || asset.height !== 32) return asset
  const layer = asset.layers.find(({ name }) => name === 'Fishing line')
  if (!layer) return asset
  for (const pose of asset.frames) {
    if (!['fish-cast', 'fish-wait', 'fish-reel'].includes(pose.tag)) continue
    const over = pose.overrides[layer.id]
    if (!over?.pixels) continue
    const source = store.layerPixels(asset, layer, over)
    const image = { ...source, data: Buffer.from(source.data) }
    const colors = new Map()
    for (let i = 0; i < image.data.length; i += 4) if (image.data[i + 3]) {
      const c = image.data.readUInt32BE(i)
      colors.set(c, (colors.get(c) || 0) + 1)
    }
    const ink = [...colors.entries()].sort((a, b) => b[1] - a[1])[0]?.[0]
    if (ink === undefined) continue
    const color = Buffer.alloc(4); color.writeUInt32BE(ink)
    const repaired = joinAuthoredLine(asset, store, pose, image, 1, color)
    if (!repaired.data.equals(source.data)) over.pixels = store.put(repaired)
  }
  return asset
}

// Draw in the rod's local space so the tip stays joined when the rig is mirrored or resized.
function lineCel(asset, store, draw, pose, scale, direction, tag, index) {
  if (tag === 'fish-cast' && index < 5 || tag === 'fish-reel' && index >= 4) return null
  const grip = { joint: solveSkeleton(asset.skeleton, pose).get('near-hand'), pivot: [16 * scale, 22 * scale] }
  const water = direction === 'up' ? [4, 13] : direction === 'down' ? [27, 28] : [29, 27]
  const reel = tag === 'fish-reel' ? [0, 0.1, 0.32, 0.6][index] : 0
  const bob = tag === 'fish-wait' ? [0, 1, 0, -1][index] : 0
  const screen = water.map((value, dim) => (value * (1 - reel) + (grip.joint[dim ? 'y' : 'x'] / scale) * reel) * scale)
  const local = (dy) => skeletonToLocal(grip, screen[0], screen[1] + dy * scale).map((value) => Math.round(value / scale))
  const [x, y] = local(bob)
  const [u, v] = local(bob + 1)
  const drawing = draw(), dot = drawing.part('Fishing line cel')
  line(25, 19, x, y, (x, y) => dot(x, y, 'y'))
  const image = drawing.parts[0].image
  const lineInk = Buffer.from(image.data.subarray(4 * (19 * image.w + 25), 4 * (19 * image.w + 25) + 4))
  dot(x, y, 'j')
  dot(u, v, 'w')
  return store.put(resize(joinAuthoredLine(asset, store, pose, image, scale, lineInk), asset.width, asset.height))
}

export function appendFieldTools(asset, store, scaled, scale, direction, limbs, draw, axial = false) {
  const id = (name) => asset.layers.find((layer) => layer.name === name).id
  const near = limbs.find(({ side }) => side === 'Near')
  const far = limbs.find(({ side }) => side === 'Far')
  const back = direction === 'up', sign = back ? -1 : 1
  const glove = id('Far glove'), forearm = id('Far forearm'), handProp = id('Hand prop')
  const sword = id('Sword')
  const order = asset.layers.map(({ id }) => id)
  const stance = { 'near-foot': [near.hip, 27], 'far-foot': [axial ? far.hip : 19, 27] }
  for (const [tag, name, poses] of clips) {
    const layer = id(name), pixels = store.put(scaled.get(name + ' cel'))
    const twoHands = tag !== 'scythe'
    const gripOrder = order.filter((id) => id !== glove && id !== forearm)
    gripOrder.splice(gripOrder.indexOf(layer), 1, forearm, layer, glove)
    asset.clips.push({ tag, direction, loop: tag === 'fish-wait' })
    for (const [index, [ms, x, y, angle, hips, torso, event]] of poses.entries()) {
      const rearAngle = name === 'Fishing rod' ? -148 - (angle + 15) * 0.5 : -166 + angle * 0.52
      const wrist = axial ? (back ? rearAngle : angle * 0.72) : angle
      const hand = axial ? [near.hip + sign * (x - 16) * 0.65, y] : [x, y]
      const support = twoHands
        ? { boneId: 'near-hand', offset: [-3, 0], align: true }
        : [far.shoulder - sign * 1.25, 22 + hips]
      const pose = humanoidFrame(asset.skeleton, scale, tag, ms, {
        ...stance, 'near-hand': hand, 'far-hand': support,
      }, hips, wrist, torso * sign * (axial ? 0.4 : 1), 0, true)
      pose.overrides[layer] = { pixels }
      if (name === 'Fishing rod') {
        const pixels = lineCel(asset, store, draw, pose, scale, direction, tag, index)
        if (pixels) pose.overrides[id('Fishing line')] = { pixels }
      }
      pose.overrides[handProp] = { opacity: 0 }
      pose.overrides[sword] = { opacity: 0 }
      if (twoHands) pose.layerOrder = gripOrder
      if (event) pose.event = event
      asset.frames.push(pose)
    }
  }
}
