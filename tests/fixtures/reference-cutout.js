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

// Original opaque screenshot-style potion. It is a fixture, not a provider output.
export function flatPotionReference() {
  const art = [
    '     bbb     ', '    blllb    ', '    bttlb    ', '    olllo    ',
    '    olllo    ', '   ollgglo   ', '  ollgggllo  ', ' ollgggigglo ',
    ' ollgiiigglo ', ' ogggigggglo ', ' ogggggggglo ', ' ollgggggllo ',
    '  oollglloo  ', '    ooooo    ',
  ]
  const colors = { o: '#39243a', b:'#8b4f44', l:'#cf813f', t:'#ffda90', g:'#e97759', i:'#ffab73' }
  const image = bitmap(80,80)
  for(let y=0;y<80;y++) for(let x=0;x<80;x++) set(image,x,y,[94+(x%3),169+(y%3),153,255])
  art.forEach((row,y)=>[...row].forEach((letter,x)=>{
    if (letter === ' ') return
    for(let j=0;j<4;j++) for(let i=0;i<4;i++) set(image,14+4*x+i,12+4*y+j,color(colors[letter]))
  }))
  return png(image)
}
