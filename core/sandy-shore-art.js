import { color } from "./raster.js"

// Cross-shore elevation bands, rather than bright outlines. The two terminal
// classes keep the original grass and water surfaces at all shared borders.
// Coordinates alter only interior pixels, so variants retain identical joins.
const sandDark = color('#716447')
const sand = color('#95845a')
const sandLight = color('#af9c6b')
const wetSand = color('#718d80')
const shallows = color('#4c8b87')
const shelf = color('#397480')
const darkGrass = color('#465d36')
export function sandyShorePixel(distance, foreground, background, x, y, size) {
  const taper = Math.min(x, y, size - 1 - x, size - 1 - y)
  const inside = taper >= 2
  const grain = ((Math.imul(x >> 1, 31) ^ Math.imul(y >> 1, 101)) >>> 0) & 15
  if (distance >= 1.4) return foreground
  if (distance >= .1) return inside && grain === 4 ? darkGrass : foreground
  if (distance >= -.6) return sandDark
  if (distance >= -2.5) return inside && grain < 4 ? sandLight : sand
  if (distance >= -3.5) return wetSand
  if (distance >= -6.1) return inside && distance < -5 && grain < 4 ? shelf : shallows
  if (distance >= -9.0) return inside && distance < -8 && grain < 5 ? background : shelf
  return background
}
