// Real browser visual QA; this does not generate artwork or composite frames.
// Prepare with: node sample/character-scene-carry-pro/prepare.mjs /tmp/scene-carry-clear --clear
// Then run: node sample/character-scene-carry-pro/clear-visual.mjs /tmp/scene-carry-clear
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve,dirname,sep} from 'node:path'
import {spawn} from 'node:child_process'
import {createHash} from 'node:crypto'
import {chromium} from 'playwright'
import {unzipSync} from 'fflate'
import {decode} from '../../core/raster.js'
const prepared=resolve(process.argv[2]??'/tmp/scene-carry-clear')
const out=resolve(process.argv[3]??'sample/character-scene-carry-pro/clear-visual')
const fixture=JSON.parse(fs.readFileSync(join(prepared,'fixture-proof.json'),'utf8'))
assert.equal(fixture.sourceUnchanged,true)
assert.equal(fixture.clearVisualVariant,true)
assert.deepEqual(fixture.spawn,[112,176])
const archive=fs.readFileSync(join(prepared,'phaser.zip'))
const files=unzipSync(archive),manifest=JSON.parse(Buffer.from(files['assets/scene.json']))
assert.deepEqual(manifest.spawn,[3,5])
assert.deepEqual([manifest.props[manifest.player.carry.propIndex].x,manifest.props[manifest.player.carry.propIndex].y],[112,178])
const extracted=fs.mkdtempSync(join(tmpdir(),'spriteforge-carry-visual-'))
let server,browser
try {
 for(const [name,contents] of Object.entries(files)) {
  const target=resolve(extracted,name)
  assert.ok(target.startsWith(extracted+sep),'Invalid local package entry')
  fs.mkdirSync(dirname(target),{recursive:true})
  fs.writeFileSync(target,contents)
 }
 fs.mkdirSync(out,{recursive:true})
 server=spawn(process.execPath,[join(extracted,'serve.mjs')],{stdio:['ignore','pipe','inherit']})
 const url=await new Promise((resolve,reject)=>{
  const timer=setTimeout(()=>reject(Error('Local Phaser server timeout')),10000)
  server.once('error',e=>{clearTimeout(timer);reject(e)})
  server.stdout.once('data',d=>{clearTimeout(timer);resolve(d.toString().trim())})
 })
 const executablePath=process.env.CHROMIUM??(fs.existsSync('/tmp/chromium')?'/tmp/chromium':undefined)
 browser=await chromium.launch({...(executablePath?{executablePath}:{}),args:['--no-sandbox']})
 const page=await browser.newPage({viewport:{width:800,height:650},deviceScaleFactor:3}),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(url+'?proof')
 await page.waitForFunction(()=>document.querySelector('#status').dataset.state==='ready')
 assert.match(await page.locator('.strip').innerText(),/F pick up \/ put down crate · while holding: ↓ or S only/)
 const canvas=page.locator('canvas'),box=await canvas.boundingBox()
 await canvas.click({position:{x:10,y:10}})
 const sample=()=>page.evaluate(()=>window.spriteforgeProof.sample())
 const wait=condition=>page.waitForFunction(condition,{},{timeout:8000})
 const summary=s=>({x:s.x,y:s.y,player:s.player,carry:s.carry})
 const captures=[]
 const capture=async(name,{oneShot=false}={})=>{
  // Crop the browser capture directly at 3× physical device pixels;
  // same exact native canvas is rendered, no postprocess or art replacement.
  for(let attempt=0;attempt<3;attempt++){
   const before=summary(await sample()),x=box.x+Math.round(before.x)-30,y=box.y+Math.round(before.y)-35
   const bytes=await page.screenshot({clip:{x,y,width:60,height:60}})
   const after=summary(await sample())
   const consistent=before.player.clip===after.player.clip&&before.carry.state===after.carry.state&&before.carry.ownership===after.carry.ownership
   const exact=consistent&&before.player.frame===after.player.frame
   // The 120ms one-shot phases can advance between browser screenshot
   // readback and proof sampling on a loaded host. Keep the ownership state
   // bracket exact, and disclose the actual before/after authored indices.
   if(!exact&&!(oneShot&&consistent&&before.carry.state==='picking'&&before.carry.ownership==='world'))continue
   const native=decode(bytes)
   assert.equal(native.w,180);assert.equal(native.h,180)
   fs.writeFileSync(join(out,name+'.png'),bytes)
   captures.push({name,before,after,frameExact:exact,ownershipExact:consistent,clipCss:[60,60],devicePixelSize:[180,180]})
   return
  }
  throw Error('Could not capture the same authored frame: '+name)
 }
 await capture('ground')
 await page.keyboard.press('f')
 await wait(()=>window.spriteforgeProof.sample().carry.state==='picking')
 await capture('approach',{oneShot:true})
 await wait(()=>window.spriteforgeProof.sample().carry.state==='held')
 await capture('held')
 await page.keyboard.down('ArrowDown')
 await page.waitForTimeout(3000)
 await page.keyboard.up('ArrowDown')
 await wait(()=>window.spriteforgeProof.sample().player.clip==='carry-idle')
 const beforeDrop=summary(await sample())
 assert.ok(beforeDrop.y>185&&beforeDrop.y<190)
 await capture('moved')
 await page.keyboard.press('f')
 await wait(()=>window.spriteforgeProof.sample().carry.state==='world')
 await capture('dropped')
 const final=summary(await sample())
 assert.equal(final.carry.visible,true)
 assert.deepEqual([final.carry.x,final.carry.y],[Math.round(final.x),Math.round(final.y)+2])
 assert.deepEqual(final.player.events.map(e=>e.event),['crate_grasp','crate_lifted','crate_grounded','crate_release'])
 const full=await page.screenshot({scale:'css'})
 fs.writeFileSync(join(out,'export-page.png'),full)
 assert.deepEqual(errors,[])
 fs.writeFileSync(join(out,'proof.json'),JSON.stringify({
  sourceUnchanged:fixture.sourceUnchanged,sourceActorHash:fixture.sourceHash,
  phaserZipSha256:createHash('sha256').update(archive).digest('hex'),
  scope:'Actual Phaser 4 scene, same Willow map and source art; only clear-path spawn and crate placement changed for readable screenshots. Real keyboard F then ArrowDown then F; no injected movement, compositing or altered pixel art.',
  deviceScaleFactor:3,cropCss:[60,60],cropDevicePixels:[180,180],
  fullPageCss:[800,650],nativeCanvas:[manifest.width,manifest.height],
  captures,final,errors
 },null,2))
 console.log('Real Phaser clear-path visual proof PASS',captures.map(s=>s.name).join(', '),final.carry.x,final.carry.y)
}finally {
 await browser?.close()
 server?.kill()
 fs.rmSync(extracted,{recursive:true,force:true})
}
