// Capture fixed native Phaser crop and explicit verified timeline phase snapshots.
// Existing ZIP remains read-only; project runs on local server.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir,mkdtemp} from 'node:fs/promises'
import {join,dirname} from 'node:path'
import {tmpdir} from 'node:os'
import {spawn} from 'node:child_process'
import {unzipSync} from 'fflate'
import {chromium} from 'playwright'
import {watchProofServer,cleanupSceneProof} from '../scene-proof-cleanup.js'
const base='sample/environment-decor-motion-pro/scene',out=join(base,'phase-crops')
const work=await mkdtemp(join(tmpdir(),'sf-bank-motion-'));let browser,server,stopServer
try{
 const files=unzipSync(await readFile(join(base,'phaser.zip')));for(const [n,data] of Object.entries(files)){const p=join(work,n);await mkdir(dirname(p),{recursive:true});await writeFile(p,data)}
 server=spawn(process.execPath,['serve.mjs'],{cwd:work,env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']});stopServer=watchProofServer(server)
 const url=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>reject(Error('server timeout')),5000);server.stdout.once('data',b=>{clearTimeout(timer);resolve(String(b).trim())});server.once('error',reject)})
 browser=await chromium.launch({executablePath:process.env.CHROMIUM??'/tmp/chromium',headless:true,args:['--no-sandbox']});let page=await browser.newPage({viewport:{width:800,height:645},deviceScaleFactor:1})
 await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
 await page.goto(url+'?proof=1');await page.waitForFunction(()=>window.spriteforgeProof);assert.equal(await page.locator('#status').getAttribute('data-state'),'ready')
 await mkdir(out,{recursive:true});const states=[]
 // Exactly 12 native screenshots over 1.2s, representative, not true common period.
 for(let i=0;i<12;i++){
  const time=i*100
  const state=await page.evaluate(ms=>{window.spriteforgeProof.animationSeek(ms);return window.spriteforgeProof.sample()},time)
  assert.equal(state.animations.length,6);states.push({time,frames:state.animations.map(a=>a.frame)})
  // Actual canvas screenshot, not a generated replacement. Crop later in Python.
  await page.waitForTimeout(33)
  await page.locator('canvas').screenshot({path:join(out,'phase-'+String(i).padStart(2,'0')+'.png')})
 }
 await writeFile(join(out,'phases.json'),JSON.stringify({capture:'actual Phaser canvas after explicit animationSeek',durationMs:1200,stepMs:100,loop:false,states},null,2)+'\n')
 console.log('PASS 12 actual Phaser canvas phase screenshots')
}finally{await cleanupSceneProof({browser,stopServer,work})}
