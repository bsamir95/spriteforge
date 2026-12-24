import assert from 'node:assert/strict'
import fs from 'node:fs'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {resolve,join,dirname} from 'node:path'
import {createHash} from 'node:crypto'
import {spawn} from 'node:child_process'
import {unzipSync} from 'fflate'
import {chromium} from 'playwright'
import {watchProofServer,cleanupSceneProof} from '../../scripts/scene-proof-cleanup.js'
const out=resolve(process.argv[2]),zip=fs.readFileSync(join(out,'phaser.zip')),files=unzipSync(zip),manifest=JSON.parse(Buffer.from(files['assets/scene.json']))
const dir=await mkdtemp(join(tmpdir(),'sf-native-carry-phaser-'))
let browser,stopServer
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const point=s=>[s.x,s.y],eventNames=s=>s.player.events.map(e=>e.event)
try{
 for(const [name,data] of Object.entries(files)){const p=join(dir,name);fs.mkdirSync(dirname(p),{recursive:true});fs.writeFileSync(p,data)}
 const server=spawn(process.execPath,['serve.mjs'],{cwd:dir,env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']})
 stopServer=watchProofServer(server)
 const url=await new Promise((res,rej)=>{const t=setTimeout(()=>rej(Error('server timeout')),10000);server.once('error',rej);server.stdout.once('data',b=>{clearTimeout(t);res(String(b).trim())})})
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox']})
 const page=await browser.newPage({viewport:{width:800,height:650},deviceScaleFactor:1}),errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
 await page.goto(url+'?proof=1')
 await page.waitForFunction(()=>window.spriteforgeProof||document.querySelector('#status')?.dataset.state==='error')
 assert.equal(await page.locator('#status').getAttribute('data-state'),'ready')
 await page.locator('canvas').focus()
 const sample=()=>page.evaluate(()=>window.spriteforgeProof.sample())
 const place=(x,y,hold=false)=>page.evaluate(([x,y,h])=>window.spriteforgeProof.place(x,y,h),[x,y,hold])
 const wait=(carry,player={},timeout=4000)=>page.waitForFunction(({carry,player})=>{
  const s=window.spriteforgeProof.sample()
  return Object.entries(carry).every(([k,v])=>s.carry[k]===v)&&Object.entries(player).every(([k,v])=>s.player[k]===v)
 },{carry,player},{timeout})
 const tap=()=>page.keyboard.press('f')
 const initial=await sample(),start=point(initial),origin=[initial.carry.x,initial.carry.y],index=manifest.player.carry.propIndex,count=initial.props.length
 assert.equal(initial.carry.state,'world');assert.equal(initial.carry.visible,true);assert.equal(initial.player.facing,'down');assert.equal(count,13)
 assert.deepEqual(origin,[start[0],start[1]+2]);assert.equal(index,12)
 // Invalid facing from exact original world object location.
 await page.keyboard.down('ArrowRight');await wait({state:'world'},{facing:'right',clip:'walk'})
 await page.keyboard.up('ArrowRight');await wait({state:'world'},{clip:'idle'})
 await place(...start);await tap();await page.waitForTimeout(150)
 let bad=await sample();assert.equal(bad.carry.state,'world');assert.equal(bad.carry.visible,true);assert.deepEqual(bad.player.events,[])
 // Front-facing but 3px away; exact world anchor remains mandatory.
 await page.keyboard.down('ArrowDown');await wait({state:'world'},{facing:'down',clip:'walk'})
 await page.keyboard.up('ArrowDown');await wait({state:'world'},{clip:'idle'})
 await place(start[0]+3,start[1]);await tap();await page.waitForTimeout(150)
 bad=await sample();assert.equal(bad.carry.state,'world');assert.deepEqual(bad.player.events,[])
 await place(...start)
 async function action(tag,phase,final){
  const before=await sample()
  await tap()
  await wait({state:phase},{clip:tag,acting:true})
  const observer=page.evaluate(async({phase,final})=>{
   const begun=performance.now(),samples=[]
   while(performance.now()-begun<5000){
    const s=window.spriteforgeProof.sample()
    if(s.carry.state===final)return {samples,final:s}
    samples.push(s)
    await new Promise(requestAnimationFrame)
   }
   return {samples,final:null}
  },{phase,final})
  // Second keydown while action-locked; keep held across completion to
  // prove the latch does not turn a single hold into pickup+putdown.
  await page.keyboard.down('f')
  await page.keyboard.down('ArrowDown')
  await page.waitForTimeout(180)
  await page.keyboard.up('ArrowDown')
  const result=await observer
  await page.waitForTimeout(100)
  await page.keyboard.up('f')
  assert.ok(result.final,'Action timeout '+tag)
  const rows=manifest.player.views.down[tag],seen=new Set()
  for(const s of result.samples){
   assert.equal(s.carry.state,phase);assert.equal(s.player.clip,tag)
   assert.ok(dist(s,before)<.01,'Actor moved during '+tag+': '+JSON.stringify(point(s)))
   const f=rows[s.player.frame];seen.add(s.player.frame)
   assert.equal(s.carry.ownership,f.ownership)
   assert.equal(s.carry.visible,f.ownership==='world')
   assert.equal(s.props.length,count)
  }
  assert.equal(seen.size,rows.length,'Actual action skipped a frame: '+tag+' '+[...seen])
  const settled=await sample()
  assert.equal(settled.carry.state,final,'Held F retriggered after action')
  assert.ok(dist(settled,before)<.01)
  return {frames:[...seen],movementLocked:true,frameOwnership:[...seen].map(i=>[i,rows[i].ownership]),before:point(before),after:point(settled)}
 }
 const pickup=await action('floor-pickup','picking','held')
 let held=await sample();assert.equal(held.carry.visible,false);assert.deepEqual(eventNames(held),['crate_grasp','crate_lifted'])
 assert.equal(held.player.clip,'carry-idle')
 for(const inputs of [['ArrowRight'],['ArrowLeft'],['ArrowUp'],['ArrowRight','ArrowDown']]){
  const before=await sample()
  for(const key of inputs)await page.keyboard.down(key)
  await page.waitForTimeout(200)
  const during=await sample()
  for(const key of inputs)await page.keyboard.up(key)
  await page.waitForTimeout(80)
  assert.ok(dist(during,before)<.01);assert.equal(during.player.facing,'down');assert.equal(during.player.clip,'carry-idle');assert.equal(during.carry.visible,false)
 }
 // Real down movement + held Shift: ensure projected carrySpeed, not Run.
 await page.keyboard.down('Shift')
 await page.keyboard.down('ArrowDown')
 await wait({state:'held'},{clip:'carry-walk'})
 const samples=await page.evaluate(async()=>{
  const started=performance.now(),samples=[]
  while(performance.now()-started<1500){const s=window.spriteforgeProof.sample();samples.push({x:s.x,y:s.y,clip:s.player.clip,frame:s.player.frame,fps:s.physicsFps,visible:s.carry.visible});await new Promise(requestAnimationFrame)}
  return samples
 })
 await page.keyboard.up('ArrowDown');await page.keyboard.up('Shift');await wait({state:'held'},{clip:'carry-idle'})
 const walkEnd=await sample(),seen=[...new Set(samples.filter(x=>x.clip==='carry-walk').map(x=>x.frame))]
 assert.equal(seen.length,8);assert.ok(samples.every(x=>!x.visible&&x.clip==='carry-walk'))
 const steps=samples.slice(1).map((s,i)=>s.y-samples[i].y).filter(x=>x>.01)
 const speed=Math.min(...steps)*walkEnd.physicsFps
 const expectedSpeed=manifest.player.carry.carrySpeed*manifest.player.walkProjectionY
 assert.ok(Math.abs(speed-expectedSpeed)<.04,{speed,expectedSpeed})
 assert.ok(walkEnd.y>held.y&&walkEnd.x===held.x)
 // QA-only injection: actor is clear, rounded crate corner hits well AABB.
 // body movement disabled for falsification, F still actual keyboard input.
 await place(126.6,225.4,true)
 await tap();await page.waitForTimeout(150)
 let invalid=await sample();assert.equal(invalid.carry.state,'held');assert.equal(invalid.carry.visible,false);assert.deepEqual(eventNames(invalid),['crate_grasp','crate_lifted'])
 await place(2,100,true);await tap();await page.waitForTimeout(150)
 invalid=await sample();assert.equal(invalid.carry.state,'held');assert.equal(invalid.carry.visible,false);assert.deepEqual(eventNames(invalid),['crate_grasp','crate_lifted'])
 await place(...point(walkEnd))
 const target=[Math.round(walkEnd.x),Math.round(walkEnd.y)+2]
 const putdown=await action('floor-putdown','putting','world')
 let dropped=await sample()
 assert.equal(dropped.carry.visible,true);assert.deepEqual([dropped.carry.x,dropped.carry.y],target);assert.notDeepEqual(target,origin)
 assert.deepEqual(eventNames(dropped),['crate_grasp','crate_lifted','crate_grounded','crate_release'])
 // Pick exact same newly placed prop, really walk into native tree collider,
 // verify held blocked motion stops playback, then release a second time.
 const again=await action('floor-pickup','picking','held')
 await page.keyboard.down('ArrowDown')
 await page.waitForFunction(()=>window.spriteforgeProof.sample().contacts.includes('prop-4'),undefined,{timeout:16000})
 await wait({state:'held'},{clip:'carry-idle'})
 const collision=await sample()
 await page.waitForTimeout(250)
 const stop=await sample();assert.ok(Math.abs(stop.y-collision.y)<.02);assert.ok(Math.abs(stop.y-224)<.1);assert.equal(stop.player.clip,'carry-idle')
 await page.keyboard.up('ArrowDown');await wait({state:'held'},{clip:'carry-idle'})
 const collisionTarget=[Math.round(stop.x),Math.round(stop.y)+2]
 const release=await action('floor-putdown','putting','world')
 dropped=await sample()
 assert.equal(dropped.carry.visible,true);assert.deepEqual([dropped.carry.x,dropped.carry.y],collisionTarget)
 assert.deepEqual(eventNames(dropped),['crate_grasp','crate_lifted','crate_grounded','crate_release','crate_grasp','crate_lifted','crate_grounded','crate_release'])
 assert.equal(dropped.props.length,count);assert.equal(dropped.carry.propIndex,index)
 for(let i=0;i<count;i++)if(i!==index)assert.deepEqual(dropped.props[i],initial.props[i])
 assert.deepEqual(errors,[])
 const proof={actualPhaser:true,actualFKeyboard:true,nativeTilemap:initial.tilemap,arcadePhysics:initial.physics,initialActor:start,initialCrate:origin,pickup,putdown,invalidFacingRejected:true,misalignedRejected:true,unsupportedHeldDirectionsRejected:true,heldFDoesNotRepeat:true,blockedDropRejected:true,outOfBoundsRejected:true,walkFrames:seen,projectedCarrySpeed:expectedSpeed,measuredSpeed:speed,walkDistance:walkEnd.y-held.y,firstDrop:target,collision:{y:stop.y,actualArrowDown:true,contacts:stop.contacts,clip:'carry-idle'},secondPickup:again,secondRelease:release,secondDrop:collisionTarget,propCount:count,otherPropsExact:true,events:dropped.player.events,zipSha256:createHash('sha256').update(zip).digest('hex'),errors}
 fs.writeFileSync(join(out,'phaser-runtime-proof.json'),JSON.stringify(proof,null,2))
 console.log('PASS actual Phaser F, all action frames, ownership, invalid inputs, speed, real collision, two round trips')
}finally{await cleanupSceneProof({browser,stopServer,work:dir}).catch(async()=>{await browser?.close();await stopServer?.();await rm(dir,{recursive:true,force:true})})}
