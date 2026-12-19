import assert from 'node:assert/strict'
import { readFileSync, writeFileSync } from 'node:fs'
import { Engine } from '../../../core/index.js'
import { maskAt } from '../../../core/terrain.js'
import './make-fixture.js'

const out = 'output/authored-atlas/'
const engine = new Engine(':memory:')
try {
  const png = readFileSync(out + 'source-atlas.png').toString('base64')
  const grid = Array.from({ length: 14 }, (_, y) => Array.from({ length: 24 }, (_, x) => {
    const plaza = x >= 6 && x <= 15 && y >= 4 && y <= 10 && !(x === 7 && y === 5)
    const left = x < 8 && y >= 7 && y <= 8, right = x >= 14 && y >= 7 && y <= 8
    const north = x >= 13 && x <= 14 && y >= 1 && y <= 5, south = x >= 10 && x <= 11 && y >= 9 && y <= 12
    return plaza || left || right || north || south ? '1' : '0'
  }).join(''))
  assert.equal(maskAt(grid, 8, 6), 127)
  for (const [name, assignments] of [['default-role-map', []], ['authored-atlas-map', [{ mask: 127, tileId: 49 }]]]) {
    const r = engine.call('tileset.export', { authored: { png, assignments }, grid })
    assert.ok(r.ok, r.error?.message)
    writeFileSync(out + name + '.zip', Buffer.from(r.result.data, 'base64'))
    console.log(name, r.result.validation.pairsChecked, 'seam pairs', r.result.map.sha256.png)
  }
} finally { engine.store.db.close() }
