import { renderArt, styles, subjects } from '../core/illustration.js'
import { png, bitmap, blit } from '../core/raster.js'
import { writeFileSync, mkdirSync } from 'node:fs'
const kinds = Object.keys(subjects),
  n = 160
mkdirSync('output', { recursive: true })
for (let page = 0; page < 3; page++) {
  const result = bitmap(n * 6, n * 6)
  for (let col = 0; col < 6; col++)
    for (let row = 0; row < 6; row++) {
      const kind = kinds[page * 6 + row],
        style = Object.keys(styles)[col]
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++)
          result.data.writeUInt32BE(
            col === 5 ? 0x211e34ff : 0xf0eddaff,
            ((row * n + y) * result.w + col * n + x) * 4,
          )
      const o = {
        kind,
        style,
        seed: 221,
        shadow: true,
        width: n,
        height: n,
        detail: 1,
        wind: 0,
        thickness: 1,
        density: 1,
        trunk: 0.46,
        season: 'summer',
        resolution: 72,
      }
      const { image } = renderArt(o)
      blit(result, image, col * n, row * n)
    }
  writeFileSync('output/gallery-' + page + '.png', png(result))
}
