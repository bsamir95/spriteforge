export function clipFrameIndices(asset, tag) {
  return asset.frames.flatMap((frame, index) => (frame.tag === tag ? [index] : []))
}

export function clipSettings(asset, tag) {
  return asset.clips?.find((clip) => clip.tag === tag)
}

export function clipOrder(asset, tag) {
  return clipSettings(asset, tag)?.order ?? clipFrameIndices(asset, tag)
}
