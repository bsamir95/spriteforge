// Explicit hand-keyed front/back FK clips on the existing native herbalist.
// No generator or donor artwork: normal editable frame and skeleton tools.
import assert from 'node:assert/strict'
import {Engine} from '../../../core/index.js'
import {bitmap, blit, png, resize, region, decode} from '../../../core/raster.js'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
const sourcePath=process.argv[2]??'sample/scene-native-cultivation-pro/evidence/scene-cultivation-combined.spriteforge'
const out=process.argv[3]??'output/human-cardinal-motion-pro/front-back'
const source=readFileSync(sourcePath),sha=b=>createHash('sha256').update(b).digest('hex')
const authored=JSON.parse(readFileSync(new URL('./pose-keys.json',import.meta.url)))
const authorPhases=[
 ['a1','attack',120,'anticipate'], ['a2','attack',90,'impact'], ['a3','attack',160,'recover'],
 ['j1','jump',100,'crouch'],['j2','jump',90,'takeoff'],['j3','jump',160,'airborne'],['j4','jump',120,'land'],
 ['d1','death',120,'stagger'],['d2','death',140,'fall'],['d3','death',600,'down']
]
const clipPlan=[['attack',[0,1,1,2]],['jump',[3,4,5,5,6]],['death',[7,8,9]]]
const e=new Engine(':memory:'),call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+JSON.stringify(r.error));return r.result}
mkdirSync(out,{recursive:true})
try{
 const projectId=call('project.import_file',{data:source.toString('base64')}).id
 const api=(tool,args)=>call(tool,{projectId,...args}),get=id=>e.store.load(projectId).p.assets[id]
 const allOriginal=structuredClone(e.store.load(projectId).p.assets)
 const sheet=bitmap(32*11,32*2),proofs=[]
 for(const [row,direction,sourceId] of [[0,'down','ce1e5896-612'],[1,'up','f319cc4e-311']]){
  const dir=join(out,direction);mkdirSync(dir,{recursive:true})
  const original=structuredClone(get(sourceId)),count=original.frames.length
  const prior=original.frames.map((_,i)=>e.store.render(original,i))
  const assetId=api('asset.duplicate',{assetId:sourceId,name:'Manual actions – Native herbalist '+direction}).assetId
  const newSteps=[],batchEnds=[]
  const add=(tool,args)=>newSteps.push({tool,args:{assetId,...args}})
  for(const [i,[name,tag,duration,event]] of authorPhases.entries()){
   assert.equal(authored[direction][i][0],name)
   add('timeline.frame',{index:0,action:'duplicate'})
   add('timeline.frame',{index:1,action:'move',to:count+i})
   add('timeline.frame',{index:count+i,action:'update',tag,event,duration})
   for(const [boneId,[x,y,degrees]] of Object.entries(authored[direction][i][1]))add('skeleton.pose',{index:count+i,boneId,x,y,degrees})
   const clip=clipPlan.find(([_,indices])=>Math.max(...indices)===i)
   if(clip){const [tag,indices]=clip;add('timeline.clip',{tag,direction,loop:false,order:indices.map(i=>count+i)});batchEnds.push(newSteps.length)}
  }
  let begin=0;for(const end of batchEnds){api('workflow.batch',{steps:newSteps.slice(begin,end)});begin=end}
  const edited=structuredClone(get(assetId)),srcAfter=structuredClone(get(sourceId))
  assert.deepEqual(srcAfter,original);assert.deepEqual(edited.frames.slice(0,count),original.frames);assert.deepEqual(edited.layers,original.layers)
  assert.deepEqual(edited.skeleton,original.skeleton);assert.deepEqual(edited.anchor,original.anchor)
  assert.deepEqual(edited.clips.filter(c=>original.clips.some(o=>o.tag===c.tag)),original.clips)
  const ims=edited.frames.map((_,i)=>e.store.render(edited,i))
  for(let i=0;i<count;i++)assert.deepEqual(ims[i],prior[i])
  const newFrames=ims.slice(count),visual=[]
  blit(sheet,ims[0],0,row*32)
  for(const [i,im] of newFrames.entries()){
   const opaque=new Set(),srcPalette=new Set()
   for(let j=0;j<ims[0].data.length;j+=4)if(ims[0].data[j+3])srcPalette.add(ims[0].data.subarray(j,j+3).toString('hex'))
   let edge=0,partial=0,outsidePalette=0
   for(let j=0;j<1024;j++){
    const p=im.data[j*4+3];if(!p)continue
    opaque.add(j);if(p!==255)partial++
    if(j%32===0||j%32===31||j<32||j>=992)edge++
    if(!srcPalette.has(im.data.subarray(j*4,j*4+3).toString('hex')))outsidePalette++
   }
   const vis=opaque.size,stack=[opaque.values().next().value];opaque.delete(stack[0]);let connected=1
   while(stack.length){const k=stack.pop(),x=k%32,y=Math.floor(k/32)
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){const a=x+dx,b=y+dy,l=b*32+a;if(a>=0&&a<32&&b>=0&&b<32&&opaque.delete(l)){stack.push(l);connected++}}
   }
   assert.equal(edge,0);assert.equal(partial,0);assert.equal(connected,vis);assert.ok(vis>100)
   visual.push({frame:count+i,phase:authorPhases[i][3],sha256:sha(im.data),visible:vis,edge,partial,connectedPixels:connected,outsideNeutralVisiblePalette:outsidePalette})
   blit(sheet,im,(i+1)*32,row*32);writeFileSync(join(dir,authorPhases[i][0]+'-native.png'),png(im))
  }
  assert.equal(new Set(visual.map(v=>v.sha256)).size,10)
  const newClips=edited.clips.filter(c=>clipPlan.some(([tag])=>tag===c.tag))
  const nativeClips=clipPlan.map(([tag,indices])=>({tag,direction,loop:false,order:indices.map(i=>count+i),frames:indices.map(i=>({file:authorPhases[i][0]+'-native.png',index:count+i,duration:authorPhases[i][2],phase:authorPhases[i][3]}))}))
  writeFileSync(join(dir,'manual-clips.json'),JSON.stringify(nativeClips,null,2)+'\n')
  const packs={}
  for(const engine of ['godot','phaser']){
   const data=Buffer.from(api('export.engine',{engine,ids:[assetId]}).data,'base64')
   writeFileSync(join(dir,engine+'.zip'),data);packs[engine]=unzipSync(data)
  }
  assert.deepEqual(packs.godot['atlas.png'],packs.phaser['atlas.png']); assert.deepEqual(packs.godot['animations.json'],packs.phaser['animations.json'])
  const atlas=decode(Buffer.from(packs.godot['atlas.png']));const clips=JSON.parse(Buffer.from(packs.godot['animations.json']).toString());let occurrences=0
  for(const c of clips){
   const intended=edited.clips.find(d=>d.tag===c.tag);assert.ok(intended);assert.equal(c.loop,intended.loop);assert.equal(c.direction,direction)
   assert.deepEqual(c.frames.map(f=>f.index),intended.order)
   for(const f of c.frames){assert.deepEqual(region(atlas,...f.rect),ims[f.index]);assert.equal(f.ms,edited.frames[f.index].duration);assert.equal(f.event||null,edited.frames[f.index].event||null);occurrences++}
  }
  const pack=api('project.export_file',{assetIds:[assetId]})
  const bytes=Buffer.from(pack.data,'base64');writeFileSync(join(dir,'editable.spriteforge'),bytes)
  const reopenedId=call('project.import_file',{data:bytes.toString('base64')}).id,reopened=e.store.load(reopenedId).p.assets[assetId]
  assert.deepEqual(reopened.frames,edited.frames);assert.deepEqual(reopened.layers,edited.layers);assert.deepEqual(reopened.skeleton,edited.skeleton);assert.deepEqual(reopened.clips,edited.clips)
  for(let i=0;i<ims.length;i++)assert.deepEqual(e.store.render(reopened,i),ims[i])
  let report={sourceId,assetId,direction,sourceSha256:sha(source),archiveSha256:sha(bytes),priorFramesExact:count,newFrames:10,totalUniqueFrames:edited.frames.length,totalClips:edited.clips.length,engineOccurrences:occurrences,newClips,newClipMetadata:nativeClips,sourceExact:true,engineExportsExact:true,portableReopenExact:true,visual,authoringCalls:newSteps.length,scope:'Independently keyed front/back empty-handed attack gestures, jump/crouch/tuck/land and stylized sideways collapse. No hit gameplay/weapon, world jump-height or physical ground-contact guarantee; not premium artistic acceptance. Old clips untouched.'}
  writeFileSync(join(dir,'proof.json'),JSON.stringify(report,null,2)+'\n');proofs.push(report)
  console.log('PASS',direction,assetId,count,'prior frames exact;',edited.frames.length,edited.clips.length,occurrences,'occurrences')
 }
 for(const [id,a] of Object.entries(allOriginal))assert.deepEqual(get(id),a)
 assert.equal(sha(readFileSync(sourcePath)),sha(source))
 writeFileSync(join(out,'native-1x.png'),png(sheet));writeFileSync(join(out,'native-4x.png'),png(resize(sheet,sheet.w*4,sheet.h*4)))
 writeFileSync(join(out,'summary.json'),JSON.stringify({sourcesExact:true,proofs},null,2)+'\n')
}finally{e.store.db.close()}
