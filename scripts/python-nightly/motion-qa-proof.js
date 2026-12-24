import { readFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { Engine } from '../../core/index.js'
import { findAsset } from '../../core/store.js'
import assert from 'node:assert/strict'

export async function motionProof(python, evidence) {
  const render = async (file, groups) => {
    const engine=new Engine(':memory:')
    const bytes=readFileSync(file)
    const sha=createHash('sha256').update(bytes).digest('hex')
    try {
      const imported=await engine.execute('project.import_file',{data:bytes.toString('base64')})
      assert.ok(imported.ok,imported.error?.message)
      const before=engine.store.load(imported.result.id)
      const counts=()=>['projects','revisions','blobs','audit'].map(t=>engine.store.db.prepare('select count(*) n from '+t).get().n)
      const initialCounts=counts()
      const rendered=Object.fromEntries(Object.entries(groups).map(([key, {assetId, indices}])=>{
        const a=findAsset(before.p,assetId)
        return [key,{width:a.width,height:a.height,frames:indices.map(i=>engine.store.render(a,i).data.toString('base64'))}]
      }))
      assert.deepEqual(engine.store.load(imported.result.id),before)
      assert.deepEqual(counts(),initialCounts)
      assert.equal(createHash('sha256').update(readFileSync(file)).digest('hex'),sha)
      return rendered
    } finally {engine.store.db.close()}
  }
  const hereditary=await render('sample/scene-native-cultivation-pro/evidence/scene-cultivation-combined.spriteforge',{
    herbalist:{assetId:'6daefe06-d4e',indices:[1,2,3,4,5,6,7,8]}
  })
  const root='sample/character-final-visual-pro'
  const groups=JSON.parse(readFileSync(root+'/proof.json','utf8')).group
  const orchard=await render(root+'/worker-motion.spriteforge',Object.fromEntries(
    Object.entries(groups).map(([key, assetId])=>[key,{assetId,indices:Array.from({length:12},(_,i)=>i)}])
  ))
  const child=spawnSync(python,['-I','-B','scripts/python-nightly/motion-qa-proof.py',...(evidence?['--evidence',evidence]:[])],{
    input:JSON.stringify({...hereditary,orchard}),encoding:'utf8',timeout:20000,maxBuffer:1024*1024
  })
  assert.equal(child.status,0,child.stderr||String(child.error))
  return JSON.parse(child.stdout)
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const result=await motionProof(process.env.SPRITEFORGE_TEST_PYTHON||'python3',process.argv[2])
  console.log(JSON.stringify({
    clean:result.clean,corruptionCandidates:result.corrupt.candidates,
    damagedBackWalkSeam:result.damagedBackWalkSeam,
    cleanContact:result.recordedContact.clean.maxWorldDrift,
    corruptContact:result.recordedContact.corrupted.maxWorldDrift,
    occluded:result.recordedContact.occluded.unknown,
    pureTests:result.pureTests
  },null,2))
}
