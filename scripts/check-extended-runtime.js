import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { unzipSync } from 'fflate'
import { Engine } from '../core/index.js'
import { extendedActionTags } from '../core/extended-actions.js'

const [source, godot] = process.argv.slice(2)
assert.ok(source && godot, 'Usage: node scripts/check-extended-runtime.js <archetypes.spriteforge> <godot-executable>')
const e = new Engine(':memory:')
const run = (tool, args) => {
  const r = e.call(tool, args)
  assert.ok(r.ok, r.error?.message)
  return r.result
}
try {
  const { id: projectId } = run('project.import_file', { data: fs.readFileSync(source).toString('base64') })
  const assets = Object.values(e.store.load(projectId).p.assets)
  const views = ['farmer','temple-knight','orc'].flatMap((role) => {
    const a = assets.find((a) => a.generator?.archetype === role && a.directionSet?.members?.down === a.id)
    assert.ok(a, 'Missing four-view archetype: ' + role)
    return Object.values(a.directionSet.members)
  })
  assert.equal(new Set(views).size, 12)
  // Export only the clips being exercised; the exact authored frames and metadata stay unchanged.
  const { p, row } = e.store.load(projectId)
  for (const id of views) {
    const a = p.assets[id], next = [], indices = new Map()
    for (const [index, frame] of a.frames.entries()) if (extendedActionTags.includes(frame.tag)) {
      indices.set(index, next.length)
      next.push(frame)
    }
    a.frames = next
    a.clips = a.clips.filter(({ tag }) => extendedActionTags.includes(tag)).map((clip) =>
      clip.order ? { ...clip, order: clip.order.map((index) => indices.get(index)) } : clip)
  }
  e.store.save(p, row, 'prepare-extended-runtime-fixture')
  const { data, metadata } = run('export.engine', { ids: views, projectId, engine: 'godot' })
  assert.equal(metadata.clips.filter(({ tag }) => extendedActionTags.includes(tag)).length, 156)
  const output = path.resolve('output')
  fs.mkdirSync(output, { recursive: true })
  const work = fs.mkdtempSync(path.join(output, 'extended-runtime-'))
  fs.mkdirSync(path.join(work, 'pack'))
  for (const [name, bytes] of Object.entries(unzipSync(Buffer.from(data, 'base64')))) {
    assert.match(name, /^[\w.-]+$/)
    fs.writeFileSync(path.join(work, 'pack', name), bytes)
  }
  fs.writeFileSync(path.join(work, 'tags.json'), JSON.stringify(extendedActionTags))
  fs.writeFileSync(path.join(work, 'project.godot'), 'config_version=5\n[application]\nconfig/name="Spriteforge extended action QA"\n[rendering]\nrenderer/rendering_method="gl_compatibility"\n')
  fs.copyFileSync(new URL('./fixtures/verify-extended-runtime.gd', import.meta.url), path.join(work, 'verify.gd'))
  for (const args of [['--import'], ['--fixed-fps', '60', '--quit-after', '360', '--script', 'res://verify.gd']]) {
    const r = spawnSync(path.resolve(godot), ['--headless', '--path', work, ...args], { timeout: 75000, encoding: 'utf8', windowsHide: true })
    if (r.error) throw r.error
    assert.equal(r.status, 0, r.stdout + r.stderr)
    if (args[0] !== '--import') {
      assert.match(r.stdout, /156 extended clips played/)
      console.log(r.stdout.trim())
    }
  }
} finally { e.store.db.close() }
