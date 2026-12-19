import { bitmap, blit, check } from './raster.js'
import { layout, roundedDistance } from './terrain.js'

const size = 32
const last = size - 1
const blob = layout('blob47')

// Preserve the source pixels. Both materials sample at the same local
// coordinates, so contour masks can switch materials without introducing
// colors. Exact opposing borders are required; no pixels are auto-repaired.
function validate(tile, label, palette) {
  check(tile.w === size && tile.h === size, label + ' must be 32×32')
  for (let i = 0; i < tile.data.length; i += 4) {
    check(tile.data[i + 3] === 255, label + ' must be fully opaque')
    palette.add(tile.data.readUIntBE(i, 3))
    check(palette.size <= 64, 'Both base tiles combined must use at most 64 colors')
  }
  const at = (x, y) => tile.data.readUInt32BE((y * size + x) * 4)
  for (let i = 0; i < size; i++) {
    check(at(i, 0) === at(i, last), label + ': north/south edges differ at pixel ' + (i + 1))
    check(at(0, i) === at(last, i), label + ': west/east edges differ at pixel ' + (i + 1))
  }
}

export function baseTileAtlas(foreground, background) {
  const palette = new Set()
  validate(foreground, 'Foreground tile', palette)
  validate(background, 'Background tile', palette)
  check(!foreground.data.equals(background.data), 'Foreground and background tiles must differ')
  const atlas = bitmap(blob.columns * size, 7 * size)
  for (const [id, mask] of blob.masks.entries()) {
    const col = (id % blob.columns) * size
    const row = Math.floor(id / blob.columns) * size
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const edge = [y, last - x, last - y, x]
      const tile = roundedDistance(mask, edge, size, 'blob47') >= 0 ? foreground : background
      const pixel = (y * size + x) * 4
      tile.data.copy(atlas.data, ((row + y) * atlas.w + col + x) * 4, pixel, pixel + 4)
    }
  }
  return blit(atlas, background, 0, size * 6)
}
