// Reapply the hand-authored UI pose data to a compatible existing actor using
// public editing tools only. This is a test workflow, not a motion generator.
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {studio} from '../../sdk.js'
import {decode,region,bitmap,blit,png,resize} from '../../core/raster.js'

const out=resolve(process.argv[2]??'output/manual-animation-workflow/human-master-fitted')
const authoredDir=resolve(process.argv[3]??'output/manual-animation-workflow/human')
await mkdir(out,{recursive:true})
const sourcePath='sample/scene-native-cultivation-pro/evidence/scene-cultivation-combined.spriteforge'
const source=await readFile(sourcePath), sha=b=>createHash('sha256').update(b).digest('hex')
const authoredArchive=await readFile(join(authoredDir,'manual-human.spriteforge'))
const authoredProof=JSON.parse(await readFile(join(authoredDir,'proof.json'),'utf8'))
const donor=JSON.parse(authoredArchive).project.assets[authoredProof.assetId]
assert.ok(donor && donor.frames.length===11 && authoredProof.manualAuthoring && authoredProof.editableRestoreExact)
const sourceId='d4b969d8-c34', sdk=studio({database:':memory:'})
let projectId
const call=async(tool,args={})=>(await sdk.call(tool,{...(projectId?{projectId}:{}),...args})).result
const inspect=id=>call('asset.inspect',{assetId:id}).then(r=>r.asset)
const render=async(id,frame=0)=>decode(Buffer.from((await call('render.preview',{assetId:id,frame})).data,'base64'))
try{
 projectId=(await call('project.import_file',{data:source.toString('base64')})).id
 const original=await inspect(sourceId), count=original.frames.length
 assert.equal(count,85)
 assert.ok(original.clips.find(c=>c.tag==='run'))
 assert.ok(original.clips.find(c=>c.tag==='floor-pickup'))
 for(const tag of ['fish-cast','fish-wait','fish-reel'])assert.ok(original.clips.find(c=>c.tag===tag))
 assert.ok(!original.frames.some(f=>['attack','jump','death'].includes(f.tag)))
 const bonePlan=a=>a.skeleton.bones.filter(b=>b.parentId)
 assert.deepEqual(bonePlan(donor),bonePlan(original))
 assert.deepEqual(donor.skeleton.bones.find(b=>!b.parentId).offset,[16,29])
 assert.deepEqual(original.skeleton.bones.find(b=>!b.parentId).offset,[16,28])
 assert.equal(original.frames[0].tag,'idle')
 assert.equal(original.frames[0].ikTargets,undefined)
 const priorImages=[]
 for(let i=0;i<count;i++)priorImages.push(await render(sourceId,i))
 const assetId=(await call('asset.duplicate',{assetId:sourceId,name:'Manual actions — Native herbalist right'})).assetId
 assert.ok(assetId!==sourceId)
 const newFrames=donor.frames.slice(1), priorClips=structuredClone(original.clips)
 const outIndex=i=>count+i-1
 const tagName=t=>t.replace(/^Manual /,'')
 const steps=[]
 const step=(tool,args)=>({tool,args:{assetId,...args}})
 for(const [i,f] of newFrames.entries()){
  const dest=count+i
  steps.push(step('timeline.frame',{index:0,action:'duplicate'}))
  steps.push(step('timeline.frame',{index:1,action:'move',to:dest}))
  steps.push(step('timeline.frame',{index:dest,action:'update',tag:tagName(f.tag),event:f.event,duration:f.duration}))
  for(const [boneId,pose] of Object.entries(f.bonePose??{}))steps.push(step('skeleton.pose',{index:dest,boneId,...pose}))
 }
 // Manual user-style adjustments after reviewing the initial native render:
 // the master has larger hair/clothes than the donor. Avoid actual edge clipping.
 // Jump's visual tuck is stronger; game-world height is owned by runtime motion.
 const fitted=[
   [1,'hips',[-1,0,0]],
   [4,'root',[0,-1,0]],[4,'hips',[0,1,0]],
   [5,'root',[0,-1,0]],
   [6,'root',[0,-1,0]],[6,'near-thigh',[0,0,46]],[6,'near-shin',[0,0,-75]],[6,'far-thigh',[0,0,-38]],[6,'far-shin',[0,0,63]],
   [7,'hips',[0,0,0]],
   [9,'root',[-10,-3,53]],
   [10,'root',[-13,-4,90]],
 ]
 for(const [donorIndex,boneId,[x,y,degrees]] of fitted)
   steps.push(step('skeleton.pose',{index:outIndex(donorIndex),boneId,x,y,degrees}))
 for(const c of donor.clips.filter(c=>c.tag.startsWith('Manual ')))
  steps.push(step('timeline.clip',{tag:tagName(c.tag),direction:c.direction,loop:c.loop,order:c.order.map(outIndex)}))
 // One SDK transaction of normal authoring commands; no imported frame or cel internals.
 await call('workflow.batch',{steps})
 const edited=await inspect(assetId), sourceAfter=await inspect(sourceId)
 assert.deepEqual(sourceAfter,original)
 assert.equal(edited.frames.length,95)
 assert.deepEqual(edited.frames.slice(0,count),original.frames)
 assert.deepEqual(edited.clips.filter(c=>priorClips.some(d=>d.tag===c.tag)),priorClips)
 assert.deepEqual(edited.skeleton,original.skeleton)
 const allImages=[]
 for(let i=0;i<edited.frames.length;i++){
   const im=await render(assetId,i);allImages.push(im)
   if(i<count)assert.deepEqual(im,priorImages[i])
 }
 const distinct=new Set(allImages.slice(count).map(im=>sha(im.data)))
 assert.equal(distinct.size,newFrames.length)
 const visual=allImages.slice(count).map((im,i)=>{
  const seen=new Set(), stack=[]
  let opaque=0,edge=0,partial=0
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){
   const alpha=im.data[4*(y*32+x)+3]; if(!alpha)continue
   opaque++; if(alpha!==255)partial++; if(x===0||y===0||x===31||y===31)edge++
   if(!stack.length)stack.push([x,y])
  }
  while(stack.length){const [x,y]=stack.pop(),k=y*32+x;if(seen.has(k))continue;seen.add(k)
   for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const a=x+dx,b=y+dy;if(a>=0&&a<32&&b>=0&&b<32&&!seen.has(b*32+a)&&im.data[4*(b*32+a)+3])stack.push([a,b])}}
  assert.equal(edge,0,'Manually fitted frame still has edge contact '+i)
  assert.equal(partial,0); assert.equal(seen.size,opaque,'Disconnected raster '+i)
  return {frame:count+i,visible:opaque,edge,partial,connectedPixels:seen.size}
 })

 // All existing source clips and the new one-shot clip order/hold/event metadata.
 const newClips=edited.clips.filter(c=>['attack','jump','death'].includes(c.tag))
 assert.equal(newClips.length,3)
 for(const c of newClips){
  const ui=donor.clips.find(d=>tagName(d.tag)===c.tag)
  assert.deepEqual(c.order,ui.order.map(outIndex));assert.equal(c.loop,false)
  for(const [j,idx] of c.order.entries()){
   const f=donor.frames[ui.order[j]]
   assert.deepEqual([edited.frames[idx].duration,edited.frames[idx].event],[f.duration,f.event])
  }
 }
 const packs={}
 for(const engine of ['godot','phaser']){
  const bytes=Buffer.from((await call('export.engine',{engine,ids:[assetId]})).data,'base64')
  await writeFile(join(out,engine+'.zip'),bytes)
  packs[engine]=unzipSync(bytes)
 }
 assert.deepEqual(packs.godot['atlas.png'],packs.phaser['atlas.png'])
 assert.deepEqual(packs.godot['animations.json'],packs.phaser['animations.json'])
 const atlas=decode(Buffer.from(packs.godot['atlas.png']))
 const clips=JSON.parse(Buffer.from(packs.godot['animations.json']).toString())
 let occurrences=0
 for(const c of clips){
   const expected=edited.clips.find(d=>d.tag===c.tag)
   assert.ok(expected)
   assert.equal(c.loop,expected.loop)
   assert.deepEqual(c.frames.map(f=>f.index),expected.order)
   for(const f of c.frames){
     assert.deepEqual(region(atlas,...f.rect),allImages[f.index])
     assert.equal(f.ms,edited.frames[f.index].duration)
     assert.equal(f.event||null,edited.frames[f.index].event||null)
     occurrences++
   }
 }
 const archive=Buffer.from((await call('project.export_file')).data,'base64')
 await writeFile(join(out,'manual-human-master.spriteforge'),archive)
 projectId=(await call('project.import_file',{data:archive.toString('base64')})).id
 const reopened=await inspect(assetId)
 assert.deepEqual(reopened.skeleton,edited.skeleton);assert.deepEqual(reopened.clips,edited.clips)
 for(let i=0;i<95;i++)assert.deepEqual(await render(assetId,i),allImages[i])
 assert.equal(sha(await readFile(sourcePath)),sha(source))
 const sheet=bitmap(32*4,32*3)
 for(let i=0;i<10;i++)blit(sheet,allImages[count+i],32*(i%4),32*Math.floor(i/4))
 await writeFile(join(out,'new-native-1x.png'),png(sheet))
 await writeFile(join(out,'new-native-4x.png'),png(resize(sheet,sheet.w*4,sheet.h*4)))
 const report={sourceId,sourceHash:sha(source),authoredDonorHash:sha(authoredArchive),assetId,priorFramesExact:85,newFrames:10,totalUniqueFrames:95,totalClips:edited.clips.length,engineOccurrences:occurrences,existingClipTags:priorClips.map(c=>c.tag),newClips,authoringTools:[...new Set(steps.map(s=>s.tool))],authoringCalls:steps.length,sourceExact:true,manualFitAdjustments:fitted.length,visual,portableReopenExact:true,engineExportsExact:true,scope:'Side-right existing editable master plus 3 new clips using the explicit pose data manually authored in the browser. No procedural generator; 12 explicitly edited target-fit pose values after inspecting edge clipping. All 10 newly authored frames remain fully within the canvas; game-world jump height remains separate. The one modified donor torso pixel was deliberately not transplanted; target art/layer style is preserved. This is a manual pose-transfer diagnostic, not all-direction/premium motion acceptance.'}
 await writeFile(join(out,'proof.json'),JSON.stringify(report,null,2)+'\n')
 console.log('PASS actual master duplicate, preserves 85 frames and 13 clips, adds 10 manually authored pose frames and 3 clips, engine exports and portable reopening exact.',assetId,occurrences)
}finally{sdk.close()}
