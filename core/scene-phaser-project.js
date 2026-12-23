// Offline playable scene export. Phaser is a pinned package dependency so
// our repository never has to carry a copy of the distribution.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { jsonFile } from './pack.js'

const require = createRequire(import.meta.url)
const runtimeFiles = ['README.md', 'index.html', 'game.js', 'serve.mjs']
let runtime
function projectBoilerplate() {
  if (runtime) return runtime
  const phaserRoot = dirname(require.resolve('phaser/package.json'))
  runtime = {
    ...Object.fromEntries(runtimeFiles.map(file => [file, readFileSync(new URL('./phaser-scene/' + file, import.meta.url))])),
    'vendor/phaser.min.js': readFileSync(join(phaserRoot, 'dist', 'phaser.min.js')),
    'vendor/PHASER-LICENSE.md': readFileSync(join(phaserRoot, 'LICENSE.md')),
  }
  return runtime
}

function pngBytes(bytes, label) {
  if (!(bytes instanceof Uint8Array) || !bytes.byteLength) throw new Error('Missing Phaser scene PNG: ' + label)
  return Buffer.from(bytes)
}

export function scenePhaserProjectFiles({ manifest, tileset, map, atlas, props = {}, playerFrames = {}, playerAudio = {} }) {
  if (!Array.isArray(manifest?.props) || !tileset || !map) throw new Error('Phaser export requires a native tilemap scene.')
  const output = {
    ...Object.fromEntries(Object.entries(projectBoilerplate()).map(([name, bytes]) => [name, Buffer.from(bytes)])),
    'assets/scene.json': jsonFile(manifest),
    'assets/tileset.json': jsonFile(tileset),
    'assets/map.json': jsonFile(map),
    'assets/atlas.png': pngBytes(atlas,'atlas.png'),
  }
  if (manifest.props.some(prop => prop.anchor)) {
    const legacy = "return this.add.image(prop.x, prop.y, 'prop-' + index).setOrigin(.5, 1).setDepth(prop.y)"
    const authored = `const sprite = this.add.image(prop.x, prop.y, 'prop-' + index)
          const anchor = prop.anchor ?? [sprite.width / 2, sprite.height]
          requireFit(Array.isArray(anchor) && anchor.length === 2 && anchor.every(Number.isFinite) &&
            anchor[0] >= 0 && anchor[0] <= sprite.width && anchor[1] >= 0 && anchor[1] <= sprite.height, 'Invalid native prop anchor.')
          return sprite.setOrigin(anchor[0] / sprite.width, anchor[1] / sprite.height).setDepth(prop.y)`
    output['game.js'] = Buffer.from(output['game.js'].toString('utf8').replace(legacy, authored))
  }
  for (const { image } of manifest.props) {
    if (typeof image !== 'string' || !/^prop-[a-z0-9-]+[.]png$/i.test(image)) throw new Error('Invalid Phaser scene prop filename')
    const bytes = props instanceof Map ? props.get(image) : props[image]
    output['assets/' + image] = pngBytes(bytes,image)
  }
  if (manifest.player) {
    const views = manifest.player.views
    const sets = views ? ['down', 'left', 'right', 'up'].map((facing) => views[facing]) : [manifest.player.clips]
    for (const clips of sets) for (const tag of ['idle', 'walk', ...['dig','mine'].filter(tag => views && clips?.[tag] !== undefined)]) {
      const frames = clips?.[tag]
      if (!Array.isArray(frames) || !frames.length) throw new Error('Phaser player requires idle and walk frames')
      for (const { image, sound } of frames) {
        if (typeof image !== 'string' || !/^player-[0-9]+[.]png$/.test(image)) throw new Error('Invalid Phaser player frame filename')
        const bytes = playerFrames instanceof Map ? playerFrames.get(image) : playerFrames[image]
        output['assets/' + image] = pngBytes(bytes,image)
        if (sound !== undefined) {
          if (typeof sound !== 'string' || !/^player-[0-9]+[.]wav$/.test(sound)) throw new Error('Invalid Phaser player sound filename')
          const wav = playerAudio instanceof Map ? playerAudio.get(sound) : playerAudio[sound]
          if (!(wav instanceof Uint8Array) || !wav.byteLength) throw new Error('Missing Phaser player WAV: ' + sound)
          output['assets/' + sound] = Buffer.from(wav)
        }
      }
    }
  }
  return output
}
