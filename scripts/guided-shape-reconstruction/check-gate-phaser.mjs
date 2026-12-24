// Independent focused actual Phaser external props collision+RGBA samples.
// Usage node check-external-phaser.mjs <repo> <output-dir>
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {mkdtemp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {resolve,join,dirname} from 'node:path'
import {createRequire} from 'node:module'
import {spawn} from 'node:child_process'
import {pathToFileURL} from 'node:url'
const [repo,dir]=process.argv.slice(2).map(v=>resolve(v))
const req=createRequire(join(repo,'package.json'))
const {unzipSync}=req('fflate'),{PNG}=req('pngjs'),{chromium}=req('playwright')
const {watchProofServer,cleanupSceneProof}=await import(pathToFileURL(join(repo,'scripts/scene-proof-cleanup.js')))
const tmp=await mkdtemp(join(tmpdir(),'sf-external-phaser-'))
let browser,stopServer
try{
 const files=unzipSync(readFileSync(join(dir,'phaser.zip')))
 const godot=unzipSync(readFileSync(join(dir,'godot.zip')))
 const {scenePhaserProjectFiles}=await import(pathToFileURL(join(repo,'core/scene-phaser-project.js')))
 const assetFiles=Object.fromEntries(Object.entries(files).filter(([name])=>name.startsWith('assets/')).map(([name,bytes])=>[name.slice(7),bytes]))
 const manifest=JSON.parse(Buffer.from(assetFiles['scene.json'])),map=JSON.parse(Buffer.from(assetFiles['map.json'])),tileset=JSON.parse(Buffer.from(assetFiles['tileset.json']))
 const expected=scenePhaserProjectFiles({manifest,map,tileset,atlas:assetFiles['atlas.png'],props:assetFiles,playerFrames:assetFiles,playerAudio:assetFiles})
 assert.deepEqual(Object.keys(files).sort(),Object.keys(expected).sort())
 for(const [name,bytes] of Object.entries(expected)){
  assert.deepEqual(Buffer.from(files[name]),Buffer.from(bytes),'Untrusted runtime entry '+name)
  const p=join(tmp,name);mkdirSync(dirname(p),{recursive:true});writeFileSync(p,bytes)
 }
 const server=spawn(process.execPath,['serve.mjs'],{cwd:tmp,env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']})
 stopServer=watchProofServer(server)
 const url=await new Promise((resolve,reject)=>{const timeout=setTimeout(()=>reject(Error('server timeout')),5000);server.once('error',reject);server.stdout.once('data',data=>{clearTimeout(timeout);resolve(String(data).trim())})})
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',headless:true,args:['--no-sandbox']})
 const page=await browser.newPage({viewport:{width:800,height:650},deviceScaleFactor:1}),errors=[]
 page.on('pageerror',e=>errors.push(String(e)))
 await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
 await page.goto(url+'?proof=1')
 await page.waitForFunction(()=>window.spriteforgeProof)
 assert.equal(await page.locator('#status').getAttribute('data-state'),'ready')
 const state=()=>page.evaluate(()=>window.spriteforgeProof.sample())
 const place=(x,y,hold=false)=>page.evaluate(([x,y,h])=>window.spriteforgeProof.place(x,y,h),[x,y,hold])
 const frame=async()=>Buffer.from(await page.locator('canvas').evaluate(c=>c.toDataURL('image/png').split(',')[1]),'base64')
 const actual=PNG.sync.read(await frame())
 const known=PNG.sync.read(readFileSync(join(dir,'scene-native.png')))
 const probes=[{index:22,box:0,start:[152,190],key:'ArrowUp',axis:'y',stop:167},{index:22,box:1,start:[200,190],key:'ArrowUp',axis:'y',stop:167}]
 const sampled=[],stops=[]
 for(const test of probes){
  const p=manifest.props[test.index],art=PNG.sync.read(Buffer.from(assetFiles[p.image]))
  assert.deepEqual(Buffer.from(assetFiles[p.image]),Buffer.from(godot[p.image]))
  const left=p.x-p.anchor[0],top=p.y-p.anchor[1]
  let n=0
  for(let y=0;y<art.height;y++)for(let x=0;x<art.width;x++){
   const i=(y*art.width+x)*4,j=((y+top)*actual.width+x+left)*4
   if(art.data[i+3]!==255)continue
   assert.deepEqual(known.data.subarray(j,j+4),art.data.subarray(i,i+4),'Native scene external visible pixels differ')
   assert.deepEqual(actual.data.subarray(j,j+4),art.data.subarray(i,i+4),'Actual Phaser framebuffer external visible pixels differ')
   n++
  }
  if(!sampled.some(x=>x.propIndex===test.index))sampled.push({propIndex:test.index,nativeOpaquePixelsVerified:n})
  await place(...test.start)
  await page.keyboard.down(test.key)
  try{await page.waitForFunction(key=>window.spriteforgeProof.sample().contacts.includes(key),'prop-'+test.index+':'+test.box,{timeout:3500})}
  finally{await page.keyboard.up(test.key)}
  const s=await state()
  assert.ok(Math.abs(s[test.axis]-test.stop)<1.1,JSON.stringify(s))
  stops.push({propIndex:test.index,contact:'prop-'+test.index+':'+test.box,axis:test.axis,stop:s[test.axis],expected:test.stop})
 }
 await place(...manifest.spawn.map(n=>n*32+16),true)
 await page.waitForFunction(()=>window.spriteforgeProof.sample().player.clip==='idle')
 const native=await frame();writeFileSync(join(dir,'gate-phaser-native.png'),native)
 await page.screenshot({path:join(dir,'gate-phaser-viewport.png')})
 assert.deepEqual(errors,[])
 writeFileSync(join(dir,'gate-phaser-proof.json'),JSON.stringify({native:[actual.width,actual.height],sampled,stops,allRequestsLocal:true,actualPhaser:true},null,2))
 console.log('PASS actual adapted external opaque framebuffer and physical contacts',sampled,stops)
}finally{await cleanupSceneProof({browser,stopServer,work:tmp}).catch(async()=>{await browser?.close();await stopServer?.();await rm(tmp,{recursive:true,force:true})})}
