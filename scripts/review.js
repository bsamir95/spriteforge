import { render, styles } from '../sdk.js'
import { bitmap, blit, resize, decode, png } from '../core/raster.js'
import { writeFileSync, mkdirSync } from 'node:fs'
const dest = 'output/review'
mkdirSync(dest, { recursive: true })
const rows = [
  'oak',
  'pine',
  'cottage',
  'tower',
  'mushroom',
  'potion',
  'chest',
  'lantern',
  'gem',
  'cherry',
  'cloud',
  'rock',
  'flower',
  'palm',
  'bush',
  'grass',
  'fence',
  'cactus',
]
let page = 0
for (let i = 0; i < rows.length; i += 6) {
  const grid = bitmap(6 * 180, 6 * 180)
  for (let col = 0; col < 6; col++)
    for (let row = 0; row < 6; row++) {
      const kind = rows[i + row],
        style = Object.keys(styles)[col]
      let size = style === 'pixel' ? 64 : 164
      const o = {
        kind,
        style,
        seed: 57 + row + 13 * i,
        season: kind === 'pine' ? 'winter' : kind === 'oak' ? 'autumn' : 'summer',
        width: size,
        height: size,
      }
      const image = decode(render(o).png)
      let x = col * 180,
        y = row * 180
      for (let j = 0; j < 180; j++)
        for (let k = 0; k < 180; k++)
          grid.data.writeUInt32BE(
            col === 5 || col === 0 ? 0x222134ff : 0xf5f1eaff,
            ((y + j) * grid.w + x + k) * 4,
          )
      const dim = style === 'pixel' ? 128 : 164
      blit(grid, resize(image, dim, dim), x + (180 - dim) / 2, y + 4)
      const small = decode(render({ ...o, width: 32, height: 32 }).png)
      blit(grid, small, x + 2, y + 145)
    }
  writeFileSync(dest + '/' + (process.argv[2] || 'after') + '-' + page++ + '.png', png(grid))
}
