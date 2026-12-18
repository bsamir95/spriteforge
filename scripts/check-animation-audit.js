// Optional acceptance pass against the actual exported, editable pilot projects.
// Run on the authored pilot fixture; clip contact windows and speed are fixture-specific.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Engine } from '../core/index.js'

const [source = 'output/personaj-pilot-release/refined-character-pilots.spriteforge',
  baseline = 'output/personaj-pilot/temple-knight-ork-pilot.spriteforge'] = process.argv.slice(2)
const engine = new Engine(':memory:')
const run = (tool, args) => {
  const r = engine.call(tool, args)
  assert.ok(r.ok, r.error?.message)
  return r.result
}
const worldSpeed = 8 / 0.76
const velocities = { down: [0, worldSpeed], left: [-worldSpeed, 0], right: [worldSpeed, 0], up: [0, -worldSpeed] }
function load(file) {
  const { id: projectId } = run('project.import_file', { data: readFileSync(file).toString('base64') })
  const assets = Object.values(engine.store.load(projectId).p.assets)
  return { projectId, assets }
}
function checkPilot({ projectId, assets }, title, rising) {
  const master = assets.find((a) => a.name.startsWith(title + ' ') && a.directionSet?.members?.down === a.id &&
    (rising ? a.name.startsWith(title + ' refined ') : a.source === 'Skeleton template'))
  assert.ok(master, title + ' needs a complete pilot set')
  const contacts = Object.entries(master.directionSet.members).flatMap(([d, assetId]) =>
    [['near-foot', 0, 4], ['far-foot', 4, 7]].map(([boneId, start, end]) =>
      ({ tag: 'walk', assetId, boneId, start, end, velocity: velocities[d], axis: velocities[d][0] ? 'x' : 'y' })))
  const { validation, metadata, data } = run('quality.audit_animation', {
    projectId, assetId: master.id, linkedSet: true, tags: ['idle', 'walk'], contacts,
    preview: { tag: 'walk', positions: [0, 2, 4, 6], cellSize: 32 },
  })
  assert.equal(metadata.rows.length, 4)
  assert.equal(validation.coverage.length, 8)
  assert.equal(validation.contacts.length, 8)
  assert.equal(validation.visual, 'Human Review Required')
  assert.ok(data.startsWith('iVBOR'))
  if (rising) {
    assert.equal(validation.status, 'Passed', JSON.stringify(validation.issues))
    console.log(title + ': all four walk views pass the authored half-pixel drift threshold')
  } else {
    // The audit must catch the originally observed sliding or else the test only proves a false negative.
    const rightSlip = validation.issues.find((i) => i.code === 'foot-drift' && i.direction === 'right')
    assert.ok(rightSlip?.drift > 1, 'Audit did not reproduce original right-view foot slip')
    console.log(title + ': baseline reproduced ' + rightSlip.drift.toFixed(3) + ' px right-view foot slip')
  }
}
try {
  const refined = load(source)
  checkPilot(refined, 'Temple Knight', true)
  checkPilot(refined, 'Orc', true)
  checkPilot(load(baseline), 'Orc', false)
} finally {
  engine.store.db.close()
}
