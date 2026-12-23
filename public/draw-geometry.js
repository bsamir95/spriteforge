// Coordinates refer to pixel centers; integer and half-integer axes both map to whole pixels.
export function mirrorPoints(x, y, mode, axisX, axisY, point) {
  point(x, y)
  const u = 2 * axisX - x, v = 2 * axisY - y
  if (mode === 'x' || mode === 'both') point(u, y)
  if (mode === 'y' || mode === 'both') point(x, v)
  if (mode === 'both') point(u, v)
}

export function rasterLine(x, y, u, v, point) {
  const dx = Math.abs(u-x), dy = -Math.abs(v-y), sx = x < u ? 1 : -1, sy = y < v ? 1 : -1
  let err = dx + dy
  for (;;) {
    point(x, y)
    if (x === u && y === v) break
    const e = 2 * err
    if (e >= dy) { err += dy; x += sx }
    if (e <= dx) { err += dx; y += sy }
  }
}

export function pencilPoints(points, perfect, point) {
  let a, b
  function visit(x, y) {
    if (b && b[0] === x && b[1] === y) return
    if (!perfect) { point(x, y); return }
    if (b && a && Math.abs(a[0]-x) === 1 && Math.abs(a[1]-y) === 1 &&
        Math.abs(a[0]-b[0]) + Math.abs(a[1]-b[1]) === 1 &&
        Math.abs(b[0]-x) + Math.abs(b[1]-y) === 1) {
      b = [x,y]
      return
    }
    if (b) { point(...b); a = b }
    b = [x,y]
  }
  visit(...points[0])
  for (let i=1; i<points.length; i++) rasterLine(...points[i-1], ...points[i], visit)
  if (b) point(...b)
}

// Shared terrain brush geometry. Stamp clips at the map edge; connected fill
// collects the original four-connected region before any caller mutates it.
export function terrainStamp(grid, x, y, radius, point) {
  for (let dy = -radius; dy <= radius; dy++) {
    const reach = radius - Math.abs(dy)
    for (let dx = -reach; dx <= reach; dx++)
      if (grid[y + dy]?.[x + dx] !== undefined) point(x + dx, y + dy)
  }
}
export function terrainFill(grid, x, y, terrain, point) {
  const bit = grid[y]?.[x]
  if (bit === undefined || bit === String(terrain)) return
  const width = grid[0].length, seen = new Set([y * width + x]), cells = [[x,y]]
  for (let i=0; i<cells.length; i++) {
    const [u,v] = cells[i]
    for (const [a,b] of [[u-1,v],[u+1,v],[u,v-1],[u,v+1]]) {
      const key = b * width + a
      if (grid[b]?.[a] === bit && !seen.has(key)) {
        seen.add(key)
        cells.push([a,b])
      }
    }
  }
  for (const cell of cells) point(...cell)
}
