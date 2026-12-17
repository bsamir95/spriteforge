import { mkdirSync, writeFileSync } from 'node:fs'
import { unzipSync } from 'fflate'
import { Engine } from '../core/index.js'

// Use a temporary in-memory project so this script never touches saved work.
const engine = new Engine(':memory:')
const out = 'docs/images'
mkdirSync(out, { recursive: true })
const call = (name, args = {}) => {
  const result = engine.call(name, args, 'showcase')
  if (!result.ok) throw Error(name + ': ' + result.error.message)
  return result.result
}
const save = (name, result) => writeFileSync(out + '/' + name, Buffer.from(result.data, 'base64'))
try {
  const hero = call('generator.create_character', { name: 'Forest traveler', motion: 'walk', scale: 2 })
  save('walk.gif', call('export.asset', { assetId: hero.assetId, format: 'gif', scale: 3 }))
  for (const motion of ['idle', 'run']) {
    const { assetId } = call('generator.create_character', { motion })
    save(motion + '.gif', call('export.asset', { assetId, format: 'gif', scale: 6 }))
  }
  const sheet = call('export.asset', { assetId: hero.assetId, format: 'sheet', scale: 2, columns: 4, padding: 2 })
  const files = unzipSync(Buffer.from(sheet.data, 'base64'))
  const metadata = JSON.parse(Buffer.from(files['sheet.json']).toString())
  if (metadata.frames.length !== 8) throw Error('Expected eight animation frames')
  writeFileSync(out + '/walk-sheet.png', files['sheet.png'])
  const ids = []
  for (const [kind, seed] of [['oak', 57], ['pine', 58], ['mushroom', 61], ['bush', 215]]) {
    ids.push(call('generator.create', { kind, style: 'pixel', seed, width: 96, height: 96 }).assetId)
  }
  const map = call('scene.generate_environment', {
    name: 'River clearing', cols: 30, rows: 18, tileSize: 16,
    seed: 42, water: 0.17, density: 0.07, sources: ids,
  })
  save('environment-scaled.png', call('scene.render_preview', { assetId: map.assetId, scale: 2 }))
  console.log('Saved idle, walk, run, sprite sheet and generated environment')
} finally {
  engine.store.db.close()
}
