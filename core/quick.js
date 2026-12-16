import { parseArgs } from 'node:util'
import { writeFileSync } from 'node:fs'
import { render, renderPack, subjects, styles } from '../sdk.js'
const help = `spriteforge make oak --style cartoon --size 256 --out oak.png
spriteforge make oak,pine,cottage --style watercolor --out scene.zip
spriteforge make potion --style flat --out potion.svg

Subjects: ${Object.keys(subjects).join(', ')}
Styles: ${Object.keys(styles).join(', ')}
Options: --seed --season --light --mood --accent --width --height --size --resolution --out --no-shadow
`
export function quick() {
  const { values: v, positionals } = parseArgs({
    args: process.argv.slice(3),
    allowPositionals: true,
    options: {
      ...Object.fromEntries(
        [
          'style',
          'seed',
          'season',
          'light',
          'mood',
          'accent',
          'width',
          'height',
          'size',
          'resolution',
          'out',
        ].map((k) => [k, { type: 'string' }]),
      ),
      help: { type: 'boolean' },
      'no-shadow': { type: 'boolean' },
    },
  })
  if (v.help || !positionals.length) return console.log(help)
  const names = positionals.flatMap((s) => s.split(','))
  const items = names.map((kind) => ({
    kind,
    style: v.style,
    seed: v.seed === undefined ? 42 : Number(v.seed),
    season: v.season,
    light: v.light,
    mood: v.mood,
    accent: v.accent,
    width: Number(v.width ?? v.size ?? 192),
    height: Number(v.height ?? v.size ?? 192),
    shadow: !v['no-shadow'],
    resolution: v.resolution === undefined ? 80 : Number(v.resolution),
  }))
  const out = v.out || (names.length === 1 ? names[0] + '.png' : 'assets.zip')
  let bytes
  if (/\.zip$/i.test(out)) bytes = renderPack(items)
  else {
    if (names.length > 1 || !/\.(svg|png)$/i.test(out))
      throw Error('Use .zip for sets, or .png / .svg for one subject.')
    const art = render(items[0])
    bytes = /\.svg$/i.test(out) ? art.svg : art.png
    if (!bytes)
      throw Error('Use flat, cartoon, ink or neon for vector export. Choose a PNG for raster styles.')
  }
  writeFileSync(out, bytes, { flag: 'wx' })
  console.log('Saved ' + out)
}
