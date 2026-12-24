// Independent happy path: no proof.place or direct world mutation.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {resolve,join,dirname,sep} from 'node:path'
import {createHash} from 'node:crypto'
import {spawn} from 'node:child_process'
import {unzipSync} from 'fflate'
import {chromium} from 'playwright'
import {watchProofServer,cleanupSceneProof} from '../../scripts/scene-proof-cleanup.js'
const out=resolve(process.argv[2]),zip=fs.readFileSync(join(out,'phaser.zip')),files=unzipSync(zip)
const dir=await mkdtemp(join(tmpdir(),'sf-three-field-walk-'))
let browser,stopServer
try{
 for(const [name,data]of Object.entries(files)){const p=resolve(dir,name);assert.ok(p.startsWith(dir+sep));fs.mkdirSync(dirname(p),{recursive:true});fs.writeFileSync(p,data)}
 const server=spawn(process.execPath,['serve.mjs'],{cwd:dir,env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']})
 stopServer=watchProofServer(server)
 const url=await new Promise((res,rej)=>{const t=setTimeout(()=>rej(Error('server timeout')),10000);server.once('error',rej);server.stdout.once('data',b=>{clearTimeout(t);res(String(b).trim())})})
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox']})
 const page=await browser.newPage({viewport:{width:800,height:650},deviceScaleFactor:1});await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
 await page.goto(url+'?proof=1');await page.waitForFunction(()=>window.spriteforgeProof)
 assert.equal(await page.locator('#status').getAttribute('data-state'),'ready');await page.locator('canvas').focus()
 const sample=()=>page.evaluate(()=>window.spriteforgeProof.sample()),start=await sample()
 assert.deepEqual([start.x,start.y],[112,144]);assert.deepEqual(start.field.cells,[{x:3,y:4,state:'bare'}])
 await page.keyboard.down('ArrowRight');await page.waitForFunction(()=>window.spriteforgeProof.sample().x>=128);await page.keyboard.up('ArrowRight')
 await page.keyboard.down('ArrowLeft');await page.waitForFunction(()=>{const s=window.spriteforgeProof.sample();return s.x<=126&&s.player.facing==='left'});await page.keyboard.up('ArrowLeft')
 await page.waitForFunction(()=>window.spriteforgeProof.sample().player.clip==='idle')
 const ready=await sample();assert.equal(ready.player.facing,'left');assert.ok(ready.x>123&&ready.x<127)
 const events=[]
 for(const [input,clip,expected,count,state]of [['e','field-dig','dig_ground',7,'dug'],['r','field-water','pour',8,'wet']]){
  const observer=page.evaluate(async({clip})=>{
   const frames=new Set(),started=performance.now();let began=false
   while(performance.now()-started<6000){const s=window.spriteforgeProof.sample()
    if(s.player.clip===clip&&s.player.acting){began=true;frames.add(s.player.frame)}
    if(began&&!s.player.acting)return [...frames]
    await new Promise(requestAnimationFrame)
   }
   throw Error('Action timeout')
  },{clip})
  await page.keyboard.press(input)
  const frames=await observer,after=await sample()
  assert.equal(frames.length,count);assert.deepEqual(frames,Array.from({length:count},(_,i)=>i));assert.deepEqual(after.field.cells,[{x:3,y:4,state}])
  const event=after.player.events.at(-1);assert.deepEqual([event.event,event.facing,event.clip,event.frame],[expected,'left',clip,3])
  assert.ok(Math.hypot(after.x-ready.x,after.y-ready.y)<.01)
  events.push({clip,frames,event})
 }
 const end=await sample()
 const proof={zipSha256:createHash('sha256').update(zip).digest('hex'),start:[start.x,start.y],realWalkRoot:[ready.x,ready.y],target:[3,4],noPlacementHook:true,actualLeftInput:true,events,end:end.field.cells}
 fs.writeFileSync(join(out,'left-real-movement-proof.json'),JSON.stringify(proof,null,2)+'\n')
 console.log('PASS keyboard-only left E/R, no placement hook')
}finally{await cleanupSceneProof({browser,stopServer,work:dir}).catch(async()=>{await browser?.close();await stopServer?.();await rm(dir,{recursive:true,force:true})})}
