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

// Two disconnected regions share one exact swatch; the full sprite stays on its original grid.
export function sharedSwatchPotion() {
  const image = bitmap(32, 32)
  const outline = color('#39243a'), teal = color('#519142'), shine = color('#ffda90'), trim = color('#8b4f44')
  const rect = (left, right, top, bottom, rgba) => {
    for (let y = top; y <= bottom; y++) for (let x = left; x <= right; x++) set(image, x, y, rgba)
  }
  rect(12,19,2,9,outline)
  rect(13,18,3,8,trim)
  rect(14,17,5,7,teal)
  rect(13,18,9,12,outline)
  rect(9,22,12,25,outline)
  rect(7,24,15,25,outline)
  rect(9,22,26,28,outline)
  rect(11,20,29,29,outline)
  rect(10,21,13,24,shine)
  rect(8,23,16,24,shine)
  rect(12,19,13,22,teal)
  return png(image)
}
