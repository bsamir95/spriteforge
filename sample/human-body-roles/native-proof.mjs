// Source-only, replay using the already delivered 350-frame native archive ZIP.
// Nothing is downloaded or authored via a generator here.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {unzipSync} from 'fflate'
import {Engine} from '../../core/index.js'
import {skeletonContacts} from '../../core/skeleton.js'
import {bitmap,blit,png,resize,bounds} from '../../core/raster.js'
const [sourcePath,out]=process.argv.slice(2);assert.ok(sourcePath&&out)
const bytes=readFileSync(sourcePath), sha=createHash('sha256').update(bytes).digest('hex')
assert.equal(sha,'83598ed52694280fe00cc109018b6aebf87f49a3f1f7a0565ef69bd0be172115')
const files=unzipSync(bytes), archive=Buffer.from(files['human-cardinal-editable.spriteforge']).toString('base64')
const source=JSON.parse(Buffer.from(files['proof.json']).toString())
const e=new Engine(':memory:')
const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
try{
 const projectId=call('project.import_file',{data:archive}).id
 const run=(tool,args={})=>call(tool,{projectId,...args})
 const original=structuredClone(e.store.load(projectId).p), ids=Object.fromEntries(source.assets.map(a=>[a.direction,a.id]))
 // Exact old check in the pre-fix code, intentionally false on all source views.
 for(const id of Object.values(ids)){
  const a=original.assets[id],chains=new Set(a.skeleton.chains.map(c=>c.id))
  assert.ok(!['near-hand','far-hand','near-foot','far-foot'].every(id=>chains.has(id)))
 }
 const ratios=[{scaleX:.94,scaleY:.94},{scaleX:.98,scaleY:.98}]
 let variant, chosen, trials=[]
 for(const p of ratios){
  const r=e.call('character.retarget_dimensions_set',{projectId,assetId:ids.down,name:'Role-aware native body variant',...p})
  trials.push({...p,ok:r.ok,...(!r.ok?{error:r.error.message}:{})})
  if(r.ok){variant=r.result.directionSet.members;chosen=p;break}
  assert.deepEqual(e.store.load(projectId).p,original)
 }
 assert.ok(variant)
 const current=e.store.load(projectId).p,rows=[],preview=bitmap(4*32*2,8*32)
 let maxError=0, totalFrames=0, totalContacts=0
 for(const [column,dir] of ['down','left','right','up'].entries()){
  const before=original.assets[ids[dir]], after=current.assets[variant[dir]]
  assert.deepEqual(current.assets[ids[dir]],before)
  assert.equal(after.frames.length,before.frames.length)
  assert.deepEqual(after.clips,before.clips);assert.deepEqual(after.anchor,before.anchor)
  assert.deepEqual(after.skeleton.chains,before.skeleton.chains)
  let contacts=0,relative=0,changed=0,transparent=0,edge=0,sourceEdge=0
  const edgeFrames=[], sourceEdgeFrames=[]
  const touchesEdge=(b,im)=>b&&(b.x===0||b.y===0||b.x+b.w===im.w||b.y+b.h===im.h)
  for(let i=0;i<after.frames.length;i++){
   const f=after.frames[i],old=before.frames[i]
   assert.deepEqual([f.tag,f.duration,f.event],[old.tag,old.duration,old.event])
   for(const c of skeletonContacts(after.skeleton,f)){
    assert.ok(c.error<1e-5);maxError=Math.max(maxError,c.error);contacts++
    if(!Array.isArray(f.ikTargets[c.chainId]))relative++
   }
   const art=e.store.render(after,i),previous=e.store.render(before,i),box=bounds(art)
   if(!art.data.equals(previous.data))changed++
   if(!box)transparent++
   else if(touchesEdge(box,art)){edge++;edgeFrames.push(i)}
   if(touchesEdge(bounds(previous),previous)){sourceEdge++;sourceEdgeFrames.push(i)}
  }
  totalFrames+=after.frames.length;totalContacts+=contacts
  rows.push({dir,frames:after.frames.length,changed,contacts,relative,transparent,edge,edgeFrames,sourceEdge,sourceEdgeFrames})
  const indexes=after.frames.flatMap((f,i)=>f.tag==='walk'?[i]:[]).slice(0,8)
  for(const [y,index] of indexes.entries()){
   blit(preview,e.store.render(before,index),2*column*32,y*32)
   blit(preview,e.store.render(after,index),(2*column+1)*32,y*32)
  }
 }
 assert.equal(totalFrames,350);assert.ok(totalContacts>0)
 run('history.undo');assert.deepEqual(e.store.load(projectId).p,original)
 run('history.redo');assert.deepEqual(e.store.load(projectId).p,current)
 const portable=run('project.export_file',{assetIds:Object.values(variant)}).data
 const restoredId=call('project.import_file',{data:portable}).id
 const reopened=e.store.load(restoredId).p
 for(const id of Object.values(variant)){
  const a=current.assets[id],b=reopened.assets[id]
  assert.deepEqual(a.frames,b.frames)
  for(let i=0;i<a.frames.length;i++)assert.deepEqual(e.store.render(a,i),e.store.render(b,i))
 }
 mkdirSync(out,{recursive:true})
 writeFileSync(join(out,'walk-before-after-1x.png'),png(preview))
 writeFileSync(join(out,'walk-before-after-3x.png'),png(resize(preview,preview.w*3,preview.h*3)))
 const proof={archiveSHA256:sha,oldGateRejects:4,ratios:trials,chosen,rows,totalFrames,totalContacts,maxError,sourceUnchanged:true,oneUndoRedo:true,portableExact:totalFrames}
 writeFileSync(join(out,'proof.json'),JSON.stringify(proof,null,2)+'\n')
 console.log(proof)
}finally{e.store.db.close()}
