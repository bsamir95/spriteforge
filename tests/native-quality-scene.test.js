import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
const read=p=>JSON.parse(readFileSync(p,'utf8'))
const sha=p=>createHash('sha256').update(readFileSync(p)).digest('hex')
const root='sample/native-quality/scene'
test('native scene replay changes only the selected two prop placements and retains editable project',()=>{
 const out=mkdtempSync(join(tmpdir(),'sf-native-prop-scene-'))
 try{
  const p=spawnSync(process.execPath,['scripts/native-quality/scene-pilot.js',out],{encoding:'utf8',timeout:90000})
  assert.equal(p.status,0,p.stderr||String(p.error))
  const actual=read(join(out,'proof.json')),expected=read(root+'/proof.json')
  for(const key of ['beforeHash','afterHash','changedPixels','sourceSha256','unchangedTerrainPlayerAndCollision','sourceUnchanged','portableExact'])assert.deepEqual(actual[key],expected[key])
  assert.equal(actual.changedPixels,2159)
  for(const k of ['before.png','after.png','comparison.png'])assert.equal(sha(join(out,k)),sha(root+'/'+k))
  assert.deepEqual(actual.placements.map(x=>[x.name,x.changedPixels,x.pngSha256,x.anchor]),expected.placements.map(x=>[x.name,x.changedPixels,x.pngSha256,x.anchor]))
 }finally{rmSync(out,{recursive:true,force:true})}
})

test('five role and material changes replay actual scene with no pixels changed outside native placement bounds',()=>{
 const out=mkdtempSync(join(tmpdir(),'sf-native-combined-scene-'))
 const root='sample/native-quality/scene-combined'
 try{
  const p=spawnSync(process.execPath,['scripts/native-quality/scene-pilot.js',out,'sample/native-quality/scene/combined-placement-plan.json'],{encoding:'utf8',timeout:90000})
  assert.equal(p.status,0,p.stderr||String(p.error))
  const actual=read(join(out,'proof.json')),expected=read(root+'/proof.json')
  for(const key of ['beforeHash','afterHash','changedPixels','sourceSha256','unchangedTerrainPlayerAndCollision','sourceUnchanged','portableExact'])assert.deepEqual(actual[key],expected[key])
  assert.equal(actual.changedPixels,3486)
  assert.equal(actual.placements.length,5)
  for(const k of ['before.png','after.png','comparison.png'])assert.equal(sha(join(out,k)),sha(root+'/'+k))
  assert.deepEqual(actual.placements.map(x=>[x.name,x.changedPixels,x.pngSha256,x.anchor]),expected.placements.map(x=>[x.name,x.changedPixels,x.pngSha256,x.anchor]))
 }finally{rmSync(out,{recursive:true,force:true})}
})
