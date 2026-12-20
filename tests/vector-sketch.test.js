import test from 'node:test'
import assert from 'node:assert/strict'
import {contourPath} from '../public/vector-sketch.js'
import {validFamilyPath} from '../core/style-family-schema.js'

test('canvas corners make a closed, editable Style Family contour',()=>{
  assert.equal(contourPath([]),null)
  assert.equal(contourPath([[0,0],[8,8],[16,16]]),null)
  const path=contourPath([[0,0],[16,0],[16,12],[0,12]])
  assert.equal(path,'M0 0 L16 0 L16 12 L0 12 Z')
  assert.ok(validFamilyPath(path))
})
