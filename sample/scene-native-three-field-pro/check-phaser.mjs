import assert from 'node:assert/strict'
import fs from 'node:fs'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {resolve,join,dirname,sep} from 'node:path'
import {createHash} from 'node:crypto'
import {spawn} from 'node:child_process'
import {unzipSync} from 'fflate'
import {chromium} from 'playwright'
import {decode,region,resize,png} from '../../core/raster.js'
import {watchProofServer,cleanupSceneProof} from '../../scripts/scene-proof-cleanup.js'
const out=resolve(process.argv[2]),zip=fs.readFileSync(join(out,'phaser.zip')),files=unzipSync(zip),manifest=JSON.parse(Buffer.from(files['assets/scene.json']))
assert.equal(manifest.player.field.mode,'down-left-right');assert.deepEqual(manifest.spawn,[3,4]);assert.deepEqual(manifest.player.field.cells,[[3,4]])
const dir=await mkdtemp(join(tmpdir(),'sf-native-three-field-phaser-'))
let browser,stopServer
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y),xy=s=>[s.x,s.y],events=s=>s.player.events.map(e=>e.event)
const state=s=>s.field.cells[0].state
const field=manifest.player.field,cell=field.cells[0],origin=cell.map(v=>v*32)
const patches={bare:decode(fs.readFileSync(join(out,'field-bare.png'))),dug:decode(Buffer.from(files['assets/'+field.dugImage])),wet:decode(Buffer.from(files['assets/'+field.wetImage]))}
try{
 for(const [name,data] of Object.entries(files)){const p=resolve(dir,name);assert.ok(p.startsWith(dir+sep));fs.mkdirSync(dirname(p),{recursive:true});fs.writeFileSync(p,data)}
 const server=spawn(process.execPath,['serve.mjs'],{cwd:dir,env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']})
 stopServer=watchProofServer(server)
 const url=await new Promise((res,rej)=>{const t=setTimeout(()=>rej(Error('server timeout')),10000);server.once('error',rej);server.stdout.once('data',b=>{clearTimeout(t);res(String(b).trim())})})
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox']})
 const page=await browser.newPage({viewport:{width:800,height:650},deviceScaleFactor:1}),errors=[]
 page.on('pageerror',e=>errors.push(String(e)));await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
 const load=async()=>{
  await page.goto(url+'?proof=1')
  await page.waitForFunction(()=>window.spriteforgeProof||document.querySelector('#status')?.dataset.state==='error')
  assert.equal(await page.locator('#status').getAttribute('data-state'),'ready')
  await page.locator('canvas').focus()
 }
 const sample=()=>page.evaluate(()=>window.spriteforgeProof.sample())
 const place=(x,y,hold=false)=>page.evaluate(([x,y,h])=>window.spriteforgeProof.place(x,y,h),[x,y,hold])
 const wait=(facings,clip,active=false,timeout=4000)=>page.waitForFunction(({facing,clip,active})=>{
  const s=window.spriteforgeProof.sample()
  return s.player.facing===facing&&s.player.clip===clip&&s.player.acting===active
 },{facing:facings,clip,active},{timeout})
 const tap=key=>page.keyboard.press(key)
 const visual=[]
 function recordCapture(name,s,bytes,face,expectedState,clip=null,frame=null){
  if(s.player.facing!==face||state(s)!==expectedState||(clip&&s.player.clip!==clip)||(frame!==null&&s.player.frame!==frame))return false
   const raw=Buffer.from(bytes,'base64'),screen=decode(raw),expected=new Map(),fieldPixels=new Set()
   // This map is a verification oracle only. Delivered PNGs are actual
   // Canvas readback and nearest-neighbor crop, not composited art.
   function draw(im,ox,oy,fieldLayer=false){
    for(let y=0;y<im.h;y++)for(let x=0;x<im.w;x++){
     const i=(y*im.w+x)*4;if(im.data[i+3]!==255)continue
     const u=x+ox,v=y+oy;assert.ok(u>=0&&u<screen.w&&v>=0&&v<screen.h)
     const k=(v*screen.w+u)*4
     expected.set(k,im.data.subarray(i,i+4))
     if(fieldLayer)fieldPixels.add(k);else fieldPixels.delete(k)
    }
   }
   draw(patches[expectedState],origin[0],origin[1],true)
   const actor=decode(Buffer.from(files['assets/'+s.player.image]))
   draw(actor,Math.round(s.x)-s.player.anchor[0],Math.round(s.y)-s.player.anchor[1])
   const mismatch=[...expected].filter(([i,b])=>!screen.data.subarray(i,i+4).equals(b))
   if(mismatch.length)return false
   const x=Math.max(0,origin[0]-14),y=Math.max(0,origin[1]-20),w=Math.min(60,screen.w-x),h=Math.min(60,screen.h-y),crop=region(screen,x,y,w,h)
   fs.writeFileSync(join(out,name+'-native.png'),raw);fs.writeFileSync(join(out,name+'-crop4x.png'),png(resize(crop,w*4,h*4)))
   visual.push({name,facing:face,state:expectedState,clip:s.player.clip,frame:s.player.frame,actor:xy(s),fieldVisiblePixels:fieldPixels.size,opaqueCompared:expected.size,exact:true,nativeCanvas:[screen.w,screen.h],crop:[x,y,w,h],cropScale:4})
   return true
 }
 async function capture(name,face,expectedState,clip=null,frame=null){
  for(let attempt=0;attempt<45;attempt++){
   const {s,bytes}=await page.evaluate(()=>({s:window.spriteforgeProof.sample(),bytes:document.querySelector('canvas').toDataURL('image/png').split(',')[1]}))
   if(recordCapture(name,s,bytes,face,expectedState,clip,frame))return true
   await page.waitForTimeout(12)
  }
  throw Error('No exact actual field framebuffer '+name)
 }
 async function steer(key,face){
  await page.keyboard.down(key);await wait(face,'walk')
  await page.keyboard.up(key);await wait(face,'idle')
 }
 function targetCells(s,face,action){return [...new Set(field.views[face][action].map(([dx,dy])=>Math.floor((Math.round(s.x)+dx)/32)+','+Math.floor((Math.round(s.y)+dy)/32)))]}
 async function reject(input,expectedState){
  const before=await sample();await tap(input);await page.waitForTimeout(140)
  const after=await sample()
  assert.equal(after.player.acting,false,'Invalid action accepted '+input)
  assert.equal(state(after),expectedState);assert.deepEqual(events(after),events(before));assert.ok(dist(before,after)<.02)
  assert.deepEqual(after.field.cells,[{x:3,y:4,state:expectedState}])
  assert.equal(after.field.target,null);assert.equal(after.field.action,null)
 }
 async function action(face,action,beforeState,afterState){
  const before=await sample(),oldEvents=events(before),tag='field-'+action,input=action==='dig'?'e':'r',opposite=action==='dig'?'r':'e'
  assert.deepEqual(targetCells(before,face,action),['3,4'])
  await tap(input);await wait(face,tag,true)
  const observer=page.evaluate(async({tag})=>{
   const begun=performance.now(),rows=[],contactShots=[]
   while(performance.now()-begun<5000){
    const s=window.spriteforgeProof.sample()
    if(!s.player.acting)return{rows,contactShots,final:s}
    // Save actual observed event frame readbacks in the browser itself,
    // avoiding a delayed screenshot command after the action has ended.
    if(s.player.clip===tag&&s.player.frame===3&&contactShots.length<4)contactShots.push({s,bytes:document.querySelector('canvas').toDataURL('image/png').split(',')[1]})
    rows.push({time:performance.now(),x:s.x,y:s.y,field:s.field,player:{facing:s.player.facing,clip:s.player.clip,frame:s.player.frame}})
    await new Promise(requestAnimationFrame)
   }
   return{rows,contactShots,final:null}
  },{tag})
  // Duplicate keydown and opposing action during lock, plus held movement
  // finally released before completion (after completion movement is valid).
  await page.keyboard.down(input);await tap(opposite)
  const movement=face==='left'?'ArrowRight':'ArrowLeft'
  await page.keyboard.down(movement);await page.waitForTimeout(140);await page.keyboard.up(movement)
  const result=await observer;await page.waitForTimeout(100);await page.keyboard.up(input)
  assert.ok(result.final,'Field action timeout '+tag)
  const seen=new Set(),frames=manifest.player.views[face][tag]
  for(const s of result.rows){
   assert.equal(s.player.clip,tag);assert.equal(s.player.facing,face);assert.equal(s.field.facing,face);assert.equal(s.field.action,action);assert.deepEqual(s.field.target,cell)
   assert.ok(dist(s,before)<.01,'Player moved while field contact locked')
   const expected=s.player.frame<3?beforeState:afterState;seen.add(s.player.frame);assert.deepEqual(s.field.cells,[{x:3,y:4,state:expected}])
  }
  const maxGap=Math.max(0,...result.rows.slice(1).map((s,i)=>s.time-result.rows[i].time))
  assert.equal(seen.size,frames.length,'Skipped actual '+face+' '+tag+' seen '+[...seen]+' max gap '+maxGap)
  assert.ok(result.contactShots.some(({s,bytes})=>recordCapture(face+'-contact-'+action,s,bytes,face,afterState,tag,3)),'No exact actual event-frame screenshot '+face+' '+tag)
  const after=await sample(),actual=after.player.events.slice(oldEvents.length),expectedEvent=action==='dig'?'dig_ground':'pour'
  assert.equal(state(after),afterState);assert.equal(after.field.target,null);assert.equal(after.field.action,null);assert.equal(after.player.clip,'idle');assert.equal(after.player.acting,false)
  assert.deepEqual(actual.map(e=>[e.event,e.clip,e.facing,e.frame]),[[expectedEvent,tag,face,3]])
  assert.ok(dist(after,before)<.01);assert.deepEqual(after.field.cells,[{x:3,y:4,state:afterState}])
  return{face,tag,frames:[...seen],stateByFrame:[...seen].map(i=>[i,i<3?beforeState:afterState]),target:cell,actor:xy(before),movementLocked:true,actualEvent:actual[0],maxSampleGapMs:maxGap}
 }
 const replays=[]
 // Derive candidate positions from actual native contact points, independently
 // of runtime code. Prefer all actual contacts inside the authored inner patch.
 function validRoot(face){
  const candidates=[]
  for(let y=136;y<=148;y++)for(let x=100;x<=132;x++){
   const points=['dig','water'].flatMap(tag=>field.views[face][tag].map(([dx,dy])=>[x+dx,y+dy]))
   if(points.every(([u,v])=>u>=100&&u<124&&v>=132&&v<156)){
    const d=points.reduce((n,[u,v])=>n+Math.hypot(u-112,v-144),0)
    candidates.push({x,y,d})
   }
  }
  candidates.sort((a,b)=>a.d-b.d)
  assert.ok(candidates.length,'No native contacts inside field art '+face)
  return [candidates[0].x,candidates[0].y]
 }
 function mixedRoot(face,tag){
  for(let x=90;x<140;x++){
   const s={x,y:144},cells=targetCells(s,face,tag)
   if(cells.length===2&&cells.includes('3,4'))return [x,144]
  }
  throw Error('No split-cell contact '+face+' '+tag)
 }
 for(const face of ['down','left','right']){
  await load()
  const initial=await sample();assert.deepEqual(xy(initial),[112,144]);assert.deepEqual(initial.field.cells,[{x:3,y:4,state:'bare'}]);assert.deepEqual(initial.player.events,[])
  // Unsupported up direction is reached with real ArrowUp; the test
  // fixture placement hook only restores the chosen root, never facing/state.
  await steer('ArrowUp','up');await place(...xy(initial));await reject('e','bare');await reject('r','bare')
  const motion={down:'ArrowDown',left:'ArrowLeft',right:'ArrowRight'}[face]
  await steer(motion,face)
  const valid=validRoot(face);await place(...valid)
  // Simultaneous conflicting E/R must reach the same browser update. The
  // deterministic adversarial same-tick pair is DOM keyboard event
  // injection; all successful and ordinary invalid inputs use Playwright.
  await page.evaluate(()=>{
   for(const [type,key,code,keyCode] of [['keydown','e','KeyE',69],['keydown','r','KeyR',82],['keyup','e','KeyE',69],['keyup','r','KeyR',82]])
    window.dispatchEvent(new KeyboardEvent(type,{key,code,keyCode,which:keyCode,bubbles:true,cancelable:true}))
  })
  await page.waitForTimeout(130)
  assert.equal((await sample()).player.acting,false);assert.equal(state(await sample()),'bare');assert.deepEqual(events(await sample()),[])
  const beforeMove=await sample()
  await page.keyboard.down(motion);await wait(face,'walk');await tap('e');await page.waitForTimeout(50)
  await page.keyboard.up(motion);await wait(face,'idle')
  const moved=await sample();assert.ok(dist(moved,beforeMove)>.01)
  assert.equal(moved.player.acting,false);assert.equal(state(moved),'bare');assert.deepEqual(events(moved),[])
  await place(...valid)
  await capture(face+'-01-bare',face,'bare')
  await reject('r','bare')
  await place(64,valid[1]);assert.notDeepEqual(targetCells(await sample(),face,'dig'),['3,4']);await reject('e','bare')
  await place(...mixedRoot(face,'dig'));assert.equal(targetCells(await sample(),face,'dig').length,2);await reject('e','bare')
  await place(...valid)
  const dig=await action(face,'dig','bare','dug');await capture(face+'-02-dug',face,'dug')
  await reject('e','dug')
  await place(...mixedRoot(face,'water'));assert.equal(targetCells(await sample(),face,'water').length,2);await reject('r','dug')
  await place(...valid)
  const water=await action(face,'water','dug','wet');await capture(face+'-03-wet',face,'wet')
  await reject('r','wet');await reject('e','wet')
  const last=await sample();assert.deepEqual(events(last),['dig_ground','pour']);assert.deepEqual(last.field.cells,[{x:3,y:4,state:'wet'}])
  assert.deepEqual(last.props,initial.props);assert.deepEqual(last.cells,initial.cells)
  // Move away with real input; capture exposed persistent wet soil while
  // player is outside the cell. No state overlay compositing/replacement.
  await page.keyboard.down('ArrowLeft')
  await page.waitForFunction(()=>window.spriteforgeProof.sample().x<=83,undefined,{timeout:4500})
  await page.keyboard.up('ArrowLeft');await wait('left','idle')
  const away=await sample();assert.equal(state(away),'wet');assert.deepEqual(events(away),events(last));assert.ok(away.x<84)
  await capture(face+'-04-wet-clear','left','wet')
  replays.push({face,dig,water,final:last.field.cells,events:last.player.events,wrongTargetRejected:true,mixedCellDigWaterRejected:true,unsupportedFacingRejected:true,wrongStateAndRepeatRejected:true,propsAndTerrainUnchanged:true,wetStillVisibleAfterWalkingAway:true,simultaneousERInjectedSameTickRejected:true,movingERRejected:true})
 }
 await page.screenshot({path:join(out,'field-wide-page.png'),scale:'css'})
 assert.deepEqual(errors,[])
 fs.writeFileSync(join(out,'phaser-runtime-proof.json'),JSON.stringify({actualPhaser:true,actualERKeyboard:true,nativeTilemap:true,freshSceneReplayPerFacing:true,cell,replays,actualActionFrames:replays.reduce((n,r)=>n+r.dig.frames.length+r.water.frames.length,0),eventCount:replays.reduce((n,r)=>n+r.events.length,0),visual,zipSha256:createHash('sha256').update(zip).digest('hex'),errors,scope:'Single-cell runtime state; restart resets bare; actual native Canvas screenshots with opaque field/actor pixel oracle.'},null,2))
 console.log('PASS actual Phaser field E/R down/left/right, 45 frames, exact event state, invalid targets, 18 native framebuffer crops including six exact contact frames')
}finally{await cleanupSceneProof({browser,stopServer,work:dir}).catch(async()=>{await browser?.close();await stopServer?.();await rm(dir,{recursive:true,force:true})})}
