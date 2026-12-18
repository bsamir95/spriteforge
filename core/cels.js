// Linked cels share pixel content, never placement, opacity, or a skeleton pose.
export function setCelPixels(asset, frame, layerId, pixels) {
  const over = frame.overrides[layerId] ?? {}
  frame.overrides[layerId] = { ...over, pixels }
  if (!over.celLink) return
  for (const candidate of asset.frames) {
    if (candidate === frame) continue
    const other = candidate.overrides[layerId]
    if (other?.celLink === over.celLink) candidate.overrides[layerId] = { ...other, pixels }
  }
}

export function resetCelPixels(frame, layerId) {
  const { pixels, celLink, ...rest } = frame.overrides[layerId] ?? {}
  if (Object.keys(rest).length) frame.overrides[layerId] = rest
  else delete frame.overrides[layerId]
}
