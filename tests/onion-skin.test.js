import test from 'node:test'
import assert from 'node:assert/strict'
import { onionNeighbors, onionPreferences } from '../public/onion-skin.js'

test('onion neighbors respect the chosen playback occurrence and never cross a clip boundary', () => {
  const order = [1, 3, 1, 0, 4]
  assert.deepEqual(onionNeighbors(order, 0, 3, 3), [
    { frame: 0, side: 'next', distance: 3 },
    { frame: 3, side: 'next', distance: 1 },
  ])
  assert.deepEqual(onionNeighbors(order, 2, 1, 2), [
    { frame: 4, side: 'next', distance: 2 },
    { frame: 3, side: 'previous', distance: 1 },
    { frame: 0, side: 'next', distance: 1 },
  ])
  assert.deepEqual(onionNeighbors(order, 4, 0, 3), [])
  assert.deepEqual(onionNeighbors(order, -1, 3, 3), [])
})

test('duplicate frames appear only once in the closest direction, with independent counts and bounded preferences', () => {
  assert.deepEqual(onionNeighbors([1, 3, 4, 1, 3], 2, 2, 2), [
    { frame: 3, side: 'previous', distance: 1 },
    { frame: 1, side: 'next', distance: 1 },
  ])
  assert.deepEqual(onionPreferences(null), { previous: 1, next: 1, opacity: 35 })
  assert.deepEqual(onionPreferences({ previous: 4, next: -1, opacity: 1000 }), { previous: 3, next: 0, opacity: 100 })
  assert.deepEqual(onionPreferences({ previous: 0, next: 3, opacity: 0 }), { previous: 0, next: 3, opacity: 0 })
})
