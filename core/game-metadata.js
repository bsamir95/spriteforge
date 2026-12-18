import { asset, edit, frameIndex, id, register, z } from './registry.js'
import { findAsset } from './store.js'
import { check } from './raster.js'
import { radians, skeletonToWorld, solveSkeleton } from './skeleton.js'

const number = z.number().min(-4096).max(4096)
const vec = z.tuple([number, number])
export const gameBoxSchema = z.strictObject({
  name: id, x: number, y: number,
  width: z.number().gt(0).max(4096), height: z.number().gt(0).max(4096),
})
export const resolvedSocketSchema = z.strictObject({
  name: id, x: z.number(), y: z.number(), angle: z.number(),
})

export const gameFrameSchema = z.strictObject({
  hitboxes: z.array(gameBoxSchema).max(32).default([]),
  hurtboxes: z.array(gameBoxSchema).max(32).default([]),
  resolvedSockets: z.array(resolvedSocketSchema).max(32).optional(),
})
const socket = z.strictObject({ name: id, boneId: id.optional(), point: vec })
export const gameSocketsSchema = z.array(socket).max(32)

function distinct(list) {
  check(new Set(list.map(({ name }) => name)).size === list.length, 'Gameplay names must be unique')
}

// Coordinates always describe the original, untrimmed sprite canvas.
// A resolved socket is continuous (no pixel snapping) so gameplay transforms
// do not jitter when attached to subpixel joint motion.
export function frameGameMetadata(a, index) {
  const frame = a.frames[index]
  check(frame, 'Frame not found')
  let extra = {}
  if (frame.gameplay !== undefined) {
    const groups = gameFrameSchema.parse(frame.gameplay)
    distinct(groups.hitboxes)
    distinct(groups.hurtboxes)
    extra = { hitboxes: groups.hitboxes, hurtboxes: groups.hurtboxes }
    if (groups.resolvedSockets?.length) extra.sockets = groups.resolvedSockets
  }
  if (a.gameSockets?.length) {
    const definitions = gameSocketsSchema.parse(a.gameSockets)
    distinct(definitions)
    const joints = definitions.some(({ boneId }) => boneId) && a.skeleton
      ? solveSkeleton(a.skeleton, frame)
      : null
    const baked = new Map((extra.sockets ?? []).map((entry) => [entry.name, entry]))
    for (const { name, boneId, point } of definitions) {
      const joint = boneId ? joints?.get(boneId) : null
      check(!boneId || joint, 'Socket ' + name + ' refers to a missing bone')
      const [x, y] = joint ? skeletonToWorld({ joint, pivot: [0, 0] }, ...point) : point
      baked.set(name, { name, x, y, angle: joint ? joint.angle / radians : 0 })
    }
    extra.sockets = [...baked.values()]
  }
  return extra
}

edit(
  'game.frame_boxes',
  'Set or clear named hitboxes and hurtboxes on one drawing. Coordinates are untrimmed canvas pixels, measured from the top left.',
  { index: frameIndex, hitboxes: gameFrameSchema.shape.hitboxes, hurtboxes: gameFrameSchema.shape.hurtboxes },
  { index: 0, hitboxes: [{ name: 'tool', x: 15, y: 10, width: 12, height: 8 }], hurtboxes: [] },
  (_, { index, hitboxes, hurtboxes }, a) => {
    check(a.frames[index], 'Frame not found')
    distinct(hitboxes)
    distinct(hurtboxes)
    const { resolvedSockets } = a.frames[index].gameplay ?? {}
    if (hitboxes.length || hurtboxes.length || resolvedSockets?.length)
      a.frames[index].gameplay = { hitboxes, hurtboxes, ...(resolvedSockets?.length ? { resolvedSockets } : {}) }
    else delete a.frames[index].gameplay
  },
)

edit(
  'game.socket',
  'Set or remove one named socket. Without a bone, point is a canvas position. With a bone, point is a local offset in the current rest-space rig.',
  { name: id, boneId: id.optional(), point: vec.optional() },
  { name: 'held-item', point: [16, 22] },
  (_, { name, boneId, point }, a) => {
    check(!boneId || point, 'Supply a point to set a bone socket')
    check(!boneId || a.skeleton?.bones.some(({ id }) => id === boneId), 'Unknown socket bone')
    const next = (a.gameSockets ?? []).filter((entry) => entry.name !== name)
    if (point) next.push({ name, point, ...(boneId ? { boneId } : {}) })
    gameSocketsSchema.parse(next)
    if (next.length) a.gameSockets = next
    else delete a.gameSockets
  },
)

export function validateGameMetadata(a) {
  const bones = new Set(a.skeleton?.bones.map(({ id }) => id))
  const sockets = a.gameSockets ?? []
  distinct(sockets)
  check(sockets.every(({ boneId }) => !boneId || bones.has(boneId)), 'Socket refers to a missing bone')
  for (const frame of a.frames) if (frame.gameplay) {
    distinct(frame.gameplay.hitboxes)
    distinct(frame.gameplay.hurtboxes)
    distinct(frame.gameplay.resolvedSockets ?? [])
  }
}

export function scaleGameMetadata(a, sx, sy, { origin = [0, 0], preserveSocketBones } = {}) {
  const scaleOffset = ([x, y]) => [x * sx, y * sy]
  const scalePoint = ([x, y]) => [origin[0] + (x - origin[0]) * sx, origin[1] + (y - origin[1]) * sy]
  // Boxes describe geometric edges; their sizes can extend past the canvas.
  const scaleBox = ({ name, x, y, width, height }) => {
    const [left, top] = scalePoint([x, y])
    return { name, x: left, y: top, width: width * sx, height: height * sy }
  }
  const scaleResolved = ({ name, x, y, angle }) => {
    const [px, py] = scalePoint([x, y])
    const transformed = sx === sy ? angle : Math.atan2(Math.sin(angle * radians) * sy, Math.cos(angle * radians) * sx) / radians
    return { name, x: px, y: py, angle: transformed }
  }
  for (const frame of a.frames) if (frame.gameplay) {
    frame.gameplay = gameFrameSchema.parse({
      hitboxes: frame.gameplay.hitboxes.map(scaleBox),
      hurtboxes: frame.gameplay.hurtboxes.map(scaleBox),
      ...(frame.gameplay.resolvedSockets ? { resolvedSockets: frame.gameplay.resolvedSockets.map(scaleResolved) } : {}),
    })
  }
  if (a.gameSockets) a.gameSockets = gameSocketsSchema.parse(
    a.gameSockets.map((socket) => ({ ...socket, point: !socket.boneId ? scalePoint(socket.point)
      : preserveSocketBones?.has(socket.boneId) ? socket.point : scaleOffset(socket.point) })),
  )
}

register(
  'game.inspect',
  'Read gameplay boxes and resolved sockets for one frame in untrimmed canvas pixels. Socket angles are clockwise degrees.',
  { ...asset, index: frameIndex.default(0) },
  { assetId: 'campfire', index: 0 },
  ({ p }, { assetId, index }) => {
    const a = findAsset(p, assetId)
    return { assetId, index, anchor: a.anchor, pivot: a.pivot, authoredSockets: a.gameSockets ?? [], boneIds: a.skeleton?.bones.map(({ id }) => id) ?? [], ...frameGameMetadata(a, index) }
  },
  'read',
)
