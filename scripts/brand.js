import { readFileSync, writeFileSync } from 'node:fs'
import { Resvg } from '@resvg/resvg-js'
import { render } from '../sdk.js'
import { blit, decode, png, resize } from '../core/raster.js'

const raster = (svg) => decode(new Resvg(svg).render().asPng())
const mark = raster(readFileSync('public/spriteforge.svg', 'utf8'))
const touch = raster(
  '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180"><rect width="180" height="180" fill="#201b38"/></svg>',
)
writeFileSync('public/touch-icon.png', png(blit(touch, resize(mark, 128, 128), 26, 26)))

// Tiny mountain steps and a fixed star field keep the artwork stable across rebuilds.
function ridge(y, height, color, phase) {
  let d = 'M0 400'
  for (let x = 0; x < 1280; x += 8) {
    const wave = Math.sin(x / 75 + phase) + 0.4 * Math.cos(x / 28) + 0.2 * Math.sin(x / 9 + phase)
    d += 'V' + 8 * Math.round((y + height * wave - Math.max(0, x - 620) * 0.07) / 8) + 'h8'
  }
  return '<path fill="' + color + '" d="' + d + 'V400Z"/>'
}
const stars = Array.from({ length: 100 }, (_, n) => {
  const x = (n * 229) % 1280,
    y = (n * n * 131 + 43) % 300
  if (x < 12 || (x < 720 && y > 87 && y < 290)) return ''
  return `<path transform="translate(${x} ${y})" fill="${n % 5 ? '#d6beff' : '#ffd28c'}" opacity="${n % 7 ? 0.5 : 1}" d="${n % 7 ? 'M0 0h3v3H0z' : 'M-2 -8h4v6h6v4H2v6h-4V2h-6v-4h6z'}"/>`
}).join('')
const banner = raster(`<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="400">
  <defs>
    <radialGradient id="sunset" cx="79%" cy="86%" r="69%">
      <stop stop-color="#ffab78"/><stop offset=".28" stop-color="#c56092"/>
      <stop offset=".56" stop-color="#653f9e"/><stop offset="1" stop-color="#1a1632"/>
    </radialGradient>
  </defs>
  <rect width="1280" height="400" fill="url(#sunset)"/>
  ${stars}
  <circle cx="1070" cy="137" r="104" fill="#ffe6bc" opacity=".09"/>
  <circle cx="1070" cy="137" r="86" fill="#ffe6bc" opacity=".14"/>
  <circle cx="1070" cy="137" r="71" fill="#ffdfa3"/>
  ${ridge(329, 31, '#51367c', 2)}
  ${ridge(354, 24, '#372656', 4)}
  ${ridge(390, 19, '#241b40', 7)}
  <g font-family="Segoe UI, DejaVu Sans, sans-serif">
    <text x="212" y="210" font-size="96" font-weight="bold" letter-spacing="-5" fill="#fffaff">Sprite<tspan fill="#c2a2ff">forge</tspan></text>
    <text x="84" y="271" font-size="30" fill="#e2d9f7">Local 2D asset studio for game developers</text>
  </g>
</svg>`)
blit(banner, resize(mark, 128, 128), 70, 106)
for (const [kind, x, y, size, seed] of [
  ['pine', 993, 105, 312, 84],
  ['pine', 1095, 49, 364, 85],
  ['oak', 668, 135, 248, 31],
  ['cottage', 745, 28, 388, 59],
  ['bush', 1060, 263, 152, 13],
  ['mushroom', 724, 300, 84, 81],
  ['grass', 779, 330, 68, 90],
  ['mushroom', 1131, 302, 104, 79],
]) {
  const art = render({
    kind,
    style: 'pixel',
    width: size,
    height: size,
    resolution: size / 4,
    seed,
    mood: 'dusk',
  })
  blit(banner, decode(art.png), x, y)
}
writeFileSync('docs/images/banner.png', png(banner))
