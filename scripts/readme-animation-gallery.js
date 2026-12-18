import assert from 'node:assert/strict'
import { mkdirSync, writeFileSync } from 'node:fs'
import { Resvg } from '@resvg/resvg-js'
import { PNG } from 'pngjs'
import { Engine } from '../core/index.js'
import { clipOrder } from '../core/clips.js'
import { gif } from '../core/pack.js'
import { blit, decode, resize } from '../core/raster.js'

const studio = new Engine(':memory:')
const folder = new URL('../docs/images/animation-gallery/', import.meta.url)
const variants = [
  ['Copperfield Keeper', 'FARMER', { archetype: 'farmer', character: 'orchard-keeper', outfit: '#875636', hood: '#496d56', hair: '#a25538', hairstyle: 'long', showScarf: false }],
  ['Harbor Sentinel', 'TEMPLE KNIGHT', { archetype: 'temple-knight', outfit: '#44716e', scarf: '#397d78', feather: false, backpack: false }],
  ['Ashridge Bruiser', 'ORC', { archetype: 'orc', outfit: '#825446', skin: '#93a960', bodyShape: 'compact', backpack: false }],
  ['Lantern Courier', 'TRAVELER', { archetype: 'female', outfit: '#4b647d', hood: '#7b493e', hair: '#483049', handProp: 'lantern', showScarf: false, feather: false, backpack: false }],
]
const knight = new Set(['attack', 'heavy-attack', 'block', 'hurt', 'ko'])
const orc = new Set(['run', 'sprint', 'dodge', 'push', 'pull', 'death'])
const courier = new Set(['carry-idle', 'carry-walk', 'jump', 'sit', 'open', 'wave', 'laugh', 'cry', 'talk'])
const view = ['down', 'right', 'up']
const ink = ['#f3c584', '#a6d6de', '#d9df9d', '#f4ae9f']
const back = ['#3a302b', '#253c49', '#303a2b', '#44303c']
const label = (x, y, content, color = '#edf2f7', size = 12, extra = '') =>
  '<text x="' + x + '" y="' + y + '" fill="' + color + '" font-size="' + size + '" ' + extra + '>' + content + '</text>'
const round = (x, y, w, h, r, fill, stroke = fill) =>
  '<rect x="' + x + '" y="' + y + '" width="' + w + '" height="' + h + '" rx="' + r + '" fill="' + fill + '" stroke="' + stroke + '"/>'
const X = (i) => 27 + 434 * (i % 2)
const Y = (i) => 83 + 195 * Math.floor(i / 2)
const svg = [
  round(0, 0, 900, 496, 19, '#111a2a'),
  label(27, 43, 'Spriteforge  /  Character wardrobe', '#f9e9ca', 25, 'font-weight="700"'),
  label(27, 65, 'Four presets made with editable layers. Real idle frames, shown at 3x.', '#c5d3df', 13),
  ...variants.flatMap(([name, role], i) => [
    round(X(i), Y(i), 411, 176, 14, '#202b3d', '#3b4e64'),
    label(X(i) + 15, Y(i) + 26, name, ink[i], 17, 'font-weight="700"'),
    label(X(i) + 395, Y(i) + 25, role, '#c2cede', 10, 'text-anchor="end"'),
    ...view.flatMap((direction, col) => {
      const x = X(i) + 16 + 130 * col
      return [
        round(x, Y(i) + 37, 119, 104, 8, back[i], '#526171'),
        label(x + 59, Y(i) + 159, {down: 'Front', right: 'Side', up: 'Back'}[direction], '#dce5ee', 11, 'text-anchor="middle"'),
      ]
    }),
  ]),
  label(27, 474, 'Copper workwear  /  sea-green armor  /  compact orc frame  /  lantern and long hair', '#b7c9da', 12),
].join('')

try {
  mkdirSync(folder, { recursive: true })
  const avatars = variants.map(([name, , options]) => {
    const response = studio.call('generator.create_character', {
      ...options, name, motion: 'modular-study', facing: 'all', actionPack: 'extended',
    }, 'readme-gallery')
    assert.ok(response.ok, response.error?.message)
    return response.result.directionSet.members
  })
  const { p } = studio.store.load('woodland')
  const get = (i, direction) => p.assets[avatars[i][direction]]
  const board = decode(Buffer.from(new Resvg(
    '<svg xmlns="http://www.w3.org/2000/svg" width="900" height="496" font-family="DejaVu Sans,sans-serif">' + svg + '</svg>',
  ).render().asPng()))
  for (const i of variants.keys()) for (const [j, direction] of view.entries()) {
    const a = get(i, direction)
    const first = studio.store.render(a, clipOrder(a, 'idle')[0])
    assert.ok(first.data.some((alpha, k) => k % 4 === 3 && alpha))
    blit(board, resize(first, 96, 96), X(i) + 28 + j * 130, Y(i) + 40)
  }
  writeFileSync(new URL('../character-wardrobe.png', folder), PNG.sync.write({ width: board.w, height: board.h, data: board.data },
    { deflateLevel: 9, deflateStrategy: 0 }))

  const clips = get(0, 'right').clips
  assert.equal(clips.length, 37)
  assert.equal(new Set(clips.map(({ tag }) => tag)).size, clips.length)
  for (const { tag } of clips) {
    const character = knight.has(tag) ? 1 : orc.has(tag) ? 2 : courier.has(tag) ? 3 : 0
    const direction = ['wave', 'laugh', 'cry', 'talk', 'plant', 'harvest', 'water'].includes(tag) ? 'down' : 'right'
    const asset = get(character, direction)
    const order = clipOrder(asset, tag)
    assert.ok(order.length > 1, tag)
    const frames = order.map(frame => ({ asset, frame, image: studio.store.render(asset, frame) }))
    assert.ok(frames.every(({ image }) => image.data.some((alpha, k) => k % 4 === 3 && alpha)), tag)
    // Gallery loops for convenience. The source game's loop/one-shot setting is not changed.
    writeFileSync(new URL(tag + '.gif', folder), gif(frames, 4, true))
  }
  console.log('Generated a 12-sprite wardrobe and ' + clips.length + ' previews from native Spriteforge frames.')
} finally {
  studio.store.db.close()
}
