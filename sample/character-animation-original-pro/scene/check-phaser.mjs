import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {resolve,join,dirname} from 'node:path'
import {createRequire} from 'node:module'
import {spawn} from 'node:child_process'
import {pathToFileURL} from 'node:url'
const [repo,out]=process.argv.slice(2).map(v=>resolve(v))
const req=createRequire(join(repo,'package.json'))
const {unzipSync}=req('fflate'),{PNG}=req('pngjs'),{chromium}=req('playwright')
const {watchProofServer,cleanupSceneProof}=await import(pathToFileURL(join(repo,'scripts/scene-proof-cleanup.js')))
const dir=await mkdtemp(join(tmpdir(),'sf-custom-character-'))
let browser,stopServer
try{
 const files=unzipSync(readFileSync(join(out,'phaser.zip')))
 const {scenePhaserProjectFiles}=await import(pathToFileURL(join(repo,'core/scene-phaser-project.js')))
 const rasters=Object.fromEntries(Object.entries(files).filter(([n])=>n.startsWith('assets/')).map(([n,b])=>[n.slice(7),b]))
 const manifest=JSON.parse(Buffer.from(rasters['scene.json'])),map=JSON.parse(Buffer.from(rasters['map.json'])),tileset=JSON.parse(Buffer.from(rasters['tileset.json']))
 assert.ok(!Object.keys(files).some(n=>n.endsWith('.wav')))
 const trusted=scenePhaserProjectFiles({manifest,map,tileset,atlas:rasters['atlas.png'],props:rasters,playerFrames:rasters})
 assert.deepEqual(Object.keys(files).sort(),Object.keys(trusted).sort())
 for(const [name,data] of Object.entries(trusted)){assert.deepEqual(Buffer.from(files[name]),Buffer.from(data));const p=join(dir,name);mkdirSync(dirname(p),{recursive:true});writeFileSync(p,data)}
 const server=spawn(process.execPath,['serve.mjs'],{cwd:dir,env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']})
 stopServer=watchProofServer(server)
 const url=await new Promise((resolve,reject)=>{const t=setTimeout(()=>reject(Error('server timeout')),10000);server.once('error',reject);server.stdout.once('data',b=>{clearTimeout(t);resolve(String(b).trim())})})
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox']})
 const page=await browser.newPage({viewport:{width:800,height:650},deviceScaleFactor:1}),errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
 await page.goto(url+'?proof=1');await page.waitForFunction(()=>window.spriteforgeProof)
 assert.equal(await page.locator('#status').getAttribute('data-state'),'ready')
 const state=()=>page.evaluate(()=>window.spriteforgeProof.sample())
 const place=(x,y,hold=false)=>page.evaluate(([x,y,h])=>window.spriteforgeProof.place(x,y,h),[x,y,hold])
 const waitPlayer=(p)=>page.waitForFunction(p=>Object.entries(p).every(([k,v])=>window.spriteforgeProof.sample().player[k]===v),p)
 const capture=()=>page.evaluate(()=>({s:window.spriteforgeProof.sample(),png:document.querySelector('canvas').toDataURL('image/png').split(',')[1]}))
 const checkRun=process.env.SF_CHECK_RUN==='1',motionClip=checkRun?'run':'walk'
 const expectedSpeed=checkRun?manifest.player.runSpeed:(manifest.player.walkSpeed??110),projectionY=manifest.player.walkProjectionY??1
 if(checkRun)assert.ok(Number.isFinite(expectedSpeed)&&expectedSpeed>manifest.player.walkSpeed)
 const measurements=[]
 async function visual(facing,clip,filename){
  for(let trial=0;trial<40;trial++){
   const {s,png}=await capture(),f=PNG.sync.read(Buffer.from(png,'base64')),art=PNG.sync.read(Buffer.from(rasters[s.player.image]))
   if(s.player.facing!==facing||s.player.clip!==clip){await page.waitForTimeout(12);continue}
   const x=Math.round(s.x)-s.player.anchor[0],y=Math.round(s.y)-s.player.anchor[1];let n=0,wrong=0
   for(let j=0;j<art.height;j++)for(let i=0;i<art.width;i++){
    const a=(j*art.width+i)*4,b=((j+y)*f.width+i+x)*4
    if(art.data[a+3]!==255)continue;n++
    if(!art.data.subarray(a,a+4).equals(f.data.subarray(b,b+4)))wrong++
   }
   if(!wrong&&n){writeFileSync(join(out,filename),Buffer.from(png,'base64'));return {frame:s.player.frame,image:s.player.image,opaquePixelsVerified:n}}
   await page.waitForTimeout(12)
  }
  throw Error('Could not verify native player framebuffer '+facing+' '+clip)
 }
 await page.locator('canvas').focus()
 // Ample unobstructed central paths; each facing starts separately so no
 // unintended collision masks player walk animation.
 const probes=[['ArrowRight','right',[175,164],'x',1],['ArrowLeft','left',[320,164],'x',-1],['ArrowDown','down',[244,137],'y',1],['ArrowUp','up',[244,286],'y',-1]]
 if(manifest.player.directionMode==='eight')probes.push([['ArrowRight','ArrowDown'],'down-right',[244,145],'x',1],[['ArrowLeft','ArrowDown'],'down-left',[244,145],'x',-1],[['ArrowRight','ArrowUp'],'up-right',[244,183],'x',1],[['ArrowLeft','ArrowUp'],'up-left',[244,183],'x',-1])
 for(const [key,facing,start,axis,sign] of probes){
  const motionKeys=Array.isArray(key)?key:[key]
  await place(...start);if(checkRun){await page.keyboard.down('Shift');await waitPlayer({clip:'idle'})}for(const input of motionKeys)await page.keyboard.down(input)
  await waitPlayer({facing,clip:motionClip})
  const before=await state()
  const timeout=Math.min(7000, Math.max(550, 2*manifest.player.views[facing][motionClip].reduce((n,f)=>n+f.duration,0)+150))
  const samples=await page.evaluate(async({axis,timeout})=>{
   const begin=performance.now(),all=[]
   while(performance.now()-begin<timeout){await new Promise(requestAnimationFrame);const s=window.spriteforgeProof.sample();all.push({t:performance.now()-begin,pos:s[axis],x:s.x,y:s.y,frame:s.player.frame,image:s.player.image,clip:s.player.clip})}
   return all
  },{axis,timeout})
  const walking=samples.filter(s=>s.clip===motionClip),seen=[...new Set(walking.map(s=>s.frame))]
  assert.equal(seen.length,manifest.player.views[facing][motionClip].length,'All authored playback positions must be observed '+facing)
  const last=await state();assert.ok(sign*(last[axis]-before[axis])>2,JSON.stringify(last))
  const pixel=await visual(facing,motionClip,facing+'-'+motionClip+'-native.png')
  if(checkRun){await page.keyboard.up('Shift');await waitPlayer({facing,clip:'walk'})}
  await Promise.all(motionKeys.map(input=>page.keyboard.up(input)));await waitPlayer({facing,clip:'idle'})
  const idle=await visual(facing,'idle',facing+'-idle-native.png')
  const axisSpeed=expectedSpeed*(axis==='y'?projectionY:1)/(motionKeys.length===2?Math.SQRT2:1),step=axisSpeed/last.physicsFps,changes=[]
  for(let i=1;i<walking.length;i++){const delta=sign*(walking[i].pos-walking[i-1].pos);if(delta>0.01)changes.push(delta)}
  const minStep=Math.min(...changes)
  // Each successful fixed-step interval should be an integer multiple; the
  // minimum single-step displacement must agree with the manifest speed.
  assert.ok(changes.length>=3&&Math.abs(minStep-step)<.025,{minStep,step})
  for(const d of changes)assert.ok(Math.abs(d/step-Math.round(d/step))<.025, 'Physics step mismatch')
  let diagonalYSpeed=null
  if(motionKeys.length===2){const dy=[];for(let i=1;i<walking.length;i++){const diff=Math.abs(walking[i].y-walking[i-1].y);if(diff>0.01)dy.push(diff)};diagonalYSpeed=Math.min(...dy)*last.physicsFps;assert.ok(Math.abs(diagonalYSpeed-expectedSpeed*projectionY/Math.SQRT2)<.03)}
  measurements.push({facing,diagonalYSpeed,seen,expectedFrames:manifest.player.views[facing][motionClip].length,expectedSpeed:axisSpeed,physicsFps:last.physicsFps,minimumMeasuredStep:minStep,measuredSpeed:minStep*last.physicsFps,walkPixels:pixel,idlePixels:idle,walkDistance:sign*(last[axis]-before[axis]),samples:walking})
 }
 const action=Object.entries(manifest.player.views).find(([d,v])=>v.dig?.length)
 let actionProof=null
 if(action){
  const [facing,view]=action,probe=probes.find(x=>x[1]===facing)
  await place(...probe[2]);await page.keyboard.down(probe[0]);await waitPlayer({facing,clip:'walk'});await page.keyboard.up(probe[0]);await waitPlayer({facing,clip:'idle'})
  await page.keyboard.down('e');await waitPlayer({facing,clip:'dig',acting:true});const before=await state()
  await page.keyboard.down(probe[0]);await page.waitForTimeout(Math.min(80,view.dig[0].duration/2));const during=await state();assert.deepEqual([during.x,during.y],[before.x,before.y]);await page.keyboard.up(probe[0])
  await waitPlayer({facing,clip:'idle',acting:false});const after=await state(),expected=view.dig.flatMap(f=>f.event?[f.event]:[])
  assert.deepEqual(after.player.events.map(e=>e.event),expected);await page.keyboard.up('e')
  actionProof={facing,movementLocked:true,events:expected}
 }
 await place(146,171);if(checkRun)await page.keyboard.down('Shift');await page.keyboard.down('ArrowDown')
 await page.waitForFunction(()=>window.spriteforgeProof.sample().contacts.includes('prop-3'),null,{timeout:Math.max(5000,Math.ceil(23000/(expectedSpeed*projectionY))+1500)})
 if(checkRun){await waitPlayer({clip:'idle'});await page.keyboard.up('Shift')}await page.keyboard.up('ArrowDown');await waitPlayer({clip:'idle'})
 const collision=await state();assert.ok(Math.abs(collision.y-193)<.5,JSON.stringify(collision))
 const collisionProof={prop:3,stopY:collision.y,expectedY:193,actualKeyboard:true}
 await place(240,170,true);await waitPlayer({clip:'idle'})
 await page.screenshot({path:join(out,'phaser-viewport.png')})
 assert.deepEqual(errors,[])
 writeFileSync(join(out,'phaser-proof.json'),JSON.stringify({actualPhaser:true,silent:true,...(checkRun?{runShift:true}:{}),expectedSpeed,projectionY,measurements,actionProof,collisionProof},null,2))
 console.log('PASS actual native',measurements.map(({samples,...m})=>m))
}finally{await cleanupSceneProof({browser,stopServer,work:dir}).catch(async()=>{await browser?.close();await stopServer?.();await rm(dir,{recursive:true,force:true})})}
