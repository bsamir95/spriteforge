import assert from 'node:assert/strict'
import {spawn,spawnSync} from 'node:child_process'
import {readFileSync,writeFileSync,copyFileSync,mkdirSync,rmSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {chromium} from 'playwright'
const dir=resolve(process.argv[2]??'/tmp/h-mechanical-runtime'),out=resolve(process.argv[3]??'sample/pro-reference-mechanical-animation-h'),godot=join(dir,'godot'),phaser=join(dir,'phaser')
const proof=JSON.parse(readFileSync(join(dir,'scene-proof.json'))),manifest=JSON.parse(readFileSync(join(phaser,'assets/scene.json'))),idx=proof.index,expected=manifest.props[idx]
for(const k of ['data','cache','config'])mkdirSync(join(dir,'godot-user',k),{recursive:true})
const env={...process.env,XDG_DATA_HOME:join(dir,'godot-user/data'),XDG_CACHE_HOME:join(dir,'godot-user/cache'),XDG_CONFIG_HOME:join(dir,'godot-user/config')}
const executable=process.env.GODOT_PATH||'godot'
const run=args=>{const p=spawnSync(executable,['--headless','--path',godot,...args],{env,encoding:'utf8',timeout:60000});assert.equal(p.status,0,p.stdout+'\n'+p.stderr);assert.ok(!/SCRIPT ERROR|Parse Error/.test(p.stdout+p.stderr),p.stdout+p.stderr);return p.stdout}
run(['--editor','--import','--quit'])
copyFileSync(new URL('./runtime.gd',import.meta.url),join(godot,'mechanical-probe.gd'))
let godotProof
try{const s=run(['--script','mechanical-probe.gd']);godotProof=JSON.parse(s.split('\n').find(l=>l.startsWith('{')));assert.equal(godotProof.automaticFrames.length,8);assert.equal(godotProof.loopObserved,true)}finally{rmSync(join(godot,'mechanical-probe.gd'),{force:true})}
const server=spawn(process.execPath,['serve.mjs'],{cwd:phaser,stdio:['ignore','pipe','inherit']})
let browser
try{
 const url=await new Promise((res,rej)=>{server.stdout.once('data',b=>res(String(b).trim()));server.on('error',rej)})
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']})
 const page=await browser.newPage({viewport:{width:900,height:700}}),errors=[];page.on('pageerror',e=>errors.push(String(e)))
 await page.goto(url+'?proof');await page.waitForFunction(()=>window.spriteforgeProof||document.querySelector('#status')?.dataset.state==='error')
 const sample=()=>page.evaluate(()=>window.spriteforgeProof.sample()),start=await sample(),init=start.animations.find(v=>v.index===idx)
 assert.ok(init);const pos=start.props[idx],seen=new Set(),snapshots=[];let loopObserved=false,previous=init.frame
 for(let i=0;i<160;i++){
  await page.waitForTimeout(35);const s=await sample(),a=s.animations.find(v=>v.index===idx)
  assert.ok(a);assert.equal(a.image,expected.animation.frames[a.frame].image);assert.deepEqual(a.anchor,expected.anchor);assert.deepEqual(s.props[idx],pos);assert.deepEqual(s.blocks,start.blocks)
  if(a.frame<previous)loopObserved=true
  previous=a.frame;seen.add(a.frame);snapshots.push({frame:a.frame,image:a.image,timeMs:a.timeMs})
  if(seen.size===8&&loopObserved)break
 }
 assert.equal(seen.size,8);assert.ok(loopObserved);assert.deepEqual(errors,[])
 await page.locator('canvas').screenshot({path:join(out,'phaser-native-runtime.png')})
 writeFileSync(join(out,'runtime-proof.json'),JSON.stringify({scope:'actual Godot and Phaser exported scene automatic wheel motion; stable placement/anchor, loop, no mechanical physics or timing accuracy claim',godot:godotProof,phaser:{automaticFrames:[...seen],loopObserved,position:pos,anchor:init.anchor,errors,firstFrame:init.frame,sampleCount:snapshots.length}},null,2)+'\n')
 console.log('PASS Godot/Phaser automatic 8-frame wheel, loop and stable prop anchor/position')
}finally{await browser?.close();server.kill()}
