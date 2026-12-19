import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { studio } from '../../sdk.js'
import { bitmap, blit, decode, png, region } from '../../core/raster.js'

// Deliberately include a long straight section to reveal repeated rhythms,
// a narrow branch, inner/outer corners, two islands, and a broad open lawn.
export function trailGrid() {
  return Array.from({ length: 20 }, (_, y) => Array.from({ length: 32 }, (_, x) => {
    const center = x < 18 ? 9 : x < 25 ? 10 : 11
    const main = Math.abs(y - center) <= (x >= 12 && x < 19 ? 2 : 1)
    const branch = x >= 21 && x <= 23 && y >= 3 && y <= 9
    const square = x >= 5 && x <= 9 && y >= 12 && y <= 16 && !(x === 5 && y === 16)
    const join = x >= 7 && x <= 8 && y > 9 && y < 13
    return main || branch || square || join || x === 3 && y === 4 || x === 28 && y === 5 ? '1' : '0'
  }).join(''))
}
export async function terrainVarietyFixtures(dir) {
  const app = studio({ database: ':memory:' })
  const call = async (tool, args) => (await app.call(tool, args)).result
  try {
    await mkdir(dir, { recursive: true })
    const write = (name, data) => writeFile(join(dir, name), Buffer.from(data, 'base64'))
    const sets = ['grass-stone', 'grass-flagstone', 'grass-soil']
    const sheet = bitmap(160, 96)
    for (const materialPair of sets) {
      const args = { materialPair, seed: 271, grid: trailGrid() }
      const preview = await call('tileset.preview', args)
      const pack = await call('tileset.export', args)
      await write(materialPair + '.png', preview.data)
      if (materialPair !== 'grass-stone') {
        await write(materialPair + '.zip', pack.data)
        const atlas = decode(Buffer.from(preview.atlasData, 'base64'))
        const { variants, columns, recipe } = preview.tileset
        const row = recipe.foreground === 'stone' ? 1 : 2
        for (const [material, y] of [[recipe.foreground, row], ['grass', 0]]) {
          variants[material].forEach((id, i) => blit(sheet,
            region(atlas, id % columns * 32, Math.floor(id / columns) * 32, 32, 32), i * 32, y * 32))
        }
      }
      console.log(materialPair, preview.validation.status, preview.validation.variants)
    }
    await writeFile(join(dir, 'palette-tiles.png'), png(sheet))
  } finally { await app.close() }
}
if (process.argv[1]?.endsWith('terrain-variety.js')) {
  await terrainVarietyFixtures(process.argv[2] || 'output/terrain-variety')
}
