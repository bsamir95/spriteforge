import { asset, frameIndex, id, register } from './registry.js'
import { bitmap, blit, check, png, resize } from './raster.js'
import { findAsset, findLayer } from './store.js'
import { resetCelPixels } from './cels.js'

register('timeline.preview_cel',
  'Compare a painted frame (left) with its original base pixels (right). Both sides retain the same bone pose, transforms and visibility. Does not save.',
  { ...asset, index: frameIndex, layerId: id.optional() },
  { assetId: 'cottage', index: 0 },
  ({ p, store }, o) => {
    const a = findAsset(p, o.assetId), l = findLayer(a, o.layerId), f = a.frames[o.index]
    check(f, 'Unknown frame')
    const clean = { ...a, frames: a.frames.slice() }
    clean.frames[o.index] = { ...f, overrides: { ...f.overrides } }
    resetCelPixels(clean.frames[o.index], l.id)
    const s = Math.min(1, 512 / Math.max(a.width, a.height))
    const w = Math.max(1, Math.round(a.width * s)), h = Math.max(1, Math.round(a.height * s))
    const preview = bitmap(w * 2, h)
    blit(preview, resize(store.render(a, o.index), w, h), 0, 0)
    blit(preview, resize(store.render(clean, o.index), w, h), w, 0)
    const over = f.overrides[l.id]
    return { mimeType: 'image/png', fileName: 'cel-comparison.png', data: png(preview).toString('base64'),
      layerId: l.id, index: o.index, hasOverride: Boolean(over?.pixels), linked: Boolean(over?.celLink),
      panels: ['painted', 'base'] }
  }, 'read')
