import test from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {mkdtemp,readFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {studio} from '../sdk.js'
import {decode} from '../core/raster.js'
import {restoreWell,prepare,reviewedPoints,validatedCandidates,runPilot} from '../scripts/python-selective-outline/pilot.js'
const python=process.env.SPRITEFORGE_TEST_PYTHON
const opts={skip:!(python&&spawnSync(python,['--version']).status===0)?'set SPRITEFORGE_TEST_PYTHON to opt into optional Python tests':false}
test('native well selective existing upper-left contour: 14 pixels, exact masks, same scene and reversible SDK',opts,async t=>{
 const dir=await mkdtemp(join(tmpdir(),'selective-outline-'));t.after(()=>rm(dir,{recursive:true,force:true}))
 const r=await runPilot(dir,python)
 assert.equal(r.changedPixels,14)
 assert.deepEqual(r.edits.map(({x,y})=>[x,y]),reviewedPoints.slice(0,-1))
 assert.equal(r.sceneChangedPixels,14);assert.equal(r.artisticScore,null);assert.equal(r.reward,null)
 const A=decode(await readFile(join(dir,'context-before.png'))),B=decode(await readFile(join(dir,'context-after.png')))
 let changed=0
 for(let i=0;i<A.data.length;i+=4){assert.equal(A.data[i+3],B.data[i+3]);if(A.data.readUInt32BE(i)!==B.data.readUInt32BE(i))changed++}
 assert.equal(changed,14)
 const a=decode(await readFile(join(dir,'well-before.png'))),b=decode(await readFile(join(dir,'well-after.png')))
 for(const [x,y] of [[41,9],[28,17],[33,21],[7,22],[8,24],[4,16],[20,40]])assert.equal(a.data.readUInt32BE((y*a.w+x)*4),b.data.readUInt32BE((y*a.w+x)*4))
 for(const name of ['well-before.png','well-after.png','changed-mask.png','context-before-after-1x.png','context-before-after-4x.png','context-after.png','report.json'])assert.deepEqual(await readFile(join(dir,name)),await readFile(new URL('../sample/python-selective-outline/'+name,import.meta.url)))
})
test('mask and version authorization; isolated contour, unapproved direction, protected and stale proposals fail closed',opts,async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const i=await restoreWell(app),r=await prepare(app,{...i,python})
 const result={digest:r.packet.digest,edits:r.edits}
 assert.equal(validatedCandidates(r.packet,result).length,14)
 for(const e of [{x:41,y:9,from:'#342a32',to:'#633e49'},{x:4,y:16,from:'#342a32',to:'#633e49'},{x:19,y:5,from:'#342a32',to:'#ffffff'}]){
  assert.throws(()=>validatedCandidates(r.packet,{...result,edits:[...r.edits,e]}))
 }
 assert.throws(()=>validatedCandidates(r.packet,{...result,digest:'0'.repeat(64)}))
 const noReview=await prepare(app,{...i,points:[],python});assert.equal(noReview.status,'abstain')
 const isolated=await prepare(app,{...i,points:[[4,16]],python});assert.equal(isolated.status,'abstain')
 await app.call('selection.create_mask',{assetId:i.assetId,mode:'rectangle',x:19,y:5,width:1,height:1})
 await app.call('protected_regions.save',{assetId:i.assetId,name:'Protected top roof ink'})
 await app.call('selection.create_mask',{assetId:i.assetId,mode:'clear'})
 await assert.rejects(r.commit,/version|conflict|changed this project/i)
 const safe=await prepare(app,{...i,python});assert.ok(safe.edits.every(e=>e.x!==19||e.y!==5));assert.ok(safe.edits.length<14)
 assert.throws(()=>validatedCandidates(safe.packet,result))
 await app.call('asset.update',{assetId:i.assetId,patch:{description:'new author revision'}})
 await assert.rejects(safe.commit,/version|conflict|changed this project/i)
})
