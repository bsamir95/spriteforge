import { asset, frameIndex, int, register, z } from './registry.js'
import { bitmap, blit, check, png, resize } from './raster.js'
import { findAsset } from './store.js'

const lerp = (a, b, t) => a + (b - a) * t
const mixAngle = (a, b, t) => a + ((b - a + 540) % 360 - 180) * t
const vector = (a, b, t) => a.map((value, axis) => lerp(value, b[axis], t))

function morph(a, b, t, diagnostics) {
  const poses = {}
  for (const id of new Set([...Object.keys(a.bonePose ?? {}), ...Object.keys(b.bonePose ?? {})])) {
    const f = a.bonePose?.[id] ?? {}, g = b.bonePose?.[id] ?? {}
    poses[id] = { x: lerp(f.x ?? 0, g.x ?? 0, t), y: lerp(f.y ?? 0, g.y ?? 0, t),
      degrees: mixAngle(f.degrees ?? 0, g.degrees ?? 0, t) }
  }
  const targets = {}
  for (const id of new Set([...Object.keys(a.ikTargets ?? {}), ...Object.keys(b.ikTargets ?? {})])) {
    const f = a.ikTargets?.[id], g = b.ikTargets?.[id]
    if (Array.isArray(f) && Array.isArray(g)) targets[id] = vector(f, g, t)
    else if (f?.boneId && f.boneId === g?.boneId && Boolean(f.align) === Boolean(g.align))
      targets[id] = { ...f, offset: vector(f.offset, g.offset, t) }
    else {
      diagnostics.add(id)
      const target = t < .5 ? f : g
      if (target) targets[id] = target
    }
  }
  return { ...(t < .5 ? a : b), bonePose: poses, ikTargets: targets }
}

register('timeline.preview_transition',
  'Preview a transition between two frames as a PNG strip. Interpolate matching skeleton targets, or crossfade raster frames. Does not change authored frames.',
  { ...asset, from: frameIndex, to: frameIndex, count: int(3, 12).default(5), mode: z.enum(['pose', 'crossfade']).default('pose') },
  { assetId: 'cottage', from: 0, to: 1 },
  ({ p, store }, o) => {
    const a = findAsset(p, o.assetId), from = a.frames[o.from], to = a.frames[o.to]
    check(from && to && o.from !== o.to, 'Choose two different existing frames')
    check(o.mode !== 'pose' || a.skeleton, 'Choose crossfade for artwork without a skeleton')
    check(a.width * a.height * o.count <= 24000000, 'Preview fewer samples or a smaller canvas')
    const scale = Math.min(1, 240 / Math.max(a.width, a.height))
    const w = Math.max(1, Math.round(a.width * scale)), h = Math.max(1, Math.round(a.height * scale))
    const strip = bitmap(w * o.count, h)
    const left = resize(store.render(a, o.from), w, h), right = resize(store.render(a, o.to), w, h)
    const snappedTargets = new Set()
    for (let i = 0; i < o.count; i++) {
      const t = i / (o.count - 1)
      let rendered
      if (!i || i === o.count - 1) rendered = i ? right : left
      else if (o.mode === 'pose') {
        const temporary = { ...a, frames: [morph(from, to, t, snappedTargets)] }
        rendered = resize(store.render(temporary), w, h)
      } else {
        rendered = bitmap(w, h)
        for (let px = 0; px < rendered.data.length; px += 4) {
          const a1 = left.data[px + 3], a2 = right.data[px + 3], alpha = lerp(a1, a2, t)
          if (alpha <= 0) continue
          for (let channel = 0; channel < 3; channel++)
            rendered.data[px + channel] = Math.round(lerp(left.data[px + channel] * a1, right.data[px + channel] * a2, t) / alpha)
          rendered.data[px + 3] = Math.round(alpha)
        }
      }
      blit(strip, rendered, i * w, 0)
    }
    return { mimeType: 'image/png', fileName: 'transition-preview.png', data: png(strip).toString('base64'),
      size: [w, h], count: o.count, mode: o.mode, snappedTargets: [...snappedTargets] }
  }, 'read')
