import { asset, int, label, register, result, z } from './registry.js'
import { findAsset } from './store.js'
import { bitmap, blit, bounds, check, png, region, resize } from './raster.js'
import { clipOrder, clipSettings } from './clips.js'
import { frameGameMetadata, gameFrameSchema } from './game-metadata.js'

const input = { ...asset, tag: label, alphaThreshold: int(0, 254).default(0), padding: int(0, 64).default(0) }
const example = { assetId: 'character', tag: 'walk', alphaThreshold: 10, padding: 1 }

function prepare({ p, store }, o) {
  const a = findAsset(p, o.assetId)
  const play = clipOrder(a, o.tag)
  check(play.length, 'Choose an existing clip with frames')
  const indices = [...new Set(play)]
  check(a.width * a.height * indices.length * Math.max(1, a.layers.length) <= 64000000 &&
    a.width * a.height * indices.length <= 12000000, 'Clip cleanup exceeds the pixel work budget; choose a smaller clip')
  const before = new Map(), after = new Map()
  let x0 = a.width, y0 = a.height, x1 = 0, y1 = 0, removedPixels = 0, blankFrames = 0
  for (const index of indices) {
    const src = store.render(a, index), out = { ...src, data: Buffer.from(src.data) }
    if (o.alphaThreshold) {
      for (let i = 3; i < out.data.length; i += 4) if (out.data[i] && out.data[i] <= o.alphaThreshold) {
        out.data.fill(0, i - 3, i + 1)
        removedPixels++
      }
    }
    const box = bounds(out)
    if (box) {
      x0 = Math.min(x0, box.x); x1 = Math.max(x1, box.x + box.w)
      y0 = Math.min(y0, box.y); y1 = Math.max(y1, box.y + box.h)
    } else blankFrames++
    before.set(index, src); after.set(index, out)
  }
  check(blankFrames !== indices.length, 'No painted pixels remain at this threshold')
  const resolvePoint = (point, fallback) => (point ?? fallback).map((value, i) => value * (i ? a.height : a.width))
  const anchor = resolvePoint(a.anchor, [.5, 1])
  const pivot = resolvePoint(a.pivot, [.5, .5])
  // Keep the source's alignment points on the cropped canvas; never clamp a pivot to a different position.
  for (const [x, y] of [anchor, pivot]) {
    check(Number.isFinite(x) && Number.isFinite(y) && x >= 0 && x <= a.width && y >= 0 && y <= a.height,
      'Clip cleanup requires canvas-relative anchor and pivot within the source')
    x0 = Math.min(x0, Math.floor(x)); x1 = Math.max(x1, Math.ceil(x))
    y0 = Math.min(y0, Math.floor(y)); y1 = Math.max(y1, Math.ceil(y))
  }
  const x = Math.max(0, x0 - o.padding), y = Math.max(0, y0 - o.padding)
  const width = Math.min(a.width, x1 + o.padding) - x, height = Math.min(a.height, y1 + o.padding) - y
  const crop = { x, y, width, height }
  const cropImage = (image) => region(image, x, y, width, height)
  const normalize = ([u,v]) => [(u-x)/width,(v-y)/height]
  const reposition = (value) => ({ ...value, x: value.x-x, y: value.y-y })
  const gameplay = new Map(indices.map((index) => {
    const { hitboxes, hurtboxes, sockets } = frameGameMetadata(a, index)
    if (!hitboxes?.length && !hurtboxes?.length && !sockets?.length) return [index, undefined]
    return [index, gameFrameSchema.parse({
      hitboxes: (hitboxes ?? []).map(reposition), hurtboxes: (hurtboxes ?? []).map(reposition),
      ...(sockets?.length ? { resolvedSockets: sockets.map(reposition) } : {}),
    })]
  }))
  return {
    a, before, after, indices, play, cropImage, gameplay, reposition,
    meta: { crop, beforeSize: [a.width,a.height], afterSize: [width,height], removedPixels, blankFrames,
      uniqueFrames: indices.length, playbackFrames: play.length, anchor: normalize(anchor), pivot: normalize(pivot),
      cropped: width !== a.width || height !== a.height,
      paddingLimited: x0 - o.padding < 0 || y0 - o.padding < 0 || x1 + o.padding > a.width || y1 + o.padding > a.height,
      bakedRaster: true },
  }
}
register('clip_cleanup.preview', 'Preview a common crop, optional alpha cleanup and explicit raster bake on all clip drawings. No writes.',
  input, example, (c, o) => {
    const d = prepare(c, o)
    const n = Math.min(4, d.play.length)
    const samples = Array.from({ length: n }, (_,i) => d.play[n === 1 ? 0 : Math.round(i * (d.play.length - 1) / (n - 1))])
    const scale = Math.min(1, 112 / Math.max(d.a.width, d.a.height))
    const w = Math.max(1,Math.round(d.a.width * scale)), h = Math.max(1,Math.round(d.a.height * scale))
    const cw = Math.max(1,Math.round(d.meta.crop.width * scale)), ch = Math.max(1,Math.round(d.meta.crop.height * scale))
    const sheet = bitmap(w * n, h + ch + 4)
    for (const [i,index] of samples.entries()) {
      blit(sheet, resize(d.before.get(index),w,h), i*w, 0)
      blit(sheet, resize(d.cropImage(d.after.get(index)),cw,ch), i*w, h+4)
    }
    return { data:png(sheet).toString('base64'), mimeType:'image/png', fileName:'clip-cleanup.png', metadata: { ...d.meta, samples } }
  }, 'read')

register('clip_cleanup.create_copy', 'Create a separate editable raster clip copy, baking existing rigs and layers without changing the source.',
  { ...input, name: label.optional(), acknowledgeRasterBake: z.literal(true) },
  { ...example, acknowledgeRasterBake: true }, (c, o) => {
    const d = prepare(c, o)
    const first = d.cropImage(d.after.get(d.indices[0]))
    const copied = c.store.add(c.p, o.name ?? d.a.name.slice(0, 80) + ' cleaned clip', d.a.category,
      [{ name:'Cleaned artwork', image:first }], {
        source:'Clip cleanup',
        references:[d.a.id],
        license:d.a.license, provenance:d.a.provenance,
        styleId:d.a.styleId, styleVersion:d.a.styleVersion,
        pixelScale:d.a.pixelScale, perspective:d.a.perspective,
        anchor:d.meta.anchor, pivot:d.meta.pivot,
        ...(d.a.collision ? { collision:d.reposition(d.a.collision) } : {}),
      })
    const [layer] = copied.layers
    copied.frames = d.indices.map((index) => {
      const { duration, tag, event, sfx } = d.a.frames[index]
      const gameplay = d.gameplay.get(index)
      return { duration, tag, ...(event !== undefined ? { event } : {}), ...(sfx ? { sfx:structuredClone(sfx) } : {}),
        overrides:{ [layer.id]:{ pixels:c.store.put(d.cropImage(d.after.get(index))) } },
        ...(gameplay ? { gameplay } : {}) }
    })
    const settings = clipSettings(d.a, o.tag)
    const order = new Map(d.indices.map((index, i) => [index,i]))
    copied.clips = [{
      tag:o.tag, direction:settings?.direction ?? 'none', loop:settings?.loop ?? true,
      order:d.play.map((index) => order.get(index)),
    }]
    return { ...result(copied), layerId:layer.id, metadata:d.meta }
  })
