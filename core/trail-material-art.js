import { bitmap, color, get, line, nearest, set } from './raster.js'
import { random } from './content.js'
import { mossyStoneTile } from './mossy-path-art.js'

const ramps = {
  grass: ['#52683a', '#5f7541', '#6c8148', '#7b8d51'],
  stone: ['#5e594b', '#716957', '#958a73', '#b6aa90'],
  soil: ['#63503f', '#81694e', '#947956', '#a88a61'],
}
const grassTufts = [
  [[-2, 1, 0], [-1, 1, 0], [0, 1, 0], [1, 1, 0], [-1, 0, 2], [0, 0, 2], [1, -1, 2], [2, -1, 2]],
  [[-2, 0, 0], [-1, 0, 0], [0, 0, 2], [1, 0, 0], [-1, -1, 2], [0, -1, 2], [0, -2, 2]],
  [[-2, 2, 0], [-1, 2, 0], [0, 2, 0], [1, 2, 0], [2, 1, 0], [-1, 1, 2], [0, 1, 2], [1, 1, 2], [2, 0, 2], [3, -1, 3]],
]
const soilMarks = [
  [[-2, 1, 0], [-1, 1, 0], [0, 1, 0], [-2, 0, 2], [-1, 0, 2], [0, 0, 2], [1, 0, 2], [2, -1, 2]],
  [[0, 1, 0], [1, 1, 0], [0, 0, 2], [1, 0, 2], [2, 0, 2]],
  [[-3, 1, 0], [-2, 1, 0], [-1, 1, 0], [0, 0, 2], [1, 0, 2], [2, 0, 2], [3, -1, 2], [4, -1, 2]],
]
const fissure = [[0, 0], [1, 2], [1, 4], [3, 5], [4, 8]]

function stamp(im, points, x, y, colors, flip) {
  for (const [dx, dy, tone] of points) {
    const px = x + dx * flip, py = y + dy
    if (px > 1 && px < im.w - 2 && py > 1 && py < im.h - 2) set(im, px, py, colors[tone])
  }
}

export function trailMaterialTile(material, size, seed, variant, style) {
  const snap = style.locked ? nearest(style.palette) : v => v
  const tones = (style.materials?.[material] ?? ramps[material]).map(hex => snap(color(hex)))
  const rand = random(seed ^ Math.imul(variant + 1, 0x27d4eb2d))
  if (material === 'stone') {
    const image = mossyStoneTile(size, seed, variant, style, { varied: true })
    if (variant === 1 || variant === 3) {
      const [dark, shade] = tones
      // The hairline crack stops at existing joints, and never touches a join.
      const x = (variant === 1 ? 7 : 18) + Math.floor(rand() * 4)
      const y = (variant === 1 ? 9 : 15) + Math.floor(rand() * 4)
      for (let i = 1; i < fissure.length; i++) {
        const [a,b] = fissure[i-1], [c,d] = fissure[i]
        line(x+a,y+b,x+c,y+d,(u,v) => {
          if (Math.min(u,v,size-1-u,size-1-v) < 3) return
          if (get(image,u,v).slice(0,3).reduce((s,n)=>s+n,0) <= dark[0]+dark[1]+dark[2]) return
          set(image,u,v,i===1 || i===4 ? shade : dark)
        })
      }
    }
    return image
  }
  const image = bitmap(size, size)
  for (let i = 0; i < image.data.length; i += 4) image.data.set(tones[1], i)
  const grass = material === 'grass'
  const patterns = grass ? grassTufts : soilMarks
  const desired = (grass ? [2, 4, 6, 3, 7] : [5, 8, 6, 8, 4])[variant % 5]
  if (!grass) {
    const wear = snap(color(variant % 2 ? '#8b7250' : '#70593f'))
    const shape = [[-4,1,0],[-3,0,0],[-2,0,0],[-1,0,0],[0,0,0],[1,-1,0],[2,-1,0],[3,-1,0],
      [-2,1,0],[-1,1,0],[0,1,0],[1,0,0],[2,0,0],[3,0,0],[4,-1,0],[5,-2,0]]
    for (let i = 0; i < 2 + (variant % 2); i++) {
      const x = 6 + Math.floor(rand() * (size - 12)), y = 6 + Math.floor(rand() * (size - 12))
      stamp(image, shape, x, y, [wear], rand() < .5 ? 1 : -1)
    }
  }
  const placed = []
  for (let attempt = 0; placed.length < desired && attempt < 80; attempt++) {
    const x = 3 + Math.floor(rand() * (size - 6)), y = 3 + Math.floor(rand() * (size - 6))
    if (placed.some(([u,v]) => Math.abs(u-x) + Math.abs(v-y) < 6)) continue
    placed.push([x,y])
    const shape = patterns[(attempt + variant) % patterns.length]
    stamp(image, shape, x, y, tones, rand() < .5 ? 1 : -1)
  }
  // A couple of very small pebbles or stray shoots, not random pixel noise.
  for (let i = 0; i < (grass ? variant % 3 : 3); i++) {
    const x = 4 + Math.floor(rand() * (size - 8)), y = 4 + Math.floor(rand() * (size - 8))
    stamp(image, [[0,0,2],[1,0,2],[1,1,0]], x, y, tones, 1)
  }
  return image
}
