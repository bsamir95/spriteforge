import {test} from 'node:test'
import assert from 'node:assert/strict'
import {reshapeDifference} from '../public/component-reshape-panel.js'

test('reshape difference highlights only visible RGBA changes',()=>{
  const before=Uint8ClampedArray.from([
    6,7,8,0,  0,0,0,0,    80,95,70,255,  80,95,70,255,  90,95,70,255,  50,80,100,128,
  ])
  const after=Uint8ClampedArray.from([
    0,0,0,0,  12,5,8,255, 0,0,0,0,      81,95,70,255,  90,95,70,255,  50,80,100,129,
  ])
  const old=before.slice(),next=after.slice()
  const {data,counts}=reshapeDifference(before,after)
  assert.deepEqual(counts,{added:1,removed:1,modified:2})
  assert.deepEqual([...data],[
    0,0,0,0, 124,231,253,255, 255,104,158,255, 255,197,99,255, 38,40,29,255, 255,197,99,255,
  ])
  assert.deepEqual(before,old)
  assert.deepEqual(after,next)
  assert.throws(()=>reshapeDifference([0],[0]),/Invalid RGBA comparison/)
})
