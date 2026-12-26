import test from 'node:test'
import assert from 'node:assert/strict'
import { takeMcpMedia } from '../core/mcp-media.js'

const png = data => ({ type: 'image', mimeType: 'image/png', data })
const groups = [
  [['pixel_refinement.palette_preview'], ['before']],
  [['native_contour.preview'], ['layerData']],
  [['reference_part.preview', 'reference_guided.preview', 'material_masks.preview',
    'material_masks.update_preview'], ['mask']],
  [['material_brush.preview', 'material_brush_preset.preview', 'material_relief.preview',
    'material_brush_preset.remap_preview'], ['before', 'after', 'changedMask']],
  [['reference_style.adapt_preview', 'reference_repair.preview', 'reference_plane.preview',
    'reference_multiface.preview', 'reference_rectify.preview'],
    ['before', 'after', 'changedMask', 'sourceMask', 'lostMask']],
  [['pixel_effect.preview', 'material_finish.preview', 'detail_contrast.preview',
    'material_ramp.preview', 'reference_style.preview', 'component_reshape.preview',
    'component_assembly.preview'], ['before', 'after']],
  [['reference_component.preview', 'reference_component.reshape_preview'],
    ['before', 'component', 'rest', 'after']],
]
test('every existing diagnostic media route preserves ordered payloads and non-media metadata', () => {
  const keys = [...new Set(groups.flatMap(([, fields]) => fields))]
  for (const [tools, fields] of groups) for (const tool of tools) {
    const result = {
      mimeType: 'image/png', data: 'primary', contactSheet: 'sheet',
      ...Object.fromEntries(keys.map(key => [key, 'image:' + key])),
      detailBefore: 'detail-before', detailAfter: 'detail-after',
      fingerprint: 'pin', review: { accepted: false },
    }
    const expectedRemaining = structuredClone(result)
    delete expectedRemaining.data
    delete expectedRemaining.contactSheet
    for (const key of fields) delete expectedRemaining[key]
    if (['detail_contrast.preview', 'material_ramp.preview'].includes(tool)) {
      delete expectedRemaining.detailBefore
      delete expectedRemaining.detailAfter
    }
    for (const request of [tool, 'system.invoke']) {
      const response = { tool, ok: true, result: structuredClone(result) }
      assert.deepEqual(takeMcpMedia(response, request),
        ['primary', ...fields.map(key => 'image:' + key), 'sheet'].map(png), tool)
      assert.deepEqual(response.result, expectedRemaining, tool)
    }
  }
})
test('editable archive resources preserve URI, binary, order and unrelated ZIP metadata', () => {
  for (const [tool, kind] of [['editable_asset.export','editable-asset'], ['editable_kit.export','editable-kit']]) {
    const response = { tool, result: { mimeType: 'application/zip', data: 'zip', archiveSha256: 'hash', fileName: 'file.zip' } }
    assert.deepEqual(takeMcpMedia(response, 'system.invoke'), [{
      type: 'resource', resource: { uri: 'urn:spriteforge:' + kind + ':hash', mimeType: 'application/zip', blob: 'zip' },
    }])
    assert.deepEqual(response.result, { mimeType: 'application/zip', archiveSha256: 'hash', fileName: 'file.zip' })
  }
  const general = { tool: 'export.asset', result: { mimeType: 'application/zip', data: 'retained' } }
  assert.deepEqual(takeMcpMedia(general), [])
  assert.equal(general.result.data, 'retained')
})
test('audio, comparison items, contact sheet and missing/non-string fields retain the legacy contract', () => {
  const audio = { tool: 'frame_sfx.preview', result: { mimeType: 'audio/wav', data: 'wav', duration: 20 } }
  assert.deepEqual(takeMcpMedia(audio), [{ type: 'audio', mimeType: 'audio/wav', data: 'wav' }])
  assert.deepEqual(audio.result, { mimeType: 'audio/wav', duration: 20 })
  for (const request of ['scene.stage.compare_styles','system.invoke']) {
    const compare = { tool: 'scene.stage.compare_styles', result: {
      items: [{ name: 'A', data: 'a' }, { name: 'B', data: 'b' }], contactSheet: 'sheet',
    } }
    assert.deepEqual(takeMcpMedia(compare, request), ['a','b','sheet'].map(png))
    assert.deepEqual(compare.result, { items: [{ name: 'A' }, { name: 'B' }] })
  }
  const missing = { tool: 'reference_plane.preview', result: { before: null, after: 20, changedMask: 'mask' } }
  assert.deepEqual(takeMcpMedia(missing), [png('mask')])
  assert.deepEqual(missing.result, { before: null, after: 20 })
  const unknown = { tool: 'unrelated.preview', result: { before: 'unchanged', data: 'unchanged', contactSheet: '' } }
  assert.deepEqual(takeMcpMedia(unknown), [])
  assert.deepEqual(unknown.result, { before: 'unchanged', data: 'unchanged', contactSheet: '' })
  assert.deepEqual(takeMcpMedia({ tool: 'reference_plane.preview', ok: false, error: { code: 'INVALID' } }), [])
})
