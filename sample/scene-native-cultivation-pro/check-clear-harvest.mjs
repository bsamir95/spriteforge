// Actual Chromium/Phaser native Canvas before and after crop removal, with
// keyboard-only actor approach and retreat. No world placement hook.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {resolve,join,dirname,sep} from 'node:path'
import {createHash} from 'node:crypto'
import {spawn} from 'node:child_process'
import {unzipSync} from 'fflate'
import {chromium} from 'playwright'
import {blit,decode,region,resize,png} from '../../core/raster.js'
import {watchProofServer,cleanupSceneProof} from '../../scripts/scene-proof-cleanup.js'
const out=resolve(process.argv[2]),zip=fs.readFileSync(join(out,'phaser.zip')),files=unzipSync(zip),manifest=JSON.parse(Buffer.from(files['assets/scene.json']))
assert.deepEqual(manifest.player.field.cultivation.ripeCells,[[3,4]])
const wet=decode(Buffer.from(files['assets/field-wet.png'])),crop=decode(Buffer.from(files['assets/field-crop.png'])),ripe=blit({...wet,data:Buffer.from(wet.data)},crop)
const dir=await mkdtemp(join(tmpdir(),'sf-clear-crop-'));let browser,stopServer
const sha=b=>createHash('sha256').update(b).digest('hex')
try{
 for(const [name,data]of Object.entries(files)){const p=resolve(dir,name);assert.ok(p.startsWith(dir+sep));fs.mkdirSync(dirname(p),{recursive:true});fs.writeFileSync(p,data)}
 const server=spawn(process.execPath,['serve.mjs'],{cwd:dir,env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']});stopServer=watchProofServer(server)
 const url=await new Promise((res,rej)=>{const t=setTimeout(()=>rej(Error('server timeout')),10000);server.once('error',rej);server.stdout.once('data',b=>{clearTimeout(t);res(String(b).trim())})})
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox']})
 const page=await browser.newPage({viewport:{width:800,height:650},deviceScaleFactor:1});await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
 await page.goto(url+'?proof=1');await page.waitForFunction(()=>window.spriteforgeProof)
 assert.equal(await page.locator('#status').getAttribute('data-state'),'ready');await page.locator('canvas').focus()
 const sample=()=>page.evaluate(()=>window.spriteforgeProof.sample()),initial=await sample()
 assert.deepEqual([initial.x,initial.y],[112,144]);assert.deepEqual(initial.field.cells,[{x:3,y:4,state:'ripe'}])
 const walk=async(key,fn,arg)=>{await page.keyboard.down(key);await page.waitForFunction(fn,arg,{timeout:10000});await page.keyboard.up(key);await page.waitForFunction(()=>window.spriteforgeProof.sample().player.clip==='idle')}
 const clear=async(name,im,state)=>{
  const r=await page.evaluate(()=>({s:window.spriteforgeProof.sample(),b:document.querySelector('canvas').toDataURL('image/png').split(',')[1]}))
  assert.ok(r.s.x<79);assert.deepEqual(r.s.field.cells,[{x:3,y:4,state}])
  const raw=Buffer.from(r.b,'base64'),native=decode(raw),tile=region(native,96,128,32,32)
  assert.deepEqual(tile,im,'Actual unobstructed field tile differs')
  const enlarged=png(resize(region(native,80,112,64,64),256,256))
  fs.writeFileSync(join(out,name+'-native.png'),raw);fs.writeFileSync(join(out,name+'-4x.png'),enlarged)
  return {state,actor:[r.s.x,r.s.y],actualCanvasSha:sha(raw),cropSha:sha(enlarged),tileRGBAsha:sha(tile.data),exactVisiblePixels:1024}
 }
 await walk('ArrowLeft',()=>window.spriteforgeProof.sample().x<78)
 const before=await clear('crop-clear-before',ripe,'ripe')
 await walk('ArrowRight',()=>Math.round(window.spriteforgeProof.sample().x)>=104)
 // Correct native root via actual small directional movement only. X/Y
 // are continuous world positions, but the action contract uses rounded root.
 for(let i=0;i<8;i++){
  const s=await sample(),x=Math.round(s.x),y=Math.round(s.y)
  if(x===104)break
  await walk(x>104?'ArrowLeft':'ArrowRight',goal=>Math.round(window.spriteforgeProof.sample().x)===goal,104)
 }
 let r=await sample();assert.equal(Math.round(r.x),104)
 // Face down without losing exact rounded y; compensate via up then down.
 for(let i=0;i<8;i++){
  r=await sample();if(r.player.facing==='down'&&Math.round(r.y)===144)break
  await page.keyboard.down('ArrowUp');await page.waitForFunction(()=>window.spriteforgeProof.sample().y<143.5);await page.keyboard.up('ArrowUp')
  await page.keyboard.down('ArrowDown');await page.waitForFunction(()=>{const s=window.spriteforgeProof.sample();return s.y>=143.5&&s.player.facing==='down'});await page.keyboard.up('ArrowDown');await page.waitForFunction(()=>window.spriteforgeProof.sample().player.clip==='idle')
 }
 r=await sample();assert.deepEqual([Math.round(r.x),Math.round(r.y)],[104,144]);assert.equal(r.player.facing,'down')
 await page.keyboard.press('h');await page.waitForFunction(()=>window.spriteforgeProof.sample().player.clip==='field-harvest');await page.waitForFunction(()=>!window.spriteforgeProof.sample().player.acting)
 const harvested=await sample();assert.deepEqual(harvested.field.cells,[{x:3,y:4,state:'harvested'}]);assert.deepEqual(harvested.player.events.map(e=>[e.event,e.frame]),[['harvest_grasp',3]])
 await walk('ArrowLeft',()=>window.spriteforgeProof.sample().x<78)
 const after=await clear('crop-clear-after',wet,'harvested')
 fs.writeFileSync(join(out,'clear-harvest-proof.json'),JSON.stringify({zipSha256:sha(zip),actualKeyboard:true,noPlacementHook:true,root:[r.x,r.y],before,after,event:harvested.player.events[0]},null,2)+'\n')
 console.log('PASS actual clear crop before/after, keyboard-only H')
}finally{await cleanupSceneProof({browser,stopServer,work:dir}).catch(async()=>{await browser?.close();await stopServer?.();await rm(dir,{recursive:true,force:true})})}
