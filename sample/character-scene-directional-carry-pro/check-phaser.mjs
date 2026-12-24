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
assert.equal(manifest.player.carry.mode,'three');assert.deepEqual(manifest.spawn,[3,5])
const dir=await mkdtemp(join(tmpdir(),'sf-directional-carry-phaser-'))
let browser,stopServer
const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
const xy=s=>[s.x,s.y],object=s=>[s.carry.x,s.carry.y],events=s=>s.player.events.map(e=>e.event)
const profiles=manifest.player.carry.variants,index=manifest.player.carry.propIndex
const target=(s,d)=>[Math.round(s.x)+profiles[d].floorOffset[0],Math.round(s.y)+profiles[d].floorOffset[1]]
const approach=(s,d)=>object(s).map((v,i)=>v-profiles[d].floorOffset[i])
try{
 for(const [name,data] of Object.entries(files)){const p=resolve(dir,name);assert.ok(p.startsWith(dir+sep));fs.mkdirSync(dirname(p),{recursive:true});fs.writeFileSync(p,data)}
 const server=spawn(process.execPath,['serve.mjs'],{cwd:dir,env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']})
 stopServer=watchProofServer(server)
 const url=await new Promise((res,rej)=>{const t=setTimeout(()=>rej(Error('server timeout')),10000);server.once('error',rej);server.stdout.once('data',b=>{clearTimeout(t);res(String(b).trim())})})
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox']})
 const page=await browser.newPage({viewport:{width:800,height:650},deviceScaleFactor:1}),errors=[]
 page.on('pageerror',e=>errors.push(String(e)));await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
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
 const initial=await sample(),count=initial.props.length,start=xy(initial),origin=object(initial)
 function worldExact(s,d){
  const p=profiles[d]
  assert.equal(s.carry.worldFacing,d)
  assert.equal(s.carry.worldImage,p.image)
  assert.deepEqual(s.carry.objectAnchor,p.objectAnchor)
  assert.deepEqual(s.carry.worldSize,[p.width,p.height])
  assert.equal(s.carry.texture,d==='down'?'prop-'+index:p.image)
  assert.equal(s.carry.propIndex,index);assert.equal(s.props.length,count)
 }
 worldExact(initial,'down');assert.equal(count,13);assert.equal(initial.carry.visible,true);assert.deepEqual(start,[112,176]);assert.deepEqual(origin,[112,178])
 const visual=[]
 async function capture(name,facings,state){
  // Actual native GPU/Canvas readback. Compare opaque actor and world-crate
  // pixels at their real drawn positions; no image composition delivered.
  // Nearest 4x is only a crop of the observed framebuffer.
  for(let attempt=0;attempt<40;attempt++){
   const {s,bytes}=await page.evaluate(()=>({s:window.spriteforgeProof.sample(),bytes:document.querySelector('canvas').toDataURL('image/png').split(',')[1]}))
   if(s.player.facing!==facings||s.carry.state!==state)continue
   const raw=Buffer.from(bytes,'base64'),screen=decode(raw),expected=new Map()
   function draw(image,ox,oy){
    for(let y=0;y<image.h;y++)for(let x=0;x<image.w;x++){
     const i=(y*image.w+x)*4;if(image.data[i+3]!==255)continue
     const u=x+ox,v=y+oy;assert.ok(u>=0&&u<screen.w&&v>=0&&v<screen.h)
     expected.set((v*screen.w+u)*4,image.data.subarray(i,i+4))
    }
   }
   const actor=decode(Buffer.from(files['assets/'+s.player.image]))
   draw(actor,Math.round(s.x)-s.player.anchor[0],Math.round(s.y)-s.player.anchor[1])
   if(s.carry.visible){
    const p=profiles[s.carry.worldFacing],crate=decode(Buffer.from(files['assets/'+p.image]))
    draw(crate,s.carry.x-p.objectAnchor[0],s.carry.y-p.objectAnchor[1])
   }
   const mismatch=[...expected].filter(([i,bytes])=>!screen.data.subarray(i,i+4).equals(bytes))
   if(mismatch.length){
    if(attempt===39){fs.writeFileSync(join(out,'debug-'+name+'.png'),raw);console.log('Mismatch',name,mismatch.length,expected.size,mismatch.slice(0,5).map(([i,b])=>({x:(i/4)%screen.w,y:Math.floor(i/4/screen.w),want:[...b],actual:[...screen.data.subarray(i,i+4)]})),s.player,s.carry)}
    await page.waitForTimeout(16);continue
   }
   const x=Math.max(0,Math.round(s.x)-30),y=Math.max(0,Math.round(s.y)-36),w=Math.min(60,screen.w-x),h=Math.min(60,screen.h-y),crop=region(screen,x,y,w,h)
   fs.writeFileSync(join(out,name+'-native.png'),raw)
   fs.writeFileSync(join(out,name+'-crop4x.png'),png(resize(crop,w*4,h*4)))
   visual.push({name,player: s.player,carry:s.carry,actor:xy(s),actualNativeCanvas:[screen.w,screen.h],verifiedOpaquePixels:expected.size,crop:[x,y,w,h],cropScale:4,framebufferExact:true})
   return
  }
  throw Error('No exact actual framebuffer for '+name)
 }
 await capture('01-world-down','down','world')
 // Compare the entire actually drawn static map with the saved native scene
 // preview outside actor+crate rectangles. This detects camera-rounding
 // changes to prop sizes or tile edges independently of actor animation.
 const initialScreen=decode(fs.readFileSync(join(out,'01-world-down-native.png')))
 const preview=decode(fs.readFileSync(join(out,'scene-native-preview.png')))
 assert.deepEqual([initialScreen.w,initialScreen.h],[preview.w,preview.h])
 let staticCompared=0,staticMismatches=0,staticMismatchExamples=[],maxRgbDelta=0,alphaMismatches=0,rgbAboveOne=0,partialAlphaEdges=0,partialAlphaByProp={}
 const staticProps=manifest.props.map(prop=>{
  const im=decode(Buffer.from(files['assets/'+prop.image]))
  return {...prop,im,left:Math.floor(prop.x-(prop.anchor?.[0]??im.w/2)),top:prop.y-(prop.anchor?.[1]??im.h)}
 })
 const actorBox={x:start[0]-manifest.player.anchor[0],y:start[1]-manifest.player.anchor[1],w:manifest.player.width,h:manifest.player.height}
 const crateBox={x:origin[0]-profiles.down.objectAnchor[0],y:origin[1]-profiles.down.objectAnchor[1],w:profiles.down.width,h:profiles.down.height}
 const inside=(x,y,b)=>x>=b.x&&x<b.x+b.w&&y>=b.y&&y<b.y+b.h
 for(let y=0;y<preview.h;y++)for(let x=0;x<preview.w;x++){
  if(inside(x,y,actorBox)||inside(x,y,crateBox))continue
  staticCompared++;const i=(y*preview.w+x)*4
  if(!initialScreen.data.subarray(i,i+4).equals(preview.data.subarray(i,i+4))){
   staticMismatches++
   const actual=initialScreen.data,source=preview.data,delta=Math.max(...[0,1,2].map(k=>Math.abs(actual[i+k]-source[i+k])))
   maxRgbDelta=Math.max(maxRgbDelta,delta);if(delta>1)rgbAboveOne++
   if(actual[i+3]!==source[i+3])alphaMismatches++
   const partial=staticProps.filter(p=>x>=p.left&&x<p.left+p.im.w&&y>=p.top&&y<p.top+p.im.h)
    .filter(p=>{const a=p.im.data[((y-p.top)*p.im.w+x-p.left)*4+3];return a>0&&a<255})
   if(partial.length)partialAlphaEdges++
   for(const p of partial)partialAlphaByProp[p.image]=(partialAlphaByProp[p.image]??0)+1
   if(staticMismatchExamples.length<12)staticMismatchExamples.push({x,y,actual:[...initialScreen.data.subarray(i,i+4)],preview:[...preview.data.subarray(i,i+4)]})
  }
 }
 assert.equal(rgbAboveOne,0,'Unexpected static RGB difference beyond blend rounding');assert.equal(alphaMismatches,0);assert.equal(partialAlphaEdges,staticMismatches,'Opaque map/prop mismatch after camera change')
 const staticVisual={comparedPixels:staticCompared,mismatches:staticMismatches,maxRgbDelta,rgbAboveOne,alphaMismatches,partialAlphaEdges,partialAlphaByProp,examples:staticMismatchExamples,scope:'Actual initial Canvas outside player and crate rectangles vs native SpriteForge preview'}
 fs.writeFileSync(join(out,'static-framebuffer-proof.json'),JSON.stringify(staticVisual,null,2))
 console.log('Native static comparison',staticCompared,staticMismatches,staticMismatchExamples.slice(0,2))

 async function steer(key,face){
  await page.keyboard.down(key);await wait({state:'world'},{facing:face,clip:'walk'})
  await page.keyboard.up(key);await wait({state:'world'},{facing:face,clip:'idle'})
 }
 async function rejectPickup(s,face,key,point){
  const before=events(s);await steer(key,face);await place(...point);await tap();await page.waitForTimeout(150)
  const bad=await sample();worldExact(bad,s.carry.worldFacing);assert.equal(bad.carry.state,'world');assert.equal(bad.carry.visible,true);assert.deepEqual(object(bad),object(s));assert.deepEqual(events(bad),before)
 }
 // Wrong facing at the EXACT hypothetical other-direction approach point.
 await rejectPickup(initial,'right','ArrowRight',approach(initial,'right'))
 await steer('ArrowDown','down');await place(start[0]+3,start[1]);await tap();await page.waitForTimeout(150)
 assert.equal((await sample()).carry.state,'world');assert.deepEqual(events(await sample()),[])
 await place(...start)
 async function action(tag,phase,final,face){
  const before=await sample(),oldWorld=before.carry.worldFacing,oldPos=object(before),dest=target(before,face),eventCount=events(before).length
  await tap();await wait({state:phase},{clip:tag,facing:face,acting:true})
  const observer=page.evaluate(async({phase,final})=>{
   const begin=performance.now(),samples=[]
   while(performance.now()-begin<5000){
    const s=window.spriteforgeProof.sample()
    if(s.carry.state===final)return {samples,final:s}
    samples.push({x:s.x,y:s.y,carry:s.carry,player:{clip:s.player.clip,frame:s.player.frame,facing:s.player.facing},props:Array(s.props.length),time:performance.now()});await new Promise(requestAnimationFrame)
   }
   return {samples,final:null}
  },{phase,final})
  // Repeated F during one-shot and held key through completion cannot
  // trigger another action. Opposite movement is blocked during lock.
  const opposing=face==='left'?'ArrowRight':'ArrowLeft'
  await page.keyboard.down('f');await page.keyboard.down(opposing)
  await page.waitForTimeout(180);await page.keyboard.up(opposing)
  const result=await observer
  await page.waitForTimeout(100);await page.keyboard.up('f')
  assert.ok(result.final,'Action timeout '+tag)
  const rows=manifest.player.views[face][tag],seen=new Set()
  for(const s of result.samples){
   assert.equal(s.carry.state,phase);assert.equal(s.player.clip,tag);assert.equal(s.player.facing,face)
   assert.ok(dist(s,before)<.01,'Actor moved during '+tag)
   const frame=rows[s.player.frame];seen.add(s.player.frame)
   assert.equal(s.carry.ownership,frame.ownership);assert.equal(s.carry.visible,frame.ownership==='world')
   const release=tag==='floor-putdown'&&frame.ownership==='world'
   worldExact(s,release?face:oldWorld);assert.deepEqual(object(s),release?dest:oldPos)
  }
  const gaps=result.samples.slice(1).map((s,i)=>s.time-result.samples[i].time)
  assert.equal(seen.size,rows.length,'Skipped actual '+face+' '+tag+'; seen='+[...seen]+'; max sample interval ms='+Math.max(0,...gaps))
  const settled=await sample();assert.equal(settled.carry.state,final);assert.ok(dist(settled,before)<.01)
  const actualEvents=settled.player.events.slice(eventCount)
  assert.deepEqual(actualEvents.map(e=>e.event),tag==='floor-pickup'?['crate_grasp','crate_lifted']:['crate_grounded','crate_release'])
  assert.ok(actualEvents.every(e=>e.facing===face))
  worldExact(settled,final==='held'?oldWorld:face);assert.equal(settled.carry.visible,final==='world')
  assert.deepEqual(object(settled),final==='held'?oldPos:dest)
  return {tag,face,frames:[...seen],movementLocked:true,worldBefore:oldWorld,worldAfter:settled.carry.worldFacing,objectBefore:oldPos,objectAfter:object(settled),events:actualEvents}
 }
 async function heldMove(face,key,axis,sign){
  const before=await sample(),oldWorld=before.carry.worldFacing
  await page.keyboard.down('Shift');await page.keyboard.down(key)
  await wait({state:'held'},{clip:'carry-walk',facing:face})
  const rows=await page.evaluate(async(duration)=>{
   const begin=performance.now(),samples=[]
   while(performance.now()-begin<duration){const s=window.spriteforgeProof.sample();samples.push({x:s.x,y:s.y,carry:s.carry,player:{clip:s.player.clip,frame:s.player.frame,facing:s.player.facing},props:Array(s.props.length)});await new Promise(requestAnimationFrame)}
   return samples
  },face==='left'?2350:1350)
  await page.keyboard.up(key);await page.keyboard.up('Shift');await wait({state:'held'},{clip:'carry-idle',facing:face})
  const last=await sample(),seen=[...new Set(rows.map(s=>s.player.frame))]
  for(const s of rows){assert.equal(s.player.clip,'carry-walk');assert.equal(s.player.facing,face);assert.equal(s.carry.visible,false);worldExact(s,oldWorld);assert.deepEqual(object(s),object(before))}
  assert.equal(seen.length,8)
  const steps=rows.slice(1).map((s,i)=>sign*(s[axis]-rows[i][axis])).filter(x=>x>.01),measured=Math.min(...steps)*last.physicsFps
  const expected=manifest.player.carry.carrySpeed*(axis==='y'?manifest.player.walkProjectionY:1)
  assert.ok(Math.abs(expected-measured)<.04,{face,expected,measured})
  assert.ok(sign*(last[axis]-before[axis])>3)
  return {face,frames:seen,measuredSpeed:measured,expectedSpeed:expected,start:xy(before),end:xy(last),worldUnchanged:oldWorld}
 }
 async function rejectDrop(x,y,face){
  const before=await sample()
  // QA-only position injection, actual F keyboard validates the footprint.
  await place(x,y,true);await tap();await page.waitForTimeout(160)
  const bad=await sample();assert.equal(bad.carry.state,'held');assert.equal(bad.carry.visible,false);assert.equal(bad.player.facing,face);worldExact(bad,before.carry.worldFacing);assert.deepEqual(events(bad),events(before));assert.deepEqual(object(bad),object(before))
 }
 async function collide(face,key,probe,expectedX){
  await place(...probe);await page.keyboard.down(key)
  await page.waitForFunction(()=>window.spriteforgeProof.sample().contacts.includes('prop-3'),undefined,{timeout:5000})
  await wait({state:'held'},{clip:'carry-idle',facing:face})
  const s=await sample();await page.waitForTimeout(180);const a=await sample()
  assert.ok(Math.abs(a.x-expectedX)<.2);assert.ok(dist(s,a)<.02);assert.equal(a.player.clip,'carry-idle');assert.equal(a.carry.visible,false)
  await page.keyboard.up(key)
  return {face,position:xy(a),contacts:a.contacts,blockedIdle:true}
 }
 const actions=[],walks=[],collisions=[]
 actions.push(await action('floor-pickup','picking','held','down'))
 walks.push(await heldMove('left','ArrowLeft','x',-1));await capture('02-held-left','left','held')
 // Up and simultaneous down+left are unsupported. Sample while both keys
 // are held (sequential key release may legitimately allow one left step).
 await page.keyboard.down('ArrowUp');await page.waitForTimeout(40);let before=await sample();await page.waitForTimeout(160);let after=await sample();assert.ok(dist(before,after)<.01);assert.equal(after.player.facing,'left');await page.keyboard.up('ArrowUp')
 await page.keyboard.down('ArrowLeft');await page.keyboard.down('ArrowDown');await page.waitForTimeout(40);before=await sample();await page.waitForTimeout(160);after=await sample();assert.ok(dist(before,after)<.01);assert.equal(after.player.facing,'left');await page.keyboard.up('ArrowDown');await page.keyboard.up('ArrowLeft')
 await wait({state:'held'},{clip:'carry-idle',facing:'left'});const openLeft=xy(await sample())
 await rejectDrop(170,210,'left');await rejectDrop(8,100,'left')
 collisions.push(await collide('left','ArrowLeft',[170,210],166))
 await place(...openLeft)
 actions.push(await action('floor-putdown','putting','world','left'));await capture('03-world-left','left','world')
 let dropped=await sample()
 await rejectPickup(dropped,'right','ArrowRight',approach(dropped,'right'))
 await steer('ArrowLeft','left');const leftApproach=approach(dropped,'left')
 await place(leftApproach[0]+3,leftApproach[1]);await tap();await page.waitForTimeout(160)
 assert.equal((await sample()).carry.state,'world');assert.deepEqual(events(await sample()),events(dropped))
 await place(...leftApproach)
 actions.push(await action('floor-pickup','picking','held','left'))
 walks.push(await heldMove('right','ArrowRight','x',1));await capture('04-held-right','right','held')
 const openRight=xy(await sample())
 await rejectDrop(122,210,'right');await rejectDrop(manifest.width-8,100,'right')
 collisions.push(await collide('right','ArrowRight',[122,210],126))
 await place(...openRight)
 actions.push(await action('floor-putdown','putting','world','right'));await capture('05-world-right','right','world')
 dropped=await sample()
 await rejectPickup(dropped,'left','ArrowLeft',approach(dropped,'left'))
 await steer('ArrowRight','right');await place(...approach(dropped,'right'))
 actions.push(await action('floor-pickup','picking','held','right'))
 walks.push(await heldMove('down','ArrowDown','y',1));await capture('06-held-down','down','held')
 actions.push(await action('floor-putdown','putting','world','down'));await capture('07-world-down','down','world')
 const final=await sample()
 worldExact(final,'down');assert.equal(final.carry.visible,true)
 assert.deepEqual(events(final),Array.from({length:3},()=>['crate_grasp','crate_lifted','crate_grounded','crate_release']).flat())
 for(let i=0;i<count;i++)if(i!==index)assert.deepEqual(final.props[i],initial.props[i])
 assert.deepEqual(errors,[])
 fs.writeFileSync(join(out,'phaser-runtime-proof.json'),JSON.stringify({actualPhaser:true,actualFKeyboard:true,nativeTilemap:initial.tilemap,arcadePhysics:initial.physics,initialCrate:origin,finalCrate:object(final),finalWorldFacing:'down',actions,walks,collisions,invalidOrientationRejected:true,misalignedRejected:true,unsupportedHeldUpDiagonalRejected:true,sideAabbAndBoundsRejected:true,heldFDoesNotRepeat:true,propCount:count,otherPropsExact:true,events:final.player.events,visual,staticVisual,zipSha256:createHash('sha256').update(zip).digest('hex'),errors},null,2))
 console.log('PASS actual three-direction Phaser F, all frames, side footprints, exact native framebuffer crops, three round trips')
}finally{await cleanupSceneProof({browser,stopServer,work:dir}).catch(async()=>{await browser?.close();await stopServer?.();await rm(dir,{recursive:true,force:true})})}
