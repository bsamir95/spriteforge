import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { unzipSync } from 'fflate'
import { Engine } from '../core/index.js'
import { png } from '../core/raster.js'

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const windowsGodot = join(repo, 'output', 'godot-runtime', 'Godot_v4.5.1-stable_win64_console.exe')
const previewOnly = process.argv.includes('--preview-only')
const godot = process.argv.slice(2).find(arg => !arg.startsWith('--')) || (existsSync(windowsGodot) ? windowsGodot : 'godot')
const directions = ['down', 'left', 'right', 'up']
const archetypes = ['farmer', 'temple-knight', 'orc']
const tags = ['idle', 'walk', 'run', 'jump', 'attack', 'hurt', 'ko', 'mine', 'scythe', 'fish-cast', 'fish-wait', 'fish-reel', 'dig']
const output = join(repo, 'output')
mkdirSync(output, { recursive: true })
const work = mkdtempSync(join(output, 'archetype-end-to-end-'))
const engine = new Engine(':memory:')
function call(tool, args) {
  const response = engine.call(tool, args)
  assert.ok(response.ok, tool + ': ' + response.error?.message)
  return response.result
}

function runGodot(dir, log, args) {
  const run = spawnSync(godot, ['--headless', '--path', dir, '--log-file', join(dir, log), ...args], {
    timeout: 90000, encoding: 'utf8', windowsHide: true,
  })
  if (run.error) throw run.error
  assert.equal(run.status, 0, run.stdout + run.stderr)
  assert.doesNotMatch(run.stderr || '', /(?:SCRIPT ERROR|Parse Error|^ERROR:)/m)
  return run.stdout
}

console.log('Archetype QA output: ' + work)
try {
  const source = Object.fromEntries(archetypes.map(archetype => [
    archetype, call('generator.create_character', {
      archetype, motion: 'modular-study', actionPack: 'extended', facing: 'all',
    }),
  ]))
  const project = call('project.export_file')
  writeFileSync(join(work, 'archetypes.spriteforge'), Buffer.from(project.data, 'base64'))
  const { id: projectId } = call('project.import_file', { data: project.data })
  const imported = engine.store.load(projectId).p.assets
  const previews = new Map(directions.map(direction => [direction, new Set()]))
  for (const [archetype, { directionSet }] of Object.entries(source)) {
    assert.deepEqual(Object.keys(directionSet.members), directions)
    for (const direction of directions) {
      const asset = imported[directionSet.members[direction]]
      assert.ok(tags.every(tag => asset.clips.some(clip => clip.tag === tag && clip.direction === direction)))
      const image = engine.store.render(asset, 0)
      assert.ok(image.data.some((alpha, i) => i % 4 === 3 && alpha > 0))
      const bytes = png(image)
      previews.get(direction).add(bytes.toString('base64'))
      writeFileSync(join(work, archetype + '-' + direction + '-idle.png'), bytes)
    }
  }
  for (const [direction, images] of previews) assert.equal(images.size, archetypes.length, 'Duplicate archetype preview in ' + direction)
  console.log('PASS: 12 non-empty imported idle previews with distinct archetypes per direction.')
  if (!previewOnly) for (const [archetype, { directionSet }] of Object.entries(source)) {
    assert.deepEqual(Object.keys(directionSet.members), directions)
    const uniqueAtlases = new Set()
    for (const direction of directions) {
      const dir = join(work, archetype + '-' + direction)
      const pack = join(dir, 'pack')
      mkdirSync(pack, { recursive: true })
      const { data, metadata } = call('export.engine', { projectId, engine: 'godot', ids: [directionSet.members[direction]] })
      assert.ok(tags.every(tag => metadata.clips.some(clip => clip.tag === tag)))
      assert.ok(metadata.clips.every(clip => clip.direction === direction && clip.frames.length >= 1))
      const entries = unzipSync(Buffer.from(data, 'base64'))
      uniqueAtlases.add(Buffer.from(entries['atlas.png']).toString('base64'))
      for (const [name, bytes] of Object.entries(entries)) {
        assert.match(name, /^[\w.-]+$/)
        writeFileSync(join(pack, name), bytes)
      }
      writeFileSync(join(dir, 'project.godot'), 'config_version=5\n[application]\nconfig/name="Spriteforge archetype runtime QA"\n[rendering]\nrenderer/rendering_method="gl_compatibility"\n')
      copyFileSync(new URL('./fixtures/verify-tool-animation.gd', import.meta.url), join(dir, 'verify.gd'))
      runGodot(dir, 'import.log', ['--import'])
      const report = runGodot(dir, 'playback.log', ['--fixed-fps', '60', '--quit-after', '1800', '--script', 'res://verify.gd'])
      assert.match(report, /Modular idle and walk loops passed\./)
      assert.match(report, /Run, jump, attack, hurt and KO passed\./)
      assert.match(report, /Mine, scythe, fishing and dig passed\./)
      console.log(archetype + ' ' + direction + ': ' + metadata.clips.length + ' clips exported; core playback verified in Godot')
    }
    assert.equal(uniqueAtlases.size, directions.length, archetype + ': duplicate atlas between directions')
  }
  if (!previewOnly) console.log(`PASS: ${archetypes.length} archetypes × ${directions.length} directions × ${tags.length} required clips (plus farm playback checks).`)
} finally {
  engine.store.db.close()
}
