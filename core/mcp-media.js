// Transport-only media extraction. Ordering is part of the MCP wire contract:
// the primary PNG/ZIP precedes diagnostic images, audio, scene comparisons
// and the contact sheet. The resolved tool name also covers system.invoke.
// Deliberately mutate the response result only after Engine execution, so
// binary content is sent once and neither full nor lean JSON duplicates it.
const previewFields = new Map([
  ['pixel_refinement.palette_preview', ['before']],
  ['native_contour.preview', ['layerData']],
  ...['reference_part.preview', 'reference_guided.preview', 'material_masks.preview',
    'material_masks.update_preview'].map(tool => [tool, ['mask']]),
  ...['material_brush.preview', 'material_brush_preset.preview', 'material_relief.preview',
    'material_brush_preset.remap_preview'].map(tool => [tool, ['before', 'after', 'changedMask']]),
  ...['reference_style.adapt_preview', 'reference_repair.preview', 'reference_plane.preview',
    'reference_multiface.preview', 'reference_rectify.preview'].map(tool =>
    [tool, ['before', 'after', 'changedMask', 'sourceMask', 'lostMask']]),
  ...['pixel_effect.preview', 'material_finish.preview', 'detail_contrast.preview',
    'material_ramp.preview', 'reference_style.preview', 'component_reshape.preview',
    'component_assembly.preview'].map(tool => [tool, ['before', 'after']]),
  ...['reference_component.preview', 'reference_component.reshape_preview'].map(tool =>
    [tool, ['before', 'component', 'rest', 'after']]),
])
const redundantDetail = new Set(['detail_contrast.preview', 'material_ramp.preview'])
const zipExports = new Set(['editable_asset.export', 'editable_kit.export'])
const pngContent = data => ({ type: 'image', mimeType: 'image/png', data })

export function takeMcpMedia(response, requestedName = response.tool) {
  const out = response.result
  const content = []
  if (!out) return content
  if (out.mimeType === 'image/png' && typeof out.data === 'string') {
    content.push(pngContent(out.data))
    delete out.data
  }
  if (zipExports.has(response.tool) && out.mimeType === 'application/zip' && typeof out.data === 'string') {
    const kind = response.tool.split('.')[0].replace('_', '-')
    content.push({ type: 'resource', resource: {
      uri: 'urn:spriteforge:' + kind + ':' + out.archiveSha256,
      mimeType: out.mimeType, blob: out.data,
    } })
    delete out.data
  }
  for (const key of previewFields.get(response.tool) ?? []) {
    if (typeof out[key] !== 'string') continue
    content.push(pngContent(out[key]))
    delete out[key]
  }
  if (redundantDetail.has(response.tool)) {
    delete out.detailBefore
    delete out.detailAfter
  }
  if (out.mimeType === 'audio/wav') {
    content.push({ type: 'audio', mimeType: 'audio/wav', data: out.data })
    delete out.data
  }
  if (requestedName === 'scene.stage.compare_styles' || response.tool === 'scene.stage.compare_styles') {
    for (const item of out.items ?? []) {
      content.push(pngContent(item.data))
      delete item.data
    }
  }
  if (out.contactSheet) {
    content.push(pngContent(out.contactSheet))
    delete out.contactSheet
  }
  return content
}
