import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { unzipSync } from 'fflate'
import { Engine } from '../core/index.js'

const executable = process.argv[2] || 'godot'
const output = resolve('output')
mkdirSync(output, { recursive: true })
const work = mkdtempSync(join(output, 'godot-animation-'))
const engine = new Engine(':memory:')
function call(tool, args) {
  const response = engine.call(tool, args)
  assert.ok(response.ok, response.error?.message)
  return response.result
}

function runGodot(dir, file, args) {
  const run = spawnSync(executable, ['--headless', '--path', dir, '--log-file', join(dir, file), ...args], {
    timeout: 45000, encoding: 'utf8', windowsHide: true,
  })
  if (run.error) throw run.error
  assert.equal(run.status, 0, run.stdout + run.stderr)
  return run.stdout
}

try {
  const characters = ['forest-traveler', 'orchard-keeper']
  const modular = { character: 'forest-traveler', motion: 'modular-study', handProp: 'lantern' }
  const studies = process.argv.includes('--body-profiles')
    ? ['compact', 'slender'].map((bodyShape) => ({ ...modular, bodyShape }))
    : process.argv.includes('--modular') ? [modular]
      : [...characters.map((character) => ({ character, motion: 'farm-study' })), modular]
  for (const [study, facing] of studies.flatMap((study) =>
    (study.motion === 'modular-study' ? ['right', 'left', 'down', 'up'] : ['right', 'left']).map((facing) => [study, facing]))) {
    const dir = join(work, study.motion + '-' + study.character + '-' + (study.bodyShape || 'standard') + '-' + facing)
    const pack = join(dir, 'pack')
    mkdirSync(pack, { recursive: true })
    const { assetId } = call('generator.create_character', { ...study, facing, hairstyle: 'long' })
    if (study.motion === 'modular-study') {
      const donor = call('generator.create_character', { ...study, character: 'orchard-keeper', facing,
        hairstyle: 'long', outfit: '#8c4960', hair: '#d1a737', handProp: 'parcel' })
      for (const slot of ['hair', 'outfit', 'headwear', 'prop'])
        call('character.swap_attachment', { assetId, sourceAssetId: donor.assetId, slot })
    }
    const { data, metadata } = call('export.engine', { engine: 'godot', ids: [assetId] })
    assert.ok(metadata.clips.every((clip) => clip.direction === facing))
    for (const [name, bytes] of Object.entries(unzipSync(Buffer.from(data, 'base64'))))
      writeFileSync(join(pack, name), bytes)
    writeFileSync(join(dir, 'project.godot'), `config_version=5
[application]
config/name="Spriteforge tool animation check"
[rendering]
renderer/rendering_method="gl_compatibility"
[debug]
file_logging/enable_file_logging=false
`)
    copyFileSync(new URL('./fixtures/verify-tool-animation.gd', import.meta.url), join(dir, 'verify.gd'))
    runGodot(dir, 'import.log', ['--import'])
    assert.ok(readdirSync(join(dir, '.godot', 'imported')).some((name) => /^atlas\.png-.*\.ctex$/.test(name)))
    const report = runGodot(dir, 'playback.log', ['--fixed-fps', '60', '--quit-after', '1800', '--script', 'res://verify.gd'])
    if (metadata.clips.some(({ tag }) => tag === 'water')) {
      assert.match(report, /Four boundaries matched the rendered pixels\./)
      assert.match(report, /Carry handoff and both loops passed\./)
      assert.match(report, /Tilling, plant and harvest markers passed\./)
    }
    if (study.motion === 'modular-study') assert.match(report, /Modular idle and walk loops passed\./)
    if (study.motion === 'modular-study') assert.match(report, /Run, jump, attack, hurt and KO passed\./)
    if (metadata.clips.some(({ tag }) => tag === 'fish-wait')) assert.match(report, /Mine, scythe, fishing and dig passed\./)
    console.log(study.motion + ' ' + study.character + ' ' + (study.bodyShape || 'standard') + ' ' + facing + '\n' + report.trim())
  }
} finally {
  engine.store.db.close()
  console.log('Godot logs and generated projects: ' + work)
}
