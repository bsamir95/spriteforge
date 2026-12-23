import { mirrorPoints, pencilPoints } from '../public/draw-geometry.js'
import { PNG } from 'pngjs'
export const clamp = (v, low = 0, high = 255) => Math.max(low, Math.min(high, v))
export const hex = (rgba) => '#' + Buffer.from(rgba.slice(0, 3)).toString('hex')
export function color(c) {
  return [...Buffer.from(c.slice(1) + (c.length === 7 ? 'ff' : ''), 'hex')]
}
export function check(ok, message, code = 'INVALID_ARGUMENT') {
  if (!ok) throw Object.assign(new Error(message), { code })
}
export function bitmap(w, h) {
  check(
    w > 0 && h > 0 && w * h <= 16777216 && Number.isInteger(w + h),
    'Raster exceeds 16 megapixels or is empty',
  )
  return { w, h, data: Buffer.alloc(w * h * 4) }
}
export function decode(buf, limit = 4096) {
  check(
    buf.length >= 24 && buf.readUInt32BE(16) <= limit && buf.readUInt32BE(20) <= limit,
    'Invalid or oversized PNG',
  )
  let { width: w, height: h, data } = PNG.sync.read(buf)
  return { w, h, data }
}
export function png({ w, h, data }) {
  return PNG.sync.write({ width: w, height: h, data }, { deflateLevel: 4, filterType: 0 })
}
export const inside = (b, x, y) => x >= 0 && x < b.w && y >= 0 && y < b.h
export function get(b, x, y) {
  if (!inside(b, x, y)) return [0, 0, 0, 0]
  let i = (y * b.w + x) * 4
  return [...b.data.subarray(i, i + 4)]
}
export function set(b, x, y, c) {
  if (inside(b, x, y)) b.data.set(c, (y * b.w + x) * 4)
}
export function over(d, i, s, j, opacity, mode) {
  let a = (s[j + 3] / 255) * opacity,
    b = d[i + 3] / 255,
    t = a + b * (1 - a)
  if (!a) return
  for (let k = 0; k < 3; k++) {
    let u = s[j + k],
      v = d[i + k]
    let mixed =
      mode === 'multiply'
        ? (u * v) / 255
        : mode === 'screen'
          ? 255 - ((255 - u) * (255 - v)) / 255
          : mode === 'add'
            ? Math.min(255, u + v)
            : u
    d[i + k] = Math.round((a * ((1 - b) * u + b * mixed) + (1 - a) * b * v) / t)
  }
  d[i + 3] = Math.round(t * 255)
}
export function blit(dst, src, x = 0, y = 0, opacity = 1, mode = 'normal') {
  let left = Math.max(0, -x),
    right = Math.min(src.w, dst.w - x)
  for (let v = Math.max(0, -y); v < Math.min(src.h, dst.h - y); v++)
    for (let u = left; u < right; u++) {
      let j = (v * src.w + u) * 4
      if (src.data[j + 3]) over(dst.data, ((v + y) * dst.w + u + x) * 4, src.data, j, opacity, mode)
    }
  return dst
}
export function map(b, fn) {
  let result = bitmap(b.w, b.h)
  for (let y = 0; y < b.h; y++)
    for (let x = 0; x < b.w; x++) {
      let c = fn(get(b, x, y), x, y)
      if (c) set(result, x, y, c)
    }
  return result
}
export function region(b, x, y, w, h) {
  return blit(bitmap(w, h), b, -x, -y)
}
export function resize(b, w, h) {
  if (w === b.w && h === b.h) return b
  const out = bitmap(w, h)
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let j = (Math.floor(((y + 0.5) * b.h) / h) * b.w + Math.floor(((x + 0.5) * b.w) / w)) * 4
      out.data.writeUInt32LE(b.data.readUInt32LE(j), (y * w + x) * 4)
    }
  return out
}
export function bounds(b) {
  let x = b.w,
    y = b.h,
    r = -1,
    d = -1
  for (let i = 3; i < b.data.length; i += 4)
    if (b.data[i]) {
      let u = (i >> 2) % b.w,
        v = Math.floor((i >> 2) / b.w)
      x = Math.min(x, u)
      y = Math.min(y, v)
      r = Math.max(r, u)
      d = Math.max(d, v)
    }
  return r < 0 ? null : { x, y, w: r - x + 1, h: d - y + 1 }
}
export function line(x, y, u, v, point) {
  let dx = Math.abs(u - x),
    dy = -Math.abs(v - y),
    sx = x < u ? 1 : -1,
    sy = y < v ? 1 : -1,
    err = dx + dy
  for (;;) {
    point(x, y)
    if (x === u && y === v) break
    let e = 2 * err
    if (e >= dy) {
      err += dy
      x += sx
    }
    if (e <= dx) {
      err += dx
      y += sy
    }
  }
}
export function inPolygon(points, x, y) {
  let hit = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [a, b] = points[i],
      [c, d] = points[j]
    if (b > y !== d > y && x < ((c - a) * (y - b)) / (d - b) + a) hit = !hit
  }
  return hit
}
export function flood(b, x, y, paint, allowed = () => true) {
  const base = b.data.readUInt32LE((y * b.w + x) * 4),
    seen = new Uint8Array(b.w * b.h)
  const stack = []
  function add(u, v) {
    const n = v * b.w + u
    if (inside(b, u, v) && !seen[n] && b.data.readUInt32LE(n * 4) === base && allowed(u, v)) {
      seen[n] = 1
      stack.push(n)
    }
  }
  add(x, y)
  while (stack.length) {
    const n = stack.pop(),
      u = n % b.w,
      v = Math.floor(n / b.w)
    paint(u, v)
    add(u - 1, v)
    add(u + 1, v)
    add(u, v - 1)
    add(u, v + 1)
  }
}
export function stroke(b, o, mask) {
  const { kind, points, size = 1, opacity = 1, mirror = 'none', filled = false } = o
  let c = color(o.color),
    end = color(o.endColor || '#ffffff'),
    visited = new Uint8Array(b.w * b.h)
  const allowed = (x, y) => !mask || mask.data[(y * b.w + x) * 4 + 3]
  const { radial = 1, spacing = 1, pattern = 'solid', hardness = 1, inkMode = 'normal' } = o
  check(['normal','alpha-lock','shade-ramp'].includes(inkMode), 'Unknown stroke ink mode')
  check(inkMode === 'normal' || kind !== 'eraser', 'Eraser requires normal ink')
  check(inkMode === 'shade-ramp' || (o.shadeRamp === undefined && o.shadeStep === undefined),
    'Shade ramp parameters require shade-ramp ink')
  // Shade ink is a discrete palette index step, not an alpha blend. Every
  // addressed pixel is visited once, including retracing and mirror overlap.
  let shades, shadeIndex
  const shadeStep = o.shadeStep ?? 1
  if (inkMode === 'shade-ramp') {
    check(kind !== 'gradient' && pattern === 'solid' && hardness === 1 && opacity === 1,
      'Shade ramp ink requires solid, full-opacity, hard non-gradient drawing')
    check(Array.isArray(o.shadeRamp) && o.shadeRamp.length >= 2 && o.shadeRamp.length <= 16 &&
      o.shadeRamp.every(v => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)) &&
      new Set(o.shadeRamp.map(v => v.toLowerCase())).size === o.shadeRamp.length,
      'Shade ramp needs 2–16 distinct RGB colors in darkest-to-lightest order')
    check(shadeStep === -1 || shadeStep === 1, 'Shade step must be -1 or 1')
    shades = o.shadeRamp.map(color)
    shadeIndex = new Map(shades.map((rgba, i) => [rgba[0]*65536 + rgba[1]*256 + rgba[2], i]))
  }
  function inkPixel(at, source, strength) {
    if (inkMode === 'alpha-lock') {
      // Recolor the RGB channels only. Source alpha, opacity, softness and
      // selection all control coverage; destination alpha never changes.
      if (!b.data[at + 3]) return
      const t = strength * source[3] / 255
      for (let k = 0; k < 3; k++) b.data[at+k] = Math.round(b.data[at+k] + (source[k]-b.data[at+k])*t)
    } else over(b.data, at, source, 0, strength)
  }
  const dot = (x, y, force = 1) => {
    if (!inside(b, x, y) || !allowed(x, y)) return
    let n = y * b.w + x
    if (visited[n] || force <= 0) return
    if (pattern === 'spray' && (Math.imul(n ^ (o.seed || 1), 2654435761) >>> 0) / 4294967296 > 0.46) return
    if (pattern === 'hatch' && (x + y) % 4 > 0) return
    visited[n] = 1
    const strength = opacity * force * (mask ? mask.data[4 * n + 3] / 255 : 1)
    if (inkMode === 'shade-ramp') {
      const at = n * 4
      // A fractional selection mask is thresholded rather than blending two
      // ramp indices (which would introduce a new color).
      if (!b.data[at+3] || strength < .5) return
      const i = shadeIndex.get(b.data.readUIntBE(at,3))
      if (i === undefined) return
      const next = shades[clamp(i + shadeStep, 0, shades.length - 1)]
      b.data[at]=next[0]; b.data[at+1]=next[1]; b.data[at+2]=next[2]
    } else if (kind === 'eraser') b.data[n * 4 + 3] = Math.round(b.data[n * 4 + 3] * (1 - strength))
    else if (kind === 'gradient') {
      let t = clamp(
        ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / ((x1 - x0) ** 2 + (y1 - y0) ** 2 || 1),
        0,
        1,
      )
      inkPixel(
        n * 4,
        pattern === 'dither'
          ? ((x & 1) + 2 * (y & 1) + 0.5) / 4 < t
            ? end
            : c
          : c.map((v, k) => v + (end[k] - v) * t),
        strength,
      )
    } else inkPixel(n * 4, pattern === 'dither' && (x + y) % 2 ? end : c, strength)
  }
  const cx = (b.w - 1) / 2,
    cy = (b.h - 1) / 2
  const cosines = Array.from({ length: radial }, (_, i) => Math.cos((i * 2 * Math.PI) / radial))
  const sines = cosines.map((_, i) => Math.sin((i * 2 * Math.PI) / radial))
  function reflect(x, y, force = 1) {
    for (let k = 0; k < radial; k++) {
      const u = k ? Math.round(cx + (x - cx) * cosines[k] - (y - cy) * sines[k]) : x
      const v = k ? Math.round(cy + (x - cx) * sines[k] + (y - cy) * cosines[k]) : y
      mirrorPoints(u, v, mirror, o.mirrorX ?? cx, o.mirrorY ?? cy, (a, b) => dot(a, b, force))
    }
  }
  let lastX = -Infinity,
    lastY = -Infinity
  function stamp(x, y) {
    if (Math.hypot(x - lastX, y - lastY) < spacing) return
    lastX = x
    lastY = y
    let r = Math.floor(size / 2)
    for (let v = 0; v < size; v++)
      for (let u = 0; u < size; u++) {
        if (o.round && Math.hypot(u - (size - 1) / 2, v - (size - 1) / 2) > size / 2) continue
        const radius = (Math.hypot(u - (size - 1) / 2, v - (size - 1) / 2) * 2) / size
        reflect(x + u - r, y + v - r, hardness === 1 ? 1 : clamp((1 - radius) / (1 - hardness), 0, 1))
      }
  }
  let [x0, y0] = points[0],
    [x1, y1] = points.at(-1)
  check(inside(b, x0, y0), 'Start point outside layer')
  let work = 0
  for (let i = 1; i < points.length; i++)
    work += 1 + Math.max(...points[i].map((p, k) => Math.abs(p - points[i - 1][k])))
  check(work * size * size * radial < 30000000, 'Stroke too large. Split into smaller paths.')
  if (kind === 'pencil' && size === 1 && spacing === 1 && o.pixelPerfect && pattern === 'solid' && !mask)
    pencilPoints(points, true, stamp)
  else if (kind === 'fill') flood(b, x0, y0, dot, allowed)
  else if (kind === 'gradient') for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) dot(x, y)
  else if (kind === 'rectangle') {
    if (filled) {
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) line(x0, y, x1, y, reflect)
    } else {
      for (let y of [y0, y1]) line(x0, y, x1, y, stamp)
      for (let x of [x0, x1]) line(x, y0, x, y1, stamp)
    }
  } else if (kind === 'ellipse') {
    const rx = Math.abs(x1 - x0) / 2,
      ry = Math.abs(y1 - y0) / 2,
      cx = (x1 + x0) / 2,
      cy = (y1 + y0) / 2
    if (filled)
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++) {
        let r = rx * Math.sqrt(1 - ((y - cy) / (ry || 1)) ** 2)
        line(Math.round(cx - r), y, Math.round(cx + r), y, reflect)
      }
    else
      for (let a = 0; a < 6.284; a += 0.5 / (rx + ry || 1))
        stamp(Math.round(cx + rx * Math.cos(a)), Math.round(cy + ry * Math.sin(a)))
  } else {
    if (kind === 'polygon') {
      if (filled) {
        check(b.w * b.h * points.length <= 50000000, 'Polygon too complex')
        for (let y = 0; y < b.h; y++) for (let x = 0; x < b.w; x++) if (inPolygon(points, x, y)) reflect(x, y)
      }
      points.push(points[0])
    }
    stamp(x0, y0)
    for (let i = 1; i < points.length; i++) line(...points[i - 1], ...points[i], stamp)
  }
  return b
}
export function palette(b, count = 32) {
  const hist = new Map()
  for (let i = 0; i < b.data.length; i += 4)
    if (b.data[i + 3]) {
      let key = b.data.readUIntBE(i, 3)
      hist.set(key, (hist.get(key) || 0) + 1)
    }
  let sorted = Array.from(hist, ([v, n]) => ({ v, n })).sort((a, b) => b.n - a.n)
  const colors = []
  for (let distance of [36, 16, 0]) {
    for (let { v } of sorted) {
      if (colors.length === count) break
      let c = [v >> 16, (v >> 8) & 255, v & 255]
      if (colors.every((k) => dist(k, c) > distance ** 2)) colors.push(c)
    }
  }
  return { count: hist.size, colors: colors.map(hex) }
}
const dist = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2
export function nearest(colors) {
  const cache = new Map(),
    list = colors.map(color)
  return (c) => {
    if (!c[3]) return
    const key = c[0] * 65536 + c[1] * 256 + c[2]
    if (!cache.has(key)) {
      let index = 0,
        d = Infinity
      for (let i = 0; i < list.length; i++) {
        let diff = dist(c, list[i])
        if (diff < d) {
          d = diff
          index = i
        }
      }
      cache.set(key, list[index])
    }
    return [...cache.get(key).slice(0, 3), c[3]]
  }
}
export function adjust(c, { hue = 0, saturation = 1, contrast = 1, brightness = 0, gamma = 1 }) {
  if (!c[3]) return
  let [r, g, b] = c,
    l = (r + g + b) / 3,
    t = (hue * Math.PI) / 180,
    a = Math.cos(t),
    s = Math.sin(t) / Math.sqrt(3)
  const out = [r, g, b].map((v, i) => {
    let u = l + saturation * ((v - l) * a + (c[(i + 2) % 3] - c[(i + 1) % 3]) * s)
    return Math.round(255 * (clamp((u - 128) * contrast + 128 + brightness) / 255) ** (1 / gamma))
  })
  return [...out, c[3]]
}
