import { bitmap, color, png, set } from '../../../core/raster.js'

// Original pixel fixture. A period of 31 repeats both edge rows/columns
// exactly without replacing the first or last row of either source.
export function brickPair() {
  const brick = ['#4b3433', '#794737', '#a66046', '#b77552', '#d19064'].map(color)
  const dirt = ['#3a302a', '#543e32', '#70523b', '#8a6849'].map(color)
  const foreground = bitmap(32, 32), background = bitmap(32, 32)
  for (let yy = 0; yy < 32; yy++) for (let xx = 0; xx < 32; xx++) {
    const x = xx % 31, y = yy % 31
    const row = Math.floor(y * 4 / 31)
    const bed = [0, 7, 15, 23].includes(y)
    const shifted = (x + (row % 2 ? 7 : 0)) % 31
    const joint = [0, 15].includes(shifted)
    const brickTone = (row * 7 + Math.floor(shifted / 15) * 5) % 3
    const face = [1, 8, 16, 24].includes(y) ? 4 : 1 + brickTone
    const speckle = (x * 23 + y * 17 + x * y * 3) % 71
    set(foreground, xx, yy, brick[bed || joint ? 0 : speckle < 4 ? Math.max(1, face - 1) : face])
    set(background, xx, yy, dirt[speckle < 6 ? 0 : speckle < 11 ? 3 : speckle % 5 ? 1 : 2])
  }
  return {
    foreground, background,
    baseTiles: { foregroundPng: png(foreground).toString('base64'), backgroundPng: png(background).toString('base64') },
  }
}
