import { clipFrameIndices } from './clips.js'
import { check } from './raster.js'

export function validateClip(asset, { tag, order }) {
  const indices = clipFrameIndices(asset, tag)
  check(indices.length, 'Clip tag has no frames')
  if (order) {
    const included = new Set(order)
    check(
      order.length <= 240 &&
        order.every((index) => asset.frames[index]?.tag === tag) &&
        indices.every((index) => included.has(index)),
      'Frame order must include every frame in the clip and only frames with its tag',
    )
  }
}

export function validateClips(asset) {
  if (!asset.clips) return
  check(new Set(asset.clips.map((clip) => clip.tag)).size === asset.clips.length, 'Duplicate clip tag')
  for (const clip of asset.clips) validateClip(asset, clip)
}

// Keep custom playback attached to the same drawings when timeline indices change.
export function updateClipOrders(asset, previousFrames) {
  if (!asset.clips?.length) return
  const byFrame = new Map(asset.frames.map((frame, index) => [frame, index]))
  asset.clips = asset.clips.filter((clip) => {
    const indices = clipFrameIndices(asset, clip.tag)
    if (!indices.length) return false
    if (clip.order) {
      const order = clip.order
        .map((index) => byFrame.get(previousFrames[index]))
        .filter((index) => asset.frames[index]?.tag === clip.tag)
      const included = new Set(order)
      clip.order = [...order, ...indices.filter((index) => !included.has(index))]
      validateClip(asset, clip)
    }
    return true
  })
}
