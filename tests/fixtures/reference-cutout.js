import { bitmap, color, png, set } from '../../core/raster.js'

// Original synthetic lantern cutout. Smoked outer marks exercise alpha filtering.
export function referenceCutout() {
  const art = [
    '    oo     ', '   o  o    ', '   o  o    ', '   oooo    ',
    '  obbbbo   ', ' oooooooo  ', ' olggggo   ', ' ollttgo   ',
    ' oltttgo   ', ' ogtttgo   ', ' oggglgo   ', ' ogggggo   ',
    ' oooooooo  ', '  obbbbo   ', '   oooo    ',
  ]
  const colors = { o: '#36263a', b: '#8d513e', l: '#c7783d', g: '#f3c359', t: '#ffe08f' }
  const image = bitmap(80, 80)
  art.forEach((row, y) => [...row].forEach((letter, x) => {
    if (letter === ' ') return
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++)
      set(image, 20 + 4*x + i, 8 + 4*y + j, color(colors[letter]))
  }))
  for (let y = 3; y < 77; y++) set(image, 7, y, [140,92,61,35])
  return png(image)
}
