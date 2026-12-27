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

// A semantic terrain motif, not an atlas stamp. Explicit 0 erases, 1 paints,
// "." skips. Validate the whole plan before invoking any caller mutation.
export const terrainMotifLimit = 16
export function validateTerrainMotif(rows) {
  if (!Array.isArray(rows) || !rows.length || rows.length > terrainMotifLimit ||
      typeof rows[0] !== 'string' || !rows[0].length || rows[0].length > terrainMotifLimit ||
      rows.some(row => typeof row !== 'string' || row.length !== rows[0].length || !/^[01.]+$/.test(row)) ||
      !rows.some(row => /[01]/.test(row))) throw Error('Terrain motif must be a rectangular 1–16 cell pattern with at least one paint or erase cell.')
  return rows
}
export function captureTerrainMotif(grid, a, b, transparentBackground = false) {
  const [x,y]=[Math.min(a[0],b[0]),Math.min(a[1],b[1])]
  const [right,bottom]=[Math.max(a[0],b[0]),Math.max(a[1],b[1])]
  if (![...a,...b].every(Number.isInteger) || x<0 || y<0 || right>=grid[0].length || bottom>=grid.length)
    throw Error('Terrain motif selection is outside the map.')
  const rows=grid.slice(y,bottom+1).map(row=>row.slice(x,right+1))
    .map(row=>transparentBackground?row.replace(/0/g,'.'):row)
  return validateTerrainMotif(rows)
}
export function terrainMotifPoints(grid, rows, origins, point) {
  validateTerrainMotif(rows)
  if (!Array.isArray(origins) || !origins.length || origins.length > terrainMotifLimit)
    throw Error('Choose 1–16 terrain motif destinations.')
  const seen=new Set(), writes=new Map(),w=rows[0].length,h=rows.length
  for(const [x,y] of origins){
    if(!Number.isInteger(x)||!Number.isInteger(y)||x<0||y<0||x+w>grid[0].length||y+h>grid.length)
      throw Error('Terrain motif footprint is outside the map.')
    const origin=x+','+y
    if(seen.has(origin))throw Error('Duplicate terrain motif destination.')
    seen.add(origin)
    for(let v=0;v<h;v++)for(let u=0;u<w;u++){
      const bit=rows[v][u]
      if(bit==='.')continue
      const k=(y+v)*grid[0].length+x+u
      if(writes.has(k)&&writes.get(k)!==bit)throw Error('Terrain motifs have conflicting overlapping cells.')
      writes.set(k,bit)
    }
  }
  for(const [k,bit] of writes)point(k%grid[0].length,Math.floor(k/grid[0].length),Number(bit))
  return writes.size
}
