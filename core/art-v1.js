// Frozen renderer for recipes saved by Spriteforge 0.2. See illustration.js for the current engine.
import { Resvg } from '@resvg/resvg-js'
import { bitmap, blit, resize, nearest, map, clamp, color, hex, check } from './raster.js'
import { random } from './content.js'

export const styles = {
  pixel: 'Pixel art',
  flat: 'Flat vector',
  cartoon: 'Cartoon',
  watercolor: 'Watercolor',
  ink: 'Pen & ink',
  neon: 'Neon',
}
export const subjects = {
  oak: ['Wild Oak', 'Nature'],
  pine: ['Mountain Pine', 'Nature'],
  cherry: ['Cherry Blossom', 'Nature'],
  palm: ['Island Palm', 'Nature'],
  bush: ['Berry Bush', 'Nature'],
  mushroom: ['Fly Agaric', 'Nature'],
  flower: ['Wildflowers', 'Nature'],
  grass: ['Meadow Grass', 'Nature'],
  rock: ['Mossy Rocks', 'Nature'],
  cactus: ['Desert Cactus', 'Nature'],
  cloud: ['Cloud', 'Effects'],
  cottage: ['Forest Cottage', 'Architecture'],
  tower: ['Watchtower', 'Architecture'],
  fence: ['Wooden Fence', 'Architecture'],
  lantern: ['Brass Lantern', 'Props'],
  chest: ['Treasure Chest', 'Props'],
  potion: ['Elixir', 'Items'],
  gem: ['Crystal Cluster', 'Items'],
}
const pigments = {
  summer: '153645 175449 217555 4ea74d 92cf4a def476',
  autumn: '592238 923234 be4627 eb7527 ffb23a ffe989',
  winter: '213e60 376186 5d96b3 8fcad7 ccecfa ffffff',
  spring: '154354 1e6552 42a86b 83cd67 c6e665 f5fda3',
  pink: '622548 9f3760 d65178 f08da1 ffb8b9 ffead6',
  wood: '351e32 63323a 92462f bf6a36 e5994e ffd088',
  red: '551838 89233b c43b33 ee5936 ff9255 ffd695',
  gold: '563046 a55332 d58026 f8b92e ffdf65 fff8b7',
  blue: '1b1946 33397e 3369b5 34afca 70e3e2 d1ffee',
  stone: '262841 414762 666f84 929bae bbc7cc e7ede3',
  cream: '714044 ae6551 d7946c eeb985 ffddad fff5d3',
}
const mono = ['#14203a', '#2d3a51', '#727b82', '#bfbeb0', '#e7e3d3', '#fffbee']
const round = (x) => Math.round(x * 10) / 10
const point = (x, y) => round(x) + ' ' + round(y)
function mix(a, b, t) {
  const from = color(a),
    to = color(b)
  return hex(from.map((v, k) => Math.round(v * (1 - t) + to[k] * t)))
}
export function svgRaster(svg) {
  const render = new Resvg(svg, { font: { loadSystemFonts: false } }).render()
  const b = bitmap(render.width, render.height)
  b.data.set(render.pixels)
  // resvg exposes premultiplied channels. Studio stores straight alpha.
  for (let i = 3; i < b.data.length; i += 4) {
    const alpha = b.data[i]
    if (alpha && alpha !== 255)
      for (let j = i - 3; j < i; j++) b.data[j] = Math.min(255, Math.round((b.data[j] * 255) / alpha))
  }
  return b
}
function palette(o, profile) {
  const out = {}
  for (let [key, raw] of Object.entries(pigments)) {
    let row = raw.split(' ').map((h) => '#' + h)
    if (key === 'wood' && profile.materials?.wood) row = [row[0], ...profile.materials.wood, row[5]]
    if (o.style === 'neon') {
      const dest = ['wood', 'red', 'pink', 'cream', 'gold', 'autumn'].includes(key) ? '#ff52ad' : '#2bfde3'
      row = ['#110e2a', '#201440', '#341d5d', mix('#251045', dest, 0.36), dest, '#fff0fc']
    }
    if (o.style === 'ink') row = mono
    if (o.style === 'watercolor') row = row.map((c, i) => mix(c, '#ffeac8', 0.08 + i * 0.026))
    if (o.mood === 'dusk') row = row.map((c, i) => mix(c, i < 4 ? '#372050' : '#ff8b71', 0.27))
    if (o.mood === 'frost') row = row.map((c, i) => mix(c, i < 4 ? '#0f4e87' : '#bdfaff', 0.38))
    out[key] = row
  }
  out.green = out[o.season]
  if (o.accent) {
    const custom = [0.14, 0.34, 0.65, 1]
      .map((t) => mix('#191831', o.accent, t))
      .concat([mix(o.accent, '#fff1a7', 0.42), mix(o.accent, '#fffadd', 0.78)])
    out.green = out.red = out.blue = out.pink = custom
  }
  return out
}
function painter(o, profile) {
  const rand = random(o.seed ^ 0x9e3779b9),
    range = (a, b) => a + (b - a) * rand()
  for (let i = 0; i < 7; i++) rand()
  const flat = o.style === 'flat',
    wash = o.style === 'watercolor',
    toon = o.style === 'cartoon',
    ink = o.style === 'ink',
    neon = o.style === 'neon',
    pixel = o.style === 'pixel'
  const p = palette(o, profile),
    outline = neon ? '#92f2ff' : ink ? mono[0] : profile.outlineColor || '#221e32'
  const detail = flat ? 0.16 : ink ? 1.4 : toon ? 0.58 : o.detail
  const border = flat ? 0 : toon ? 2.55 : wash ? 0.4 : pixel ? 1.42 : 1.12
  const layers = [],
    defs = [],
    gradients = new Map()
  const width = o.width,
    height = o.height
  const right = o.light === 'right' || (!o.light && profile.lighting?.toLowerCase().includes('right'))
  function layer(name) {
    layers.push({ name, items: [] })
  }
  function add(s) {
    layers.at(-1).items.push(s)
  }
  function paint(c) {
    if (typeof c === 'string') return c
    const [r, index = 3] = c
    if (flat || toon || pixel) return r[index]
    if (ink) return index < 3 ? 'url(#hatch)' : mono[Math.min(5, index + 1)]
    const key = r.join('') + index
    if (!gradients.has(key)) {
      const id = 'g' + gradients.size
      const dark = r[Math.max(0, index - 2)],
        light = r[Math.min(5, index + 1)]
      defs.push(
        `<linearGradient id="${id}" x1="${right ? 1 : 0}" y1="0" x2="${right ? 0 : 1}" y2="1"><stop stop-color="${light}"/><stop offset=".45" stop-color="${r[index]}"/><stop offset="1" stop-color="${dark}"/></linearGradient>`,
      )
      gradients.set(key, 'url(#' + id + ')')
    }
    return gradients.get(key)
  }
  const attrs = (fill, stroke, n, opacity) =>
    `fill="${paint(fill)}"${n > 0 ? ` stroke="${stroke}" stroke-width="${round(n)}"` : ''}${opacity < 1 ? ` opacity="${opacity}"` : ''}`
  function shape(d, fill, weight = 0, stroke = outline, opacity = 1) {
    add(`<path d="${d}" ${attrs(fill, stroke, weight, opacity)}/>`)
  }
  function line(d, c, n = 1, opacity = 1) {
    shape(d, 'none', n, c, opacity)
  }
  function ellipse(x, y, rx, ry, fill, n = 0, opacity = 1) {
    add(
      `<ellipse cx="${round(x)}" cy="${round(y)}" rx="${round(rx)}" ry="${round(ry)}" ${attrs(fill, outline, n, opacity)}/>`,
    )
  }
  const poly = (v, ...args) => shape('M' + v.map((q) => point(...q)).join('L') + 'Z', ...args)
  function group(t, draw) {
    add(`<g transform="${t}">`)
    draw()
    add('</g>')
  }
  function ground(w = 35, y = 106) {
    layer('Shadow')
    ellipse(60, y, w, 5, neon ? p.blue[4] : outline, 0, neon ? 0.16 : 0.22)
    ellipse(60, y, w * 0.65, 3, outline, 0, 0.15)
  }
  const leaf = (x, y, len, angle, r = p.green, i = 4) => {
    group(`translate(${point(x, y)}) rotate(${round(angle)}) scale(${round(len / 10)})`, () => {
      shape('M0 0Q-1 -7 10 -4Q8 1 0 0Z', r[i], toon && o.kind === 'grass' ? 0.45 : 0)
      if (!flat && len > 7) line('M0 0L6 -3', r[i - 1], 0.8)
    })
  }
  function tuft(x, y, h, amount = 5, r = p.green) {
    group(`translate(${x} ${y}) scale(${h / 10})`, () => {
      for (let i = 0; i < amount; i++) {
        let dx = (i / (amount - 1) - 0.5) * 16,
          d = range(-13, -7) + Math.abs(dx) * 0.45
        shape(
          `M-2 0Q-1 -4 ${point(dx, d)}Q${point(dx * 0.4, -4)} 2 0Z`,
          r[2 + (i % 3)],
          ink ? 0.45 : toon ? 0.38 : 0,
        )
      }
    })
  }
  function fruit(x, y, radius, r = p.red) {
    ellipse(x, y, radius, radius, [r, 3], border * 0.5)
    ellipse(x - radius * 0.33, y - radius * 0.3, radius * 0.32, radius * 0.23, r[5])
  }
  // A ring of tangent quadratic arcs gives a crown its own irregular silhouette.
  function crown(x, y, rx, ry, r = p.green, k = 3) {
    let n = flat ? 7 : toon ? 9 : 13,
      pts = []
    const a = range(0, 0.44)
    for (let i = 0; i < n; i++) {
      let th = (i * 2 * Math.PI) / n + a,
        rad = range(0.82, 0.99)
      pts.push([x + rx * rad * Math.cos(th), y + ry * rad * Math.sin(th)])
    }
    let d = 'M' + point(...pts[0])
    for (let i = 0; i < n; i++) {
      const [x1, y1] = pts[i],
        [x2, y2] = pts[(i + 1) % n]
      const t = range(0.32, 0.65)
      d += `Q${point((x1 + x2) / 2 + (y2 - y1) * t, (y1 + y2) / 2 - (x2 - x1) * t)} ${point(x2, y2)}`
    }
    shape(d + 'Z', [r, k], border * 0.85)
    const X = (u) => x + u * rx,
      Y = (v) => y + v * ry
    if (!flat) {
      shape(
        `M${point(X(-0.9), Y(0.01))} Q${point(X(-0.4), Y(0.6))} ${point(X(-0.02), Y(0.18))} Q${point(X(0.45), Y(0.35))} ${point(X(0.85), Y(-0.32))} Q${point(X(0.8), Y(0.68))} ${point(X(0.3), Y(0.66))} Q${point(X(-0.18), Y(1.1))} ${point(X(-0.65), Y(0.5))}Z`,
        ink ? 'url(#hatch)' : r[Math.max(0, k - 2)],
        0,
        outline,
        wash ? 0.25 : 0.6,
      )
      shape(
        `M${point(X(-0.85), Y(-0.12))}Q${point(X(-0.83), Y(-0.68))} ${point(X(-0.46), Y(-0.64))}Q${point(X(-0.23), Y(-1.07))} ${point(X(0.45), Y(-0.58))}Q${point(X(0.22), Y(-0.28))} ${point(X(-0.2), Y(-0.34))}Q${point(X(-0.28), Y(-0.03))} ${point(X(-0.59), Y(-0.19))}Z`,
        r[Math.min(5, k + 1)],
        0,
        outline,
        0.75,
      )
    }
    for (let i = 0; i < rx * ry * 0.022 * detail; i++) {
      let t = rand() * 6.28,
        rad = Math.sqrt(rand()) * 0.82,
        u = Math.cos(t) * rad,
        v = Math.sin(t) * rad
      let j = clamp(k + (v + u * 0.33 < 0 ? 1 : -1) + (rand() > 0.7 ? 1 : 0), 1, 5)
      const h = range(0.1, 0.235) * rx
      if (ink) line(`M${point(X(u), Y(v))}q1 3 3 0`, outline, 0.72)
      else {
        leaf(X(u), Y(v), h, range(-50, 15), r, j)
        leaf(X(u), Y(v), h * 0.74, range(-135, -70), r, Math.max(1, j - 1))
      }
    }
  }
  return {
    p,
    rand,
    range,
    outline,
    flat,
    wash,
    toon,
    ink,
    pixel,
    neon,
    detail,
    border,
    layer,
    shape,
    poly,
    ellipse,
    line,
    group,
    leaf,
    tuft,
    fruit,
    crown,
    ground,
    layers,
    defs,
    right,
  }
}
function forest(g, o) {
  const {
    p,
    range,
    rand,
    outline,
    border,
    layer,
    shape,
    poly,
    ellipse,
    line,
    group,
    leaf,
    tuft,
    fruit,
    crown,
    ground,
    flat,
    ink,
    detail,
  } = g
  const w = p.wood,
    r = o.kind === 'cherry' ? p.pink : p.green
  ground(31)
  layer('Trunk')
  if (o.kind === 'palm') {
    const tilt = range(-12, 8)
    shape(`M45 106Q${54 + tilt} 83 58 35L64 34Q59 85 65 105Q56 109 45 106Z`, [w, 3], border)
    for (let i = 0; i < 9; i++) {
      let y = 98 - i * 6.6,
        x = 55 + i * 0.52 + tilt * Math.sin((i / 9) * Math.PI) * 0.22
      line(`M${point(x - 5, y)}q4 4 9 1`, w[1], 1.6)
    }
    tuft(51, 107, 10)
    tuft(65, 107, 8)
    layer('Canopy')
    for (let i = 0; i < 9; i++)
      group(
        `translate(61 38) rotate(${[-167, -116, -70, -25, 11, 46, 88, 131, 167][i] + range(-6, 6)}) scale(${range(0.74, 1.02)})`,
        () => {
          shape(
            'M0 0Q31 -27 48 6L40 3L37 -2L37 3L25 1L20 -4L21 1L12 2L8 -1L8 3Z',
            [r, i % 2 ? 3 : 2],
            border * 0.8,
          )
          line('M1 0Q25 -12 42 1', r[4], 1.2)
        },
      )
    fruit(58, 42, 5, w)
    fruit(66, 41, 5, w)
    return
  }
  const bend = range(-7, 7),
    shift = (0.46 - o.trunk) * 73
  group(`translate(${60 * (1 - o.thickness)} 0) scale(${o.thickness} 1)`, () => {
    if (o.kind === 'pine')
      shape('M45 106Q56 101 55 74L65 74Q64 99 76 106L62 103L57 107L53 103Z', [w, 2], border)
    else
      shape(
        `M34 106Q51 99 52 87Q54 75 39 64L24 52L29 48L54 62L${point(50 + bend, 36)}L${point(63 + bend, 35)}L65 68Q77 64 86 48L92 53Q85 70 70 78Q63 91 74 98L87 106L69 104L63 101L59 110L51 104Z`,
        [w, 2],
        border,
      )
    shape('M39 104Q59 98 54 78L42 64L57 72Q64 81 58 96L55 103L52 99Z', w[3])
    if (o.kind !== 'pine') shape('M59 108Q70 89 64 79Q74 72 85 65Q63 74 62 91Z', w[1])
    line('M45 102Q61 96 56 81M65 77L77 70', w[4], 1.5)
    if (!flat)
      for (let i = 0; i < 12 * detail; i++) {
        const x = range(54, 65),
          y = range(78, 99)
        line(`M${point(x, y)}q${point(range(-2, 1), 2)} -1 5`, i % 3 ? w[1] : w[4], 0.72)
      }
  })
  tuft(42, 105, 7)
  tuft(76, 104, 7)
  tuft(57, 109, 4)
  layer('Canopy')
  const lean = o.wind * 10
  if (o.kind === 'pine') {
    for (let i = 0; i < 5; i++) {
      const y = 90 - i * 14,
        rx = 39 - i * 5.9 + range(-3, 2),
        x = 60 + (lean * i) / 4
      let skirt = []
      for (let j = 0; j <= 10; j++) {
        const q = j / 5 - 1
        skirt.push([x + rx * q, y - Math.abs(q) * 5 + range(-0.8, 1) - (j % 2 ? 4.1 : 0)])
      }
      const tip = [x + lean * 0.2, Math.max(6, y - 37)]
      poly([tip, ...skirt], [r, i % 2 ? 3 : 2], border)
      poly([tip, ...skirt.slice(0, 5).map(([u, v]) => [u + (x - u) * 0.18, v - 3]), [x - 2, y - 14]], r[4])
      for (let j = 0; j < detail * 9; j++) {
        const u = range(-0.72, 0.72)
        line(
          `M${point(x + u * rx * 0.7, y - 16 + range(-5, 4))}l${point(u * 6, 5)}`,
          u < 0 ? r[5] : r[1],
          1.3,
        )
      }
    }
    return
  }
  const scale = Math.min(1.08, 0.84 + 0.16 * o.density)
  group(`translate(60 ${50 + shift}) scale(${scale} ${scale}) translate(-60 -50)`, () => {
    crown(60, 57, 37, 22, r, 2)
    const clusters = [
      [34, 55, 23, 19],
      [86, 54, 22, 20],
      [43, 35, 24, 19],
      [78, 34, 23, 18],
      [61, 25, 22, 17],
      [58, 56, 19, 17],
    ]
    for (let [x, y, rx, ry] of clusters) {
      x += range(-3, 3) + (lean * (70 - y)) / 65
      y += range(-3, 3)
      crown(x, y, rx + range(-2, 2), ry, r, y < 44 ? 4 : 3)
      if (o.kind === 'cherry')
        for (let i = 0; i < 5; i++) {
          let a = x + range(-11, 11),
            b = y + range(-7, 7)
          ellipse(a, b, 1.8, 1.6, p.cream[5])
          ellipse(a, b, 0.65, 0.7, p.red[3])
        }
    }
  })
}

function plants(g, o) {
  const {
    p,
    range,
    rand,
    border,
    layer,
    shape,
    poly,
    ellipse,
    line,
    group,
    leaf,
    tuft,
    fruit,
    crown,
    ground,
    flat,
    ink,
    detail,
  } = g
  const green = p.green
  if (o.kind === 'cloud') {
    layer('Cloud')
    const ramp = o.mood === 'dusk' ? p.pink : p.winter
    const top = range(20, 35)
    shape(
      `M20 88C2 86 4 61 21 60Q22 40 41 43C44 ${top} 78 ${top - 6} 82 49Q101 48 99 65C118 66 116 88 101 88Z`,
      [ramp, 4],
      border,
    )
    if (!flat) shape('M11 76Q27 85 37 72Q52 81 72 70Q92 79 104 69Q117 80 99 86H23Q16 86 11 76', ramp[3])
    line('M31 55Q36 48 44 51M51 43Q57 34 69 38', ramp[5], 3)
    return
  }
  ground(40)
  if (o.kind === 'mushroom') {
    const dots = []
    for (let [x, y, s, t] of [
      [75, 102, 0.82, 12],
      [39, 106, 0.62, -13],
      [82, 108, 0.34, 18],
    ]) {
      const tr = `translate(${x} ${y}) rotate(${t + range(-5, 5)}) scale(${s})`
      layer('Stem ' + (dots.length + 1))
      group(tr, () => {
        shape('M-9 -62Q-6 -42 -18 -18C-28 8 26 9 17 -19Q8 -43 10 -62Z', [p.cream, 4], border)
        shape('M-10 -52L11 -54L12 -31Q-4 -44 -13 -32Z', p.cream[2])
        line('M-11 -18L-8 -28M9 -22L11 -14', p.cream[3], 1.6)
        ellipse(0, -60, 39, 10, [p.cream, 2], border)
        for (let i = -3; i <= 3; i++) line(`M${i * 2} -64L${i * 10} -55`, p.cream[4], 1.4)
      })
      layer('Cap ' + (dots.length + 1))
      group(tr, () => {
        shape(
          'M-41 -61C-38 -78 -19 -104 0 -103C20 -104 39 -78 41 -61Q41 -53 24 -57Q3 -64 -22 -57Q-40 -52 -41 -61Z',
          [p.red, 3],
          border,
        )
        shape('M-38 -63Q17 -65 21 -91Q36 -78 38 -63Q7 -70 -38 -60Z', p.red[1], 0, 'none', 0.56)
        for (let [u, v, w] of [
          [-18, -81, 6],
          [5, -92, 5],
          [10, -73, 6],
          [-30, -65, 3],
          [29, -70, 3],
          [-5, -70, 2],
        ])
          ellipse(u + range(-2, 2), v, w, w * 0.87, p.cream[5])
        line('M-25 -86Q-19 -93 -10 -96', p.red[5], 2.4)
      })
      dots.push(x)
    }
    tuft(24, 107, 10)
    tuft(61, 107, 8)
    tuft(99, 106, 9)
    return
  }
  if (o.kind === 'cactus') {
    layer('Arms')
    const peak = range(13, 28)
    shape(
      `M45 102V80Q17 80 17 59V45C17 32 35 32 35 45V54Q34 62 45 62V${peak + 12}C45 ${peak - 7} 73 ${peak - 7} 73 ${peak + 12}V68Q87 68 86 56V39C86 27 104 27 104 39V59Q104 86 73 86V104Q56 110 45 102Z`,
      [green, 3],
      border,
    )
    line(`M53 100V${peak + 13}M25 45V58Q25 66 32 68M93 40V55`, green[4], 3)
    line(`M66 101V${peak + 12}M75 80Q95 79 97 62`, green[1], 2.4)
    for (let n = 0; n < 18; n++)
      line(`M${point(47 + (n % 3) * 11, peak + 14 + Math.floor(n / 3) * 11)}l-2 -3m2 3l2 -3`, p.cream[4], 1.1)
    layer('Blossom')
    for (let i = 0; i < 4; i++) leaf(57, peak + 6, 12, i * 40 - 135, p.pink, i + 1)
    fruit(56, peak + 5, 3, p.gold)
    tuft(76, 106, 11, 6, p.gold)
    return
  }
  if (o.kind === 'bush') {
    layer('Leaves')
    crown(58, 78, 47, 26, green, 2)
    crown(56, 56, 29, 24, green, 4)
    crown(30, 76, 21, 23, green)
    crown(85, 70, 23, 24, green)
    crown(62, 83, 23, 20, green)
    layer('Berries')
    for (let i = 0; i < 9; i++) {
      let x = 22 + (i % 3) * 28 + range(0, 13),
        y = 50 + Math.floor(i / 3) * 16 + range(-2, 3) + (i % 3 === 1 ? -7 : 5)
      leaf(x, y, 7, -22)
      fruit(x, y + 3, 3.7)
      fruit(x + 5, y + 5, 2.9, p.pink)
    }
    return
  }
  layer('Stems')
  if (o.kind === 'grass') {
    for (let i = 0; i < 5; i++) tuft(34 + i * 13, 94 + range(-4, 7), range(22, 42), 7)
    layer('Seed heads')
    for (let i = 0; i < 6; i++) {
      let x = range(23, 92),
        y = range(22, 57)
      line(`M60 100Q${point(x, 70)} ${point(x, y)}`, green[2], 1.5)
      for (let j = 0; j < 6; j++) leaf(x, y + j * 2, 7, j % 2 ? -38 : -105, p.gold, 3 + (j % 2))
    }
    return
  }
  const flowers = [
    [58, range(24, 33), 1],
    [27, range(48, 64), 0.65],
    [91, range(41, 64), 0.74],
  ]
  for (const [x, y] of flowers) {
    line(`M60 106Q${point(x, 80)} ${point(x, y)}`, green[1], 5)
    line(`M60 106Q${point(x, 80)} ${point(x, y)}`, green[3], 2.5)
  }
  for (let i = 0; i < 10; i++)
    leaf(60, 102 - i * 1.4, range(18, 37), i % 2 ? range(-60, 22) : range(-160, -100), green, 2 + (i % 3))
  tuft(55, 106, 10)
  layer('Petals')
  flowers.forEach(([x, y, scale], j) => {
    const petals = [p.gold, p.red, p.pink][j]
    group(`translate(${point(x, y)}) scale(${scale})`, () => {
      const count = 7 + Math.floor(rand() * 4)
      for (let i = 0; i < count; i++)
        group(`rotate(${(i * 360) / count})`, () => {
          shape('M0 0C-7 -8 -12 -25 0 -23C12 -25 7 -8 0 0Z', [petals, 4], border * 0.65)
          line('M0 -7V-16', petals[2], 1.4)
        })
      fruit(0, 0, 8, j ? p.gold : p.wood)
    })
  })
}

function minerals(g, o) {
  const {
    p,
    range,
    rand,
    border,
    layer,
    shape,
    poly,
    ellipse,
    line,
    group,
    leaf,
    tuft,
    fruit,
    crown,
    ground,
    flat,
    ink,
    detail,
  } = g
  const gem = o.kind === 'gem',
    r = gem ? p.blue : p.stone
  ground(44)
  for (let [i, [x, y, s, t]] of (gem
    ? [
        [66, 102, 1, 5],
        [43, 104, 0.68, -24],
        [75, 105, 0.54, 34],
      ]
    : [
        [65, 99, 1, 0],
        [34, 105, 0.62, 0],
        [89, 108, 0.45, 0],
      ]
  ).entries()) {
    layer((gem ? 'Crystal ' : 'Stone ') + (i + 1))
    group(`translate(${x} ${y}) rotate(${t + range(-5, 5)}) scale(${s})`, () => {
      let a = range(-9, 9),
        h = gem ? -90 : range(-79, -58)
      let verts = gem
        ? [
            [-22, -8],
            [-22, -64],
            [a, h],
            [21, -60],
            [21, -9],
            [1, 0],
          ]
        : [
            [-43, -10],
            [-34, -49],
            [a - 7, h],
            [22, h + 6],
            [41, -26],
            [38, -4],
            [0, 1],
          ]
      poly(verts, [r, 2], border)
      if (gem) {
        poly(
          [
            [a, h + 2],
            [-21, -63],
            [-6, -52],
          ],
          r[5],
        )
        poly(
          [
            [-6, -52],
            [a, h + 2],
            [20, -60],
          ],
          r[3],
        )
        poly(
          [
            [-21, -62],
            [-6, -52],
            [-4, -4],
            [-20, -10],
          ],
          r[4],
        )
        poly(
          [
            [-5, -52],
            [19, -59],
            [2, -9],
          ],
          r[3],
        )
        line('M-16 -53V-26M-15 -20V-17', r[5], 2.8)
        shape('M4 -47L6 -39L13 -37L6 -35L4 -27L2 -35L-5 -37L2 -39Z', r[5])
      } else {
        poly(
          [
            [-40, -13],
            [-33, -48],
            [a - 7, h + 2],
            [7, -38],
            [-7, -14],
          ],
          r[3],
        )
        poly(
          [
            [-33, -48],
            [a - 7, h + 2],
            [21, h + 7],
            [7, -38],
          ],
          r[4],
        )
        poly(
          [
            [7, -38],
            [21, h + 7],
            [28, -27],
            [8, -12],
          ],
          r[1],
        )
        line('M-24 -24L-15 -33L-16 -40M23 -23L30 -12', r[1], 1.5)
        for (let j = 0; j < detail * 19; j++)
          ellipse(range(-26, 19), range(-33, -12), range(0.4, 2), 1, j % 2 ? r[4] : r[1])
        crown(-10, h + 12, 24, 9, p.green)
        crown(-28, h + 21, 10, 7, p.green, 2)
      }
    })
  }
  if (!gem) {
    tuft(17, 103, 10)
    tuft(68, 108, 8)
  }
}

function architecture(g, o) {
  const {
    p,
    range,
    rand,
    border,
    layer,
    shape,
    poly,
    ellipse,
    line,
    group,
    leaf,
    tuft,
    fruit,
    crown,
    ground,
    flat,
    ink,
    detail,
    outline,
  } = g
  const w = p.wood,
    stone = p.stone,
    r = p.red,
    light = p.gold
  ground(48)
  if (o.kind === 'fence') {
    layer('Rails')
    for (let i of [44, 75]) {
      group(`translate(0 ${i}) rotate(${range(-3, 3)} 60 5)`, () => {
        shape('M7 0H112L110 14H7Z', [w, 3], border)
        line('M10 3H105', w[4], 2)
        for (let j = 0; j < detail * 9; j++) {
          let x = range(10, 86)
          line(`M${point(x, range(5, 12))}q5 -2 18 0`, w[2], 1.1)
        }
      })
    }
    layer('Posts')
    for (let x of [20, 60, 100]) {
      const h = range(20, 35)
      group(`translate(${x} 0)`, () => {
        shape(`M-8 106V${h}l8 -7l8 7V106Z`, [w, 3], border)
        line(`M-5 ${h + 3}V101`, w[4], 2)
        for (let y of [50, 82]) fruit(0, y, 2.8, stone)
        tuft(4, 107, 9)
      })
    }
    return
  }
  const tower = o.kind === 'tower'
  const wall = tower ? stone : p.cream
  const x = tower ? 36 : range(15, 24),
    high = tower ? 45 : range(54, 64),
    tip = range(9, 19),
    ridge = range(48, 66)
  layer('Walls')
  shape(`M${x} 103V${high}L${ridge} ${tip + 4}L${120 - x} ${high}V103Z`, [wall, 4], border)
  for (let j = 0; j < detail * 46; j++) {
    let u = range(x + 2, 110 - x),
      v = range(high + 1, 98)
    line(`M${point(u, v)}h${round(range(2, 7))}`, wall[3], tower ? 3 : 1, 0.77)
  }
  line(`M${x - 1} 101H${121 - x}`, stone[1], 8)
  for (let j = x + 4; j < 120 - x; j += 9) line(`M${point(j - 3, 100)}h6`, stone[3], 4)
  for (let u of [x + 2, 118 - x]) line(`M${u} ${high - 3}V97`, tower ? stone[2] : w[1], 4)
  if (!tower) {
    line(`M${x} ${high + 2}H${120 - x}M${ridge} ${tip + 6}V${high}`, w[1], 4)
    for (let dx of [-17, 17]) line(`M${ridge + dx} ${high}v-16`, w[2], 3)
  }
  layer('Roof')
  const eave = x - 9
  if (!tower) {
    const side = rand() > 0.5 ? 33 : 78
    shape(`M${side} 46V20h11V46Z`, [stone, 3], border)
    shape(`M${side - 2} 19h15v6h-15Z`, stone[4], border)
  }
  if (tower) {
    line('M60 17V4', w[1], 2)
    shape('M61 4Q70 1 84 7Q73 7 78 13L61 10Z', r[3], border * 0.5)
  }
  const peak = tower ? 60 : ridge
  const d = `M${eave} ${high + 5}Q${point(peak - 14, high - 19)} ${point(peak, tip)}Q${point(peak + 15, high - 17)} ${point(120 - eave, high + 5)}`
  if (tower) {
    shape(d + 'Z', [r, 3], border)
    for (let j = 0; j < 3; j++) line(`M${point(49 - j * 4, high - 11 + j * 6)}h${22 + j * 8}`, r[1], 1.3)
  } else {
    line(d, w[0], 12)
    line(d, r[1], 9)
    line(d, r[3], 6)
    for (let side of [-1, 1]) {
      let dest = side === 1 ? 120 - eave : eave
      for (let j = 0; j < 7; j++) {
        let t = (j + 1) / 8,
          u = peak + (dest - peak) * t,
          v = tip + (high + 5 - tip) * t
        line(`M${point(u - 2 * side, v - 3)}l${point(4 * side, 4)}`, r[4], 1.7)
      }
    }
  }
  layer('Door & windows')
  const dx = tower ? 60 : range(49, 67)
  group(`translate(${dx} 0)`, () => {
    shape('M-12 102V82C-12 65 12 65 12 82V102Z', [w, 3], border + 1)
    for (let u of [-6, 0, 6]) line(`M${u} 79V101`, w[1], 1)
    ellipse(0, 82, 5, 5, light[4], 1.6)
    line('M-5 82H5M0 77V87', w[2], 1)
    fruit(7, 92, 2.1, light)
    line('M-14 104H14', stone[2], 5)
    line('M-13 103H13', stone[4], 2)
  })
  if (!tower) {
    ellipse(ridge, high - 12, 8, 8, light[4], border + 1)
    line(`M${ridge - 7} ${high - 12}h14M${ridge} ${high - 19}v14`, w[1], 1.8)
  }
  for (let [u, v] of tower
    ? [[60, 61]]
    : [
        [x + 13, 78],
        [107 - x, 78],
      ]) {
    group(`translate(${u} ${v})`, () => {
      shape('M-7 -9H7V8H-7Z', [light, 4], border + 1)
      line('M0 -9V8M-7 -1H7M-9 9H9', w[1], 1.8)
      if (!tower) line('M-9 -8V7M9 -8V7', w[3], 2.5)
    })
  }
  layer('Garden')
  for (const [u, v] of [
    [x - 1, 98],
    [122 - x, 99],
  ]) {
    crown(u, v, tower ? 18 : 12, 9)
    tuft(u - 7, 104, 8)
    fruit(u, v, 2.6, p.pink)
    fruit(u + 4, v - 3, 2.2, light)
  }
  if (!tower)
    for (let j = 0; j < 7; j++)
      leaf(peak - 15 - j * 2, tip + 18 + j * 2, range(5, 10), range(10, 80), p.green, 2 + (j % 3))
}
function items(g, o) {
  const {
    p,
    range,
    rand,
    border,
    layer,
    shape,
    poly,
    ellipse,
    line,
    group,
    leaf,
    tuft,
    fruit,
    crown,
    ground,
    flat,
    ink,
    detail,
    outline,
  } = g
  const brass = p.gold,
    w = p.wood,
    r = p.blue
  ground(o.kind === 'chest' ? 48 : 32)
  if (o.kind === 'potion') {
    const level = range(52, 74)
    layer('Glass')
    shape(
      'M45 22H75V39C75 46 97 47 98 74Q98 108 60 108Q22 108 22 74C23 47 45 46 45 39Z',
      [p.winter, 4],
      border,
    )
    layer('Elixir')
    shape(
      `M28 73Q29 ${level} 38 ${level}Q53 ${level - 8} 68 ${level}Q87 ${level + 7} 91 ${level}C100 98 74 102 60 102Q26 101 28 73Z`,
      [r, 3],
      border * 0.4,
    )
    for (let j = 0; j < 8; j++) ellipse(range(44, 79), range(level + 6, 95), 2, 2, r[5], 0, 0.7)
    line('M36 63Q30 75 37 84M43 91L46 93', p.winter[5], 4)
    line('M77 52L82 57', p.winter[5], 2)
    layer('Stopper')
    shape('M46 9H74L71 27H49Z', [w, 3], border)
    shape('M41 22H79V32H41Z', [p.winter, 4], border)
    line('M44 38H76M44 42H76', w[2], 3)
    line('M72 40L78 61', brass[1], 1.4)
    fruit(78, 63, 8, brass)
    fruit(78, 63, 4, p.red)
  } else if (o.kind === 'lantern') {
    layer('Glass')
    shape('M36 45H84L81 95H39Z', [brass, 4], border)
    shape('M60 93C37 90 60 69 56 55C71 65 80 89 60 93Z', brass[2])
    shape('M58 91Q47 88 62 71Q74 87 58 91', p.cream[5])
    layer('Metalwork')
    ellipse(60, 20, 12, 12, 'none', 4)
    shape('M29 47L43 35L50 26H70L78 35L91 47Z', [w, 2], border)
    for (let x of [38, 82]) {
      line(`M${x} 45V94`, w[0], 6)
      line(`M${x} 45V94`, brass[2], 2)
    }
    line('M38 48L82 95M82 48L38 95', w[1], 2.5)
    shape('M38 93H82L89 105H31Z', [w, 2], border)
    for (let [y, d] of [
      [35, 13],
      [45, 26],
      [95, 20],
      [103, 25],
    ])
      line(`M${60 - d} ${y}h${2 * d}`, brass[3], 2.5)
    fruit(60, 71, 4, brass)
    if (rand() > 0.45) for (let i = 0; i < 5; i++) leaf(36 + i * 2, 48 + i, 8, range(64, 130))
  } else {
    layer('Wood')
    shape('M12 98V52Q12 27 35 27H85Q108 27 108 52V98Q60 109 12 98Z', [w, 3], border)
    for (let y of [40, 52, 78, 90]) {
      line(`M15 ${y}H105`, w[1], 2)
      for (let i = 0; i < detail * 7; i++)
        line(`M${point(range(18, 89), y + range(-8, -2))}q6 -1 14 0`, w[2], 1.2)
    }
    layer('Trim')
    for (let x of [22, 88]) {
      shape(`M${x} 100V32l9 -5V101Z`, [brass, 3], border)
      for (let y of [37, 56, 77, 94]) fruit(x + 4.5, y, 2.4, brass)
    }
    shape('M10 60H110V70H10Z', [brass, 3], border)
    layer('Clasp')
    shape('M46 55H74V77L60 85L46 77Z', [brass, 4], border)
    ellipse(60, 65, 5, 5, outline)
    poly(
      [
        [60, 64],
        [55, 77],
        [65, 77],
      ],
      outline,
    )
  }
}

export function documentSVG(width, height, body, box = '0 0 120 120') {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${box}" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`
}
function washPaper(b, seed) {
  const data = Buffer.from(b.data)
  const unit = Math.max(b.w, b.h) / 180
  const rand = random(seed)
  for (let i = 0; i < b.data.length; i += 4) {
    const u = (i / 4) % b.w,
      v = Math.floor(i / 4 / b.w)
    const x = u / unit,
      y = v / unit
    const dx = Math.round(
      unit * (0.48 * Math.sin(y * 1.67 + x * 0.53) + 0.24 * Math.cos(x * 0.43 + y * 0.38)),
    )
    const dy = Math.round(
      unit * (0.43 * Math.cos(x * 1.28 + y * 0.13) + 0.25 * Math.cos(y * 1.67 + x * 0.75)),
    )
    if (u + dx >= 0 && u + dx < b.w && v + dy >= 0 && v + dy < b.h)
      b.data.writeUInt32LE(data.readUInt32LE(i + 4 * (dx + dy * b.w)), i)
    if (!b.data[i + 3]) continue
    const bloom = Math.sin(y * 0.18 + Math.cos(x * 0.15) * 1.4 + Math.cos(y * 0.22 + x * 0.19))
    const grain =
      rand() * 13 -
      6 +
      Math.sin(x * 0.2 + Math.sin(y * 0.13) * 3) * 6 +
      bloom * 8 +
      Math.sin(x * 0.46 + y * 0.38) * 2
    for (let k = 0; k < 3; k++) b.data[i + k] = clamp(Math.round(b.data[i + k] + grain))
    b.data[i + 3] = Math.round(b.data[i + 3] * (0.87 + rand() * 0.07 + bloom * 0.059))
  }
  return b
}
export function renderArt(o, profile = {}) {
  const g = painter(o, profile)
  if (['pine', 'oak', 'cherry', 'palm'].includes(o.kind)) forest(g, o)
  else if (['cottage', 'tower', 'fence'].includes(o.kind)) architecture(g, o)
  else if (['gem', 'rock'].includes(o.kind)) minerals(g, o)
  else if (['potion', 'lantern', 'chest'].includes(o.kind)) items(g, o)
  else plants(g, o)
  if (g.ink)
    g.defs.push(
      '<pattern id="hatch" patternUnits="userSpaceOnUse" width="3" height="3"><rect width="3" height="3" fill="#edeadb"/><path d="M-1 1L1 -1M0 3L3 0M2 4L4 2" stroke="#2d344d" stroke-width=".74"/></pattern>',
    )
  const defs = '<defs>' + g.defs.join('') + '</defs>'
  const scale = g.pixel ? Math.min(1, o.resolution / Math.max(o.width, o.height)) : 1
  const w = Math.max(1, Math.round(o.width * scale)),
    h = Math.max(1, Math.round(o.height * scale))
  let match = profile.locked ? nearest(profile.palette) : null
  const sx = g.range(0.94, 1.06),
    sy = g.range(0.93, 1.05),
    skew = g.range(-2.5, 2.5)
  const bodyFor = (items) =>
    `<g transform="translate(60 60) scale(${g.right ? -sx : sx} ${sy}) skewX(${skew}) translate(-60 -60)">${items.join('')}</g>`
  const measurements = new Resvg(
    documentSVG(120, 120, defs + g.layers.map((l) => bodyFor(l.items)).join('')),
    { font: { loadSystemFonts: false } },
  ).getBBox()
  const edge = Math.max(110, measurements.width, measurements.height) + 10
  const box = [
    measurements.x + measurements.width / 2 - edge / 2,
    measurements.y + measurements.height / 2 - edge / 2,
    edge,
    edge,
  ].join(' ')
  const parts = g.layers
    .filter((l) => o.shadow || l.name !== 'Shadow')
    .map(({ name, items }, i) => {
      const body = bodyFor(items)
      const vector = documentSVG(w, h, defs + body, box)
      let b = svgRaster(vector)
      if (g.pixel && name !== 'Shadow') {
        const quantize = nearest([...new Set(Object.values(g.p).flat().concat([g.outline]))])
        b = map(b, (c) => (c[3] < 105 ? null : quantize([...c.slice(0, 3), name === 'Shadow' ? 90 : 255])))
      }
      if (g.wash) b = washPaper(b, o.seed + i)
      if (match) b = map(b, match)
      return { name, image: resize(b, o.width, o.height), body, vector }
    })
  const image = bitmap(o.width, o.height)
  for (const part of parts) blit(image, part.image)
  const vector = !(g.pixel || g.wash || match)
  const svg = vector
    ? documentSVG(
        o.width,
        o.height,
        defs + parts.map((l) => `<g id="${l.name.replace(/[^a-zA-Z0-9_-]+/g, '-')}">${l.body}</g>`).join(''),
        box,
      )
    : null
  return { parts, image, svg }
}
