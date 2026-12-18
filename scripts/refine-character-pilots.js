// Refine copies of the editable Temple Knight and Orc QA pilots. Does not install or replace assets.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { spawnSync } from 'node:child_process'
import { Resvg } from '@resvg/resvg-js'
import { unzipSync, zipSync } from 'fflate'
import { Engine } from '../core/index.js'
import { bitmap, blit, bounds, color, decode, map, png, resize, set } from '../core/raster.js'
import { fitHumanoidArms } from '../core/humanoid-rig.js'
import { radians, solveSkeleton } from '../core/skeleton.js'

const [source = 'output/personaj-pilot/temple-knight-ork-pilot.spriteforge', destination = 'output/personaj-pilot-v2', godot] = process.argv.slice(2)
const output = path.resolve(destination)
const relativeOutput = path.relative(path.resolve('output'), output)
assert.ok(relativeOutput && !relativeOutput.startsWith('..') && !path.isAbsolute(relativeOutput), 'Use a separate directory under output')
assert.ok(!fs.existsSync(output), 'Choose a fresh output directory')
const engine = new Engine(':memory:')
const run = (tool, args) => {
  const r = engine.call(tool, args)
  assert.ok(r.ok, r.error?.message)
  return r.result
}
const directions = ['down', 'left', 'right', 'up']
const titles = ['Temple Knight', 'Orc']
const speeds = { right: [8 / .76, 0], left: [-8 / .76, 0], down: [0, 8 / .76], up: [0, -8 / .76] }
const floor = [0, 1, 2, 3, 4, 5, 6, 7]
const ends = [['near-foot', [0, 1, 2, 3, 4]], ['far-foot', [4, 5, 6, 7]]]
const ink = Object.fromEntries(Object.entries({
  d: '#272238', c: '#3e4385', b: '#535eb4', l: '#7381ce', g: '#d8a753', h: '#f2d797',
  o: '#4c452c', m: '#76613e', t: '#a17b48', s: '#7f9b52', p: '#abc374',
}).map(([key, hex]) => [key, color(hex)]))
const cape = {
  down: [8, 15, ['..dd........dd..','.dbbd......dbbd.','dbbcd......dcbbd','dbcdd......ddcbd','dcdd........ddcd','.dd..........dd.']],
  right: [7, 15, ['...ddd....','..dbbd....','..dbldd...','.dbblcd...','.dbbcd....','dbbccd....','dbbcdd....','dcdd......','.dd.......']],
  up: [8, 15, ['...dddddddddd...', '..dblbbbbbcbdd..', '.dbblbbbbbccbbd.', '.dbllbbbbbcccbd.', 'dbbllbbbbccccbbd', 'dbblbbbbbccccbbd', 'dbbllbbbbcccbbcd', '.dbbbdddddbbbcd.', '..ddd.....ddd...']],
}
const shoulders = {
  down: [6, 15, ['..ddd..........ddd..','.dottd........dttod.','dosstdd......ddssod','dommmd........dmmmod','.dddd..........dddd.']],
  right: [8, 15, ['..dddd.....','.dotttd....','dosssmdd...','dommmttd...','.ddoddd....']],
  up: [6, 15, ['..ddd..........ddd..','.dottd........dttod.','domstdd......ddtsod','dommmmd......dmmmmod','.dddd..........dddd.']],
}

function art(spec, mirror = false) {
  const [x, y, rows] = spec, b = bitmap(32, 32)
  rows.forEach((row, dy) => [...row].forEach((mark, dx) => {
    if (ink[mark]) set(b, mirror ? 31 - x - dx : x + dx, y + dy, ink[mark])
  }))
  return b
}

function addTorsoLayer(a, name, image, index) {
  const torso = a.layers.find((layer) => layer.name === 'Tunic')
  const binding = a.skeleton.bindings.find((b) => b.layerId === torso.id)
  assert.ok(binding)
  const layer = engine.store.layer(name, image)
  a.layers.splice(index, 0, layer)
  a.skeleton.bindings.push({ ...structuredClone(binding), layerId: layer.id })
}

function style(a, title, direction) {
  for (const layer of a.layers) if (['Scarf', 'Scarf tail'].includes(layer.name)) layer.visible = false
  const side = direction === 'left' || direction === 'right', back = direction === 'up'
  const spec = (title === 'Temple Knight' ? cape : shoulders)[side ? 'right' : direction]
  const count = a.layers.findIndex(({ name }) => name === 'Tunic')
  addTorsoLayer(a, title === 'Temple Knight' ? 'Short mantle' : 'Shoulder plates',
    art(spec, direction === 'left'), back || title === 'Orc' ? count + 1 : count)
  if (title === 'Temple Knight' && direction === 'down') {
    addTorsoLayer(a, 'Temple crest', art([13, 16, ['..ddd..','.dghgd.','dghhhgd','.dghgd.','..dgd..','...d...']]), count + 2)
  }
}

function walkFrames(asset) { return asset.frames.filter(({ tag }) => tag === 'walk') }

function stanceData(a, direction) {
  const frames = walkFrames(a), velocity = speeds[direction]
  assert.equal(frames.length, 8)
  let elapsed = 0
  const samples = frames.map((f) => {
    const j = solveSkeleton(a.skeleton, f)
    const current = { ms: elapsed, near: [j.get('near-foot').x, j.get('near-foot').y], far: [j.get('far-foot').x, j.get('far-foot').y] }
    elapsed += f.duration
    return current
  })
  // Measure the translation axis, comparing each planted half-step against its own initial position.
  const axis = velocity[0] ? 0 : 1
  const drift = Math.max(...ends.flatMap(([foot, indices]) => {
    const key = foot.startsWith('near') ? 'near' : 'far'
    const origin = samples[indices[0]][key][axis] + velocity[axis] * samples[indices[0]].ms / 1000
    return indices.map((index) => Math.abs(samples[index][key][axis] + velocity[axis] * samples[index].ms / 1000 - origin))
  }))
  return { samples, velocity, drift, duration: elapsed }
}

function solveContact(a, frame) {
  let lower = 0
  const rest = solveSkeleton(a.skeleton, { ...frame, ikTargets: {} })
  for (const chain of a.skeleton.chains.filter(({ id }) => id.endsWith('-foot'))) {
    const j = rest.get(chain.upperId), target = frame.ikTargets[chain.id]
    const reach = [chain.lowerId, chain.endId].reduce((s, id) => s + Math.hypot(...a.skeleton.bones.find((b) => b.id === id).offset), 0)
    const dx = target[0] - j.x
    assert.ok(Math.abs(dx) < reach, 'Stride exceeded leg width')
    lower = Math.max(lower, target[1] - j.y - Math.sqrt(reach * reach - dx * dx) + .04)
  }
  frame.bonePose.hips.y += lower
  fitHumanoidArms(a.skeleton, frame, 0, 1)
  const joints = solveSkeleton(a.skeleton, frame)
  for (const id of ['near-foot', 'far-foot', 'near-hand', 'far-hand']) {
    const joint = joints.get(id)
    const target = frame.ikTargets[id]
    assert.ok(Math.hypot(joint.x - target[0], joint.y - target[1]) < .001, 'Unreachable walk contact: ' + id)
    const prev = frame.bonePose[id] ?? {}
    frame.bonePose[id] = { ...prev, degrees: (prev.degrees ?? 0) - joint.angle / radians }
  }
}

function walk(a, title, direction) {
  const side = direction === 'right' || direction === 'left'
  const sign = ['right', 'down'].includes(direction) ? 1 : -1
  const orc = title === 'Orc'
  if (side && !orc) return // Knight's original lateral gait already matches 8 px at 760 ms.
  const slides = [2, 1, 0, -1, -2, -1.35, .35, 1.6]
  const lift = [0, 0, 0, 0, 0, 1.25, 2.3, .85]
  const frames = walkFrames(a)
  for (const i of floor) {
    const f = frames[i]
    f.duration = 95
    if (orc) {
      f.bonePose.hips.y += [0, .95, .52, -.16][i % 4]
      f.bonePose.hips.x = side ? sign * [.36, .88, .54, .15][i % 4] : [.5, .9, .62, .18][i % 4] * (i < 4 ? 1 : -1)
      f.bonePose.torso.degrees = side ? sign * [8, 12, 10, 6][i % 4] : [.8, 3.6, 2, .4][i % 4] * (i < 4 ? 1 : -1)
    }
    for (const [foot, phase] of [['near-foot', i], ['far-foot', (i + 4) % 8]]) {
      const t = f.ikTargets[foot]
      if (side) {
        t[0] = (direction === 'right' ? 16.95 : 14.05) + sign * slides[phase]
        t[1] = 27.28 - lift[phase]
      } else {
        t[1] = (orc ? 26.1 : 26) + sign * slides[phase] - lift[phase] * .65
      }
    }
    solveContact(a, f)
  }
}

try {
  const previous = fs.readFileSync(source)
  const { id: projectId } = run('project.import_file', { data: previous.toString('base64') })
  const original = engine.store.load(projectId).p.assets
  const rows = titles.map((title) => {
    const master = Object.values(original).find((a) => a.name.startsWith(title + ' ') &&
      a.source === 'Skeleton template' && a.directionSet?.members.down === a.id)
    assert.ok(master, title)
    return { title, base: master.directionSet.members, revised: run('character.duplicate_direction_set',
      { projectId, assetId: master.id, name: title + ' refined' }).directionSet.members }
  })
  const { p, row } = engine.store.load(projectId)
  const metrics = []
  for (const { title, base, revised } of rows) for (const direction of directions) {
    const old = original[base[direction]], next = p.assets[revised[direction]]
    style(next, title, direction)
    walk(next, title, direction)
    assert.equal(next.frames.length, old.frames.length)
    assert.deepEqual(next.clips, old.clips)
    const before = stanceData(old, direction), after = stanceData(next, direction)
    assert.ok(after.drift <= .5, title + ' ' + direction + ' exceeds half-pixel foot drift')
    for (const [i, f] of next.frames.entries()) {
      assert.equal(f.event, old.frames[i].event)
      const b = bounds(engine.store.render(next, i))
      assert.ok(b && b.x > 0 && b.y > 0 && b.x + b.w < 32 && b.y + b.h < 32, title + ' ' + direction + ' clips at frame ' + i)
    }
    metrics.push({ title, direction, assetId: next.id, before: before.drift, ...after })
  }
  engine.store.save(p, row, 'refine-pilot-art-and-locomotion')
  fs.mkdirSync(output, { recursive: true })
  const project = run('project.export_file', { projectId })
  fs.writeFileSync(path.join(output, 'refined-character-pilots.spriteforge'), Buffer.from(project.data, 'base64'))
  const checkProject = run('project.import_file', { data: project.data })
  for (const { title, revised } of rows) {
    const args = { projectId, assetId: revised.down, tags: ['idle', 'walk'], columns: 12 }
    const export_ = run('character.export_direction_set', args)
    assert.equal(export_.metadata.frames.length, 48)
    assert.deepEqual(run('character.export_direction_set', { ...args, projectId: checkProject.id }).metadata, export_.metadata)
    fs.writeFileSync(path.join(output, title.toLowerCase().replaceAll(' ', '-') + '-v2.zip'), Buffer.from(export_.data, 'base64'))
  }
  // Use the actual rendered frames, not independently drawn comparison art.
  const width = 870, height = 510
  const markup = ['<rect width="100%" height="100%" fill="#182338"/>',
    '<text x="28" y="42" fill="#ffedc7" font-size="26" font-weight="bold">Spriteforge · Siluet və gediş sınağı</text>',
    '<text x="28" y="68" fill="#c0c9dc" font-size="14">Yuxarıda əvvəlki rəngsiz siluet; aşağıda yeni siluet və 3× sprite</text>',
    ...['Öndən', 'Soldan', 'Sağdan', 'Arxadan'].map((d, i) => '<text x="' + (235 + i * 149) + '" y="104" text-anchor="middle" fill="#f0d4a3" font-size="15">' + d + '</text>'),
    ...rows.flatMap(({ title }, i) => ['<text x="28" y="' + (164 + i * 171) + '" fill="#fff0d6" font-size="20" font-weight="bold">' + title + '</text>',
      ...directions.map((_, j) => '<rect x="' + (168 + j * 149) + '" y="' + (113 + i * 171) + '" width="134" height="153" rx="10" fill="#293951" stroke="#42546e"/>')]),
    '<text x="28" y="481" fill="#c0c9dc" font-size="13">Şərflər söndürülüb. Plaş və çiyinlik öz qatlarındadır. Heç bir yeni klip əlavə edilməyib.</text>',
  ].join('')
  const board = decode(Buffer.from(new Resvg('<svg xmlns="http://www.w3.org/2000/svg" font-family="Arial,sans-serif" width="' + width + '" height="' + height + '">' + markup + '</svg>').render().asPng()))
  const silhouette = (b) => map(b, (pixel) => [236, 223, 191, pixel[3]])
  for (const [r, { base, revised }] of rows.entries()) for (const [d, direction] of directions.entries()) {
    const former = original[base[direction]], current = p.assets[revised[direction]]
    const frame = (a) => a.frames.findIndex(({ tag }) => tag === 'walk') + 1
    const old = engine.store.render(former, frame(former)), fresh = engine.store.render(current, frame(current))
    blit(board, silhouette(old), 219 + d * 149, 118 + r * 171)
    blit(board, silhouette(fresh), 176 + d * 149, 179 + r * 171)
    blit(board, resize(fresh, 96, 96), 202 + d * 149, 153 + r * 171)
  }
  fs.writeFileSync(path.join(output, 'pilot-ve-siluet.png'), png(board))
  fs.writeFileSync(path.join(output, 'walk-audit.json'), JSON.stringify(metrics, null, 2))
  if (godot) {
    const work = path.join(output, 'godot')
    const pack = path.join(work, 'pack')
    fs.mkdirSync(pack, { recursive: true })
    const ids = rows.flatMap(({ revised }) => Object.values(revised))
    const worker = Object.values(original).find((a) => a.generator?.facing === 'right' && a.clips?.some(({ tag }) => tag === 'water'))
    assert.ok(worker)
    const packed = run('export.engine', { projectId, engine: 'godot', ids: [...ids, worker.id] })
    for (const [name, bytes] of Object.entries(unzipSync(Buffer.from(packed.data, 'base64'))))
      fs.writeFileSync(path.join(pack, name), bytes)
    fs.copyFileSync(new URL('./fixtures/verify-refined-pilots.gd', import.meta.url), path.join(work, 'verify.gd'))
    fs.copyFileSync(path.join(output, 'walk-audit.json'), path.join(work, 'walk-audit.json'))
    fs.writeFileSync(path.join(work, 'project.godot'), 'config_version=5\n[application]\nconfig/name="Spriteforge refined pilots"\n[rendering]\nrenderer/rendering_method="gl_compatibility"\n')
    for (const args of [['--import'], ['--fixed-fps', '60', '--quit-after', '1800', '--script', 'res://verify.gd']]) {
      const r = spawnSync(path.resolve(godot), ['--headless', '--path', work, ...args], { encoding: 'utf8', timeout: 50000, windowsHide: true })
      if (r.error) throw r.error
      assert.equal(r.status, 0, r.stdout + r.stderr)
      if (args[0] !== '--import') {
        assert.match(r.stdout, /Godot: 16 pilot clips and watering verified/)
        fs.writeFileSync(path.join(output, 'godot-result.txt'), r.stdout)
        console.log(r.stdout.trim())
      }
    }
  }
  const bundleFiles = fs.readdirSync(output).filter((name) => /\.(spriteforge|zip|json|txt)$/.test(name))
  fs.writeFileSync(path.join(output, 'refined-pilots.zip'), zipSync(Object.fromEntries(bundleFiles.map((name) => [name, fs.readFileSync(path.join(output, name))]))))
  console.log(metrics.map(({ title, direction, before, drift }) => title + ' ' + direction + ': ' + before.toFixed(3) + ' -> ' + drift.toFixed(3) + ' px').join('\n'))
} finally { engine.store.db.close() }
