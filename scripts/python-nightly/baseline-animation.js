// Explicit opt-in required, no automatic interpreter discovery/install.
import { Engine } from '../../core/index.js'
import { readFileSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
const e = new Engine(':memory:')
const source = 'sample/scene-native-cultivation-pro/evidence/scene-cultivation-combined.spriteforge'
try {
  const imported=await e.execute('project.import_file',{data:readFileSync(source).toString('base64')})
  assert.ok(imported.ok, imported.error?.message)
  const projectId=imported.result.id, before=e.store.row(projectId).version
  const report=await e.execute('python_analysis.inspect',{projectId,assetId:'6daefe06-d4e',frames:[1,2,3,4,5,6,7,8]})
  assert.ok(report.ok,report.error?.message)
  assert.equal(e.store.row(projectId).version,before)
  writeFileSync(process.argv[2]??'sample/python-nightly-pro/baseline-animation.json',JSON.stringify({source,...report.result.analysis},null,2)+'\n')
  console.log('8 native authored frames; no source revisions')
} finally { e.store.db.close() }
