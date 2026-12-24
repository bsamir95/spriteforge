// Verify already-exported native actor packs. This does not re-render or author
// any asset. Actual Godot AnimatedSprite2D and browser Phaser sprites play each
// precise clip through a first finished cycle, with observed event-source indices.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync,copyFileSync,existsSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {spawn} from 'node:child_process'
import {unzipSync} from 'fflate'
const [input,outArg]=process.argv.slice(2)
assert.ok(input,'usage: node verify.mjs DIRECTORY_WITH_GODOT_AND_PHASER_ZIP [OUT]')
const dir=resolve(input),out=resolve(outArg??join(dir,'runtime')),here=fileURLToPath(new URL('.',import.meta.url))
const cwd=resolve(here,'../../..'),sha=x=>createHash('sha256').update(x).digest('hex')
mkdirSync(out,{recursive:true})
const paths=Object.fromEntries(['godot','phaser'].map(engine=>[engine,join(dir,engine+'.zip')]))
const bytes=Object.fromEntries(Object.entries(paths).map(([k,v])=>[k,readFileSync(v)]))
const [godot,phaser]=['godot','phaser'].map(k=>unzipSync(bytes[k]))
assert.deepEqual(godot['atlas.png'],phaser['atlas.png'],'Atlas differs between engine exports')
assert.deepEqual(godot['animations.json'],phaser['animations.json'],'Metadata differs between engine exports')
const clips=JSON.parse(Buffer.from(godot['animations.json'])),clipIds=new Set
assert.ok(Array.isArray(clips)&&clips.length)
if(existsSync(join(dir,'proof.json'))){
 const mergeProof=JSON.parse(readFileSync(join(dir,'proof.json')))
 if(Number.isInteger(mergeProof.exportFrames))assert.equal(clips.reduce((n,c)=>n+c.frames.length,0),mergeProof.exportFrames)
 if(Number.isInteger(mergeProof.exportClips))assert.equal(clips.length,mergeProof.exportClips)
}
for(const clip of clips){
 assert.ok(!clipIds.has(clip.name),'Duplicate clip name')
 clipIds.add(clip.name)
 assert.ok(Array.isArray(clip.frames)&&clip.frames.length)
 assert.ok(typeof clip.loop==='boolean')
 for(const frame of clip.frames){
  assert.ok(Number.isInteger(frame.index)&&frame.index>=0&&Number.isInteger(frame.ms)&&frame.ms>0)
  assert.ok(typeof frame.key==='string'&&frame.key.length&&Array.isArray(frame.rect)&&frame.rect.length===4&&frame.rect.every(Number.isInteger))
 }
}
function run(cmd,args){return new Promise((resolve,reject)=>{
 const p=spawn(cmd,args,{cwd,stdio:'inherit',env:process.env})
 p.on('error',reject);p.on('exit',(code,signal)=>code===0?resolve():reject(Error(cmd+' exit '+code+' '+signal)))
})}
await Promise.all([
 run('bash',[join(here,'run-godot.sh'),paths.godot,join(out,'godot')]),
 run(process.execPath,[join(here,'run-phaser.mjs'),paths.phaser,join(out,'phaser')]),
])
const g=JSON.parse(readFileSync(join(out,'godot/runtime-proof.json'))),p=JSON.parse(readFileSync(join(out,'phaser/phaser-runtime-proof.json')))
const frameCount=clips.reduce((n,c)=>n+c.frames.length,0)
assert.equal(g.allActualPlayback,true);assert.equal(g.timingExact,true);assert.equal(g.allAtlasVisibleRGBA,true)
assert.equal(p.fullActualPlayback,true);assert.equal(p.frameDurationExact,true);assert.equal(p.textureRectsExact,true)
for(const proof of [g,p]){
 assert.equal(proof.eventCallbacksExact,true);assert.equal(proof.sourceIndicesExact,true)
 assert.equal(proof.frameCount,frameCount);assert.equal(proof.clipCount,clips.length)
 const byName=new Map(proof.clips.map(c=>[c.clip,c]));assert.equal(byName.size,clips.length)
 for(const clip of clips){
  const row=byName.get(clip.name);assert.ok(row,'Missing actual playback '+clip.name)
  assert.equal(row.tag,clip.tag);assert.equal(row.direction,clip.direction);assert.equal(row.loop,clip.loop)
  assert.deepEqual(row.order,clip.frames.map((_,i)=>i))
  assert.deepEqual(row.observedSourceIndices,clip.frames.map(f=>f.index))
  assert.deepEqual(row.observedEvents,clip.frames.flatMap((f,i)=>f.event?[{position:i,event:f.event}]:[]))
  assert.equal(row.durationMs,clip.frames.reduce((n,f)=>n+f.ms,0))
 }
}
g.zipSha256=sha(bytes.godot)
assert.equal(p.zipSha256,sha(bytes.phaser))
writeFileSync(join(out,'runtime-proof.json'),JSON.stringify(g,null,2)+'\n')
writeFileSync(join(out,'phaser-runtime-proof.json'),JSON.stringify(p,null,2)+'\n')
const eventDir=join(out,'events');mkdirSync(eventDir,{recursive:true})
for(const row of p.eventFramebufferScreenshots)for(const key of ['native','nearest4x'])copyFileSync(join(out,'phaser/events',row[key]),join(eventDir,row[key]))
const report={eventFramebufferScreenshots:p.eventFramebufferScreenshots.map(row=>({...row,native:'events/'+row.native,nearest4x:'events/'+row.nearest4x})),clipCount:clips.length,frameCount,actualGodot:true,actualPhaser:true,engineAtlasAndMetadataExact:true,
 eventCallbacksExact:true,sourceIndicesExact:true,frameDurationsExact:true,godotZipHash:sha(bytes.godot),phaserZipHash:sha(bytes.phaser),atlasSha256:sha(godot['atlas.png']),metadataSha256:sha(godot['animations.json']),
 scopes:clips.filter(x=>['plant','harvest','fish-cast','fish-wait','fish-reel','chop'].includes(x.tag)).map(c=>({direction:c.direction,tag:c.tag,frames:c.frames.length,eventPositions:c.frames.flatMap((f,i)=>f.event?[{position:i,event:f.event}]:[])})),
 clarification:'Engine clips and event metadata observed at playback frame callbacks; game logic and independent scene interaction are not asserted.'}
writeFileSync(join(out,'summary.json'),JSON.stringify(report,null,2)+'\n');console.log('PASS',report)
