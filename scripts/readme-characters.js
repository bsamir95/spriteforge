// Small and reproducible README illustration from actual generated character frames.
import assert from 'node:assert/strict'
import { writeFileSync } from 'node:fs'
import { Resvg } from '@resvg/resvg-js'
import { Engine } from '../core/index.js'
import { blit, decode, png, resize } from '../core/raster.js'

const engine = new Engine(':memory:')
const directions = ['down', 'left', 'right', 'up']
const roles = [['Farmer', 'farmer'], ['Temple Knight', 'temple-knight'], ['Orc', 'orc']]
const x = (col) => 174 + col * 126
const y = (row) => 79 + row * 102
const text = (x, y, body, opts = '') => '<text x="' + x + '" y="' + y + '" ' + opts + '>' + body + '</text>'
const svg = [
  '<rect width="700" height="405" rx="18" fill="#162135"/>',
  text(25, 37, 'One studio. Three character templates.', 'font-weight="700" font-size="21" fill="#fae7c4"'),
  ...['Front', 'Left', 'Right', 'Back'].map((label, col) =>
    text(x(col) + 55, 66, label, 'fill="#d5dce8" text-anchor="middle" font-size="14"')),
  ...roles.flatMap(([role], row) => [
    text(25, y(row) + 47, role, 'fill="#fae7c4" font-size="16" font-weight="700"'),
    ...directions.map((_, col) => '<rect x="' + x(col) + '" y="' + y(row) +
      '" width="110" height="90" rx="8" fill="#233449" stroke="#3a506b"/>'),
  ]),
  text(25, 389, 'Actual idle frames at 2x. Each facing remains editable.', 'fill="#d5dce8" font-size="13"'),
].join('')
try {
  const board = decode(Buffer.from(new Resvg('<svg xmlns="http://www.w3.org/2000/svg" width="700" height="405" font-family="Arial,sans-serif">' + svg + '</svg>').render().asPng()))
  for (const [row, [, archetype]] of roles.entries()) {
    const result = engine.call('generator.create_character', { motion: 'modular-study', facing: 'all', archetype }, 'showcase')
    assert.ok(result.ok, result.error?.message)
    const { p } = engine.store.load('woodland')
    for (const [col, facing] of directions.entries()) {
      const a = p.assets[result.result.directionSet.members[facing]]
      const frame = a.frames.findIndex(({ tag }) => tag === 'idle')
      assert.ok(frame >= 0)
      const cell = engine.store.render(a, frame)
      assert.ok(cell.data.some((v, index) => index % 4 === 3 && v))
      blit(board, resize(cell, 64, 64), x(col) + 23, y(row) + 10)
    }
  }
  writeFileSync(new URL('../docs/images/character-templates.png', import.meta.url), png(board))
} finally {
  engine.store.db.close()
}
