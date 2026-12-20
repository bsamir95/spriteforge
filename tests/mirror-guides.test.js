import test from 'node:test'
import assert from 'node:assert/strict'
import { mirrorGuidePercent, mirrorGuideValue, onCanvasAxis } from '../public/mirror-guides.js'

test('mirror guides align with exact pixel centers and half-step gaps across zooms', () => {
  assert.equal(mirrorGuidePercent(7.5, 16), 50)
  assert.equal(mirrorGuidePercent(4.5, 16), 31.25)
  assert.equal(mirrorGuidePercent(8, 17), 50)
  for (const css of [17, 113, 512]) {
    const x = css * mirrorGuidePercent(4.5, 16) / 100
    assert.ok(Math.abs(mirrorGuideValue(x, css, 16) - 4.5) < 1e-12)
  }
  assert.equal(mirrorGuidePercent(-20, 16), 0)
  assert.equal(mirrorGuidePercent(20, 16), 100)
  assert.equal(onCanvasAxis(-3, 16), 0)
  assert.equal(onCanvasAxis(16.2, 16), 15)
  assert.equal(onCanvasAxis(6.28, 16), 6.5)
})
