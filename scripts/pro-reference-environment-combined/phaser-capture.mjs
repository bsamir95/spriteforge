import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises'
import {dirname,join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {spawn} from 'node:child_process'
import {createInterface} from 'node:readline'
import {createHash} from 'node:crypto'
import {decode} from '../../core/raster.js'
import {unzipSync} from 'fflate'
import {chromium} from 'playwright'
import {watchProofServer} from '../scene-proof-cleanup.js'
const [sourceArg,outputArg]=process.argv.slice(2)
assert.ok(sourceArg&&outputArg,'Usage: node scripts/pro-reference-environment-combined/phaser-capture.mjs <combined.spriteforge> <proof-directory>')
const src=resolve(sourceArg),out=resolve(outputArg)
const results=JSON.parse(await readFile(join(out,'godot-report.json'),'utf8'))
const original=await readFile(src)
assert.equal(createHash('sha256').update(original).digest('hex'),results.inputSha256)
const godotZip=await readFile(join(out,'godot.zip')),phaserZip=await readFile(join(out,'phaser.zip'))
assert.equal(createHash('sha256').update(godotZip).digest('hex'),results.export.godotSha256)
assert.equal(createHash('sha256').update(phaserZip).digest('hex'),results.export.phaserSha256)
const gf=unzipSync(godotZip),pf=unzipSync(phaserZip)
const m=JSON.parse(Buffer.from(gf['scene.json']));assert.deepEqual(m,JSON.parse(Buffer.from(pf['assets/scene.json'])))
const work=await mkdtemp(join(tmpdir(),'sf-combined-phaser-')),paths={phaser:join(work,'phaser')}
let stopServer,browser
const dirs=['right','down','left','up'],vecs=[[1,0],[0,1],[-1,0],[0,-1]]
try{
 for(const [name,b] of Object.entries(pf)){const path=join(paths.phaser,name);await mkdir(dirname(path),{recursive:true});await writeFile(path,b)}
 const child=spawn(process.execPath,['serve.mjs'],{cwd:paths.phaser,env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']});stopServer=watchProofServer(child)
 const url=await new Promise((done,fail)=>{const timer=setTimeout(()=>fail(Error('server startup timeout')),15000);createInterface({input:child.stdout}).on('line',line=>{if(line.startsWith('http://127.0.0.1:')){clearTimeout(timer);done(line)}});child.on('error',fail)})
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']})
 const page=await browser.newPage({viewport:{width:800,height:600},deviceScaleFactor:1})
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto(url+'?proof');await page.waitForFunction(()=>window.spriteforgeProof!==undefined)
 const waitClip=(facing,clip)=>page.waitForFunction(({facing,clip})=>{const p=window.spriteforgeProof.sample().player;return p.facing===facing&&p.clip===clip},{facing,clip})
 const keys=['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'],rows=[],grassInitial=await page.evaluate(()=>window.spriteforgeProof.sample().animations)
 const measure=()=>page.evaluate(async()=>{
  const api=window.spriteforgeProof,rows=[],seen=new Set;let previous=api.sample()
  const end=performance.now()+380
  while(performance.now()<end||rows.length<4){
   await new Promise(requestAnimationFrame);const current=api.sample(),dx=current.x-previous.x,dy=current.y-previous.y
   if(Math.hypot(dx,dy)>1e-5)rows.push([dx,dy]);seen.add(current.player.frame);previous=current
   if(rows.length>=25||performance.now()>end+1200)break
  }
  const velocity=rows.sort((a,b)=>Math.hypot(...a)-Math.hypot(...b))[0]?.map(v=>v*60)
  return {velocity,frames:[...seen],player:api.sample().player,grass:api.sample().animations}
 })
 for(const [i,key] of keys.entries()){
  await page.evaluate(()=>window.spriteforgeProof.place(208,176))
  await page.keyboard.down(key);await waitClip(dirs[i],'walk');const walk=await measure()
  await page.keyboard.down('Shift');await waitClip(dirs[i],'run');const run=await measure()
  await page.keyboard.up('Shift');await waitClip(dirs[i],'walk');await page.keyboard.up(key);await waitClip(dirs[i],'idle')
  assert.ok(walk.velocity&&run.velocity)
  for(let j=0;j<2;j++){assert.ok(Math.abs(walk.velocity[j]-20*vecs[i][j])<.07,JSON.stringify(walk));assert.ok(Math.abs(run.velocity[j]-48*vecs[i][j])<.07,JSON.stringify(run))}
  for(const [clip,r] of [['walk',walk],['run',run]]){assert.equal(r.player.image,m.player.views[dirs[i]][clip][r.player.frame].image);assert.deepEqual(r.player.anchor,[16,29])}
  rows.push({facing:dirs[i],walkVelocity:walk.velocity,runVelocity:run.velocity,walkSampleFrames:walk.frames,runSampleFrames:run.frames})
 }
 await page.evaluate(()=>window.spriteforgeProof.place(5,176))
 await page.keyboard.down('ArrowLeft');await page.keyboard.down('Shift');await page.waitForTimeout(250)
 const blocked=await page.evaluate(()=>window.spriteforgeProof.sample())
 await page.keyboard.up('ArrowLeft');await page.keyboard.up('Shift')
 assert.ok(Math.abs(blocked.x-5)<.05);assert.equal(blocked.player.clip,'idle')
 const grassAfter=await page.evaluate(()=>window.spriteforgeProof.sample().animations)
 assert.ok(grassAfter.some((a,i)=>a.image!==grassInitial[i].image))
 for(const a of grassAfter)assert.equal(a.image,m.props[a.index].animation.frames[a.frame].image)
 assert.deepEqual(errors,[])
 await page.evaluate(()=>window.spriteforgeProof.place(208,176));await page.waitForTimeout(120)
 const nativeCanvas=async(file)=>{
  const uri=await page.evaluate(()=>document.querySelector('canvas').toDataURL('image/png'))
  await writeFile(file,Buffer.from(uri.slice(uri.indexOf(',')+1),'base64'))
 }
 await nativeCanvas(join(out,'actual-native.png'))
 // Atomic sample from the actual unoccluded northwest grass texture and framebuffer.
 const candidate=m.props[10],samples={}
 for(const fr of candidate.animation.frames){
  const raster=decode(Buffer.from(gf[fr.image])),points=[]
  for(let y=0;y<raster.h;y++)for(let x=0;x<raster.w;x++){const i=(y*raster.w+x)*4;if(raster.data[i+3]===255)points.push({x,y,rgba:[...raster.data.subarray(i,i+4)]})}
  samples[fr.image]=points
 }
 const pixelProof=await page.evaluate(({samples,x,y,anchor})=>{
  const api=window.spriteforgeProof,current=api.sample().animations.find(a=>a.index===10)
  return {frame:current.frame,image:current.image,points:samples[current.image].map(p=>({...p,actual:api.pixel(x-anchor[0]+p.x,y-anchor[1]+p.y)}))}
 },{samples,x:candidate.x,y:candidate.y,anchor:candidate.anchor})
 assert.ok(pixelProof.points.length>0)
 for(const p of pixelProof.points)assert.deepEqual(p.actual,p.rgba)

 const b=decode(await readFile(join(out,'actual-native.png')));assert.deepEqual([b.w,b.h],[384,320])
 // Capture a short real, silent non-loop gameplay recording, nearest-neighbour only.
 const framesDir=join(out,'gif-frames');await mkdir(framesDir,{recursive:true});const timestamps=[]
 await page.evaluate(()=>window.spriteforgeProof.place(185,176))
 await page.keyboard.down('ArrowRight')
 for(let i=0;i<14;i++){
  if(i===6)await page.keyboard.down('Shift')
  timestamps.push(performance.now());await nativeCanvas(join(framesDir,String(i).padStart(2,'0')+'.png'))
  await page.waitForTimeout(90)
 }
 await page.keyboard.up('ArrowRight');await page.keyboard.up('Shift')
 for(let i=14;i<17;i++){timestamps.push(performance.now());await nativeCanvas(join(framesDir,String(i).padStart(2,'0')+'.png'));await page.waitForTimeout(90)}
 results.phaser={rows,blockedX:blocked.x,blockedClip:blocked.player.clip,grassChanged:grassAfter.filter((a,i)=>a.image!==grassInitial[i].image).length,nativeScreenshot:[b.w,b.h],actualCaptureFrames:17,captureIntervalsMs:timestamps.map((v,i)=>i+1<timestamps.length?Math.round(timestamps[i+1]-v):120),nativeGrassFramebufferSamples:pixelProof.points.length,fullLoopsNotClaimed:true,errors}
 await writeFile(join(out,'combined-runtime-report.json'),JSON.stringify(results,null,2)+'\n')
 console.log('Phaser actual combined PASS',rows.map(r=>({facing:r.facing,walk:r.walkSampleFrames,run:r.runSampleFrames})),results.phaser.grassChanged,'grass changes')
}finally{await browser?.close();await stopServer?.();await rm(work,{recursive:true,force:true})}
