// Engine probes on the exact two same-art exports produced by
// check-scene-rooted-animation-browser.js. The probe scripts are test-only.
import assert from 'node:assert/strict'
import {spawn,spawnSync} from 'node:child_process'
import {copyFileSync,mkdirSync,writeFileSync,rmSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {chromium} from 'playwright'
const out=resolve(process.argv[2]??'/tmp/rooted-browser'),godot=join(out,'godot'),phaser=join(out,'phaser')
for(const k of ['data','cache','config'])mkdirSync(join(out,'godot-user',k),{recursive:true})
const env={...process.env,XDG_DATA_HOME:join(out,'godot-user','data'),XDG_CACHE_HOME:join(out,'godot-user','cache'),XDG_CONFIG_HOME:join(out,'godot-user','config')}
const executable=process.env.GODOT_PATH||'godot'
const run=(args)=>{const p=spawnSync(executable,['--headless','--path',godot,...args],{env,encoding:'utf8',timeout:60000});assert.equal(p.status,0,p.stdout+'\n'+p.stderr);assert.ok(!/SCRIPT ERROR|Parse Error/.test(p.stdout+p.stderr),p.stdout+p.stderr);return p.stdout}
run(['--editor','--import','--quit'])
const standard=run(['--','--verify'])
assert.match(standard,/stops against 1 prop anchors/)
copyFileSync(new URL('./check-scene-rooted-animation.gd',import.meta.url),join(godot,'rooted-probe.gd'))
let godotProof
try{godotProof=run(['--script','rooted-probe.gd']);assert.match(godotProof,/PASS root collision fixed while frame advanced/)}finally{rmSync(join(godot,'rooted-probe.gd'),{force:true})}
const server=spawn(process.execPath,['serve.mjs'],{cwd:phaser,stdio:['ignore','pipe','inherit']})
let browser
try{
 const url=await new Promise((res,rej)=>{server.stdout.once('data',b=>res(String(b).trim()));server.on('error',rej)})
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined,args:['--no-sandbox','--disable-dev-shm-usage']})
 const page=await browser.newPage({viewport:{width:800,height:600}})
 const errors=[];page.on('pageerror',e=>errors.push(String(e)))
 await page.goto(url+'?proof');await page.waitForFunction(()=>window.spriteforgeProof||document.querySelector('#status')?.dataset.state==='error')
 const sample=()=>page.evaluate(()=>window.spriteforgeProof.sample()),start=await sample()
 assert.equal(start.animations.length,2);assert.equal(start.blocks.filter(b=>b.key.startsWith('prop-')).length,1)
 const block=start.blocks.find(b=>b.key==='prop-0:0');assert.deepEqual(block,{key:'prop-0:0',x:106,y:139,w:12,h:10})
 await page.evaluate(()=>window.spriteforgeProof.place(88,144))
 await page.locator('canvas').focus();await page.keyboard.down('ArrowRight');await page.waitForTimeout(550);await page.keyboard.up('ArrowRight')
 const rooted=await sample();assert.ok(rooted.contacts.includes('prop-0:0'));assert.ok(rooted.x<106)
 assert.notEqual(rooted.animations[0].frame,start.animations[0].frame)
 assert.deepEqual(rooted.blocks,start.blocks);assert.deepEqual(rooted.props,start.props)
 await page.evaluate(()=>window.spriteforgeProof.place(166,144))
 await page.keyboard.down('ArrowRight');await page.waitForTimeout(550);await page.keyboard.up('ArrowRight')
 const decor=await sample();assert.ok(decor.x>200);assert.ok(!decor.contacts.some(c=>c.startsWith('prop-')));assert.deepEqual(decor.blocks,start.blocks)
 assert.deepEqual(errors,[])
 const proof={godotStandard:standard.trim(),godotProof:godotProof.trim(),phaser:{version:start.version,initialFrame:start.animations[0].frame,rootedFrame:rooted.animations[0].frame,rootedX:rooted.x,rootedContacts:rooted.contacts,decorX:decor.x,block,errors}}
 writeFileSync(join(out,'runtime-proof.json'),JSON.stringify(proof,null,2)+'\n');console.log(JSON.stringify(proof))
}finally{await browser?.close();server.kill()}
