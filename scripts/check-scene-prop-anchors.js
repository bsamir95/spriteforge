// Runtime proof for the intentionally sparse, asymmetric native-anchor fixture.
// Run with CHROMIUM=/path/to/chromium node scripts/check-scene-prop-anchors.js [screenshot.png].
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { unzipSync } from 'fflate'
import { chromium } from 'playwright'
import { cleanupSceneProof, watchProofServer } from './scene-proof-cleanup.js'
const root=await mkdtemp(join(tmpdir(),'spriteforge-prop-anchor-'))
let browser, stopServer
try {
  const prefix=join(root,'fixture')
  // Generate both engine bundles through the production SDK. Never run arbitrary imported JS.
  const fixture=spawnSync(process.execPath,['--test','tests/scene-prop-anchor.test.js'],{
    cwd:new URL('..',import.meta.url),env:{...process.env,SF_ANCHOR_EXPORT:prefix},encoding:'utf8'
  })
  assert.equal(fixture.status,0,fixture.stdout+fixture.stderr)
  const files=unzipSync(await readFile(prefix+'-phaser.zip'))
  const project=join(root,'web')
  await mkdir(project)
  for(const [name,data] of Object.entries(files)){
    const path=join(project,name)
    await mkdir(dirname(path),{recursive:true})
    await writeFile(path,data)
  }
  const server=spawn(process.execPath,['serve.mjs'],{cwd:project,env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']})
  stopServer=watchProofServer(server)
  const address=await new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>reject(Error('Timed out starting anchor proof server')),5000)
    server.stdout.once('data',data=>{clearTimeout(timeout);resolve(data.toString().trim())})
    server.once('error',error=>{clearTimeout(timeout);reject(error)})
  })
  const executablePath=process.env.CHROMIUM||process.env.SPRITEFORGE_BROWSER_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
  browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']})
  const page=await browser.newPage({viewport:{width:800,height:647},deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',error=>errors.push(String(error)))
  await page.route('**/*',route=>route.request().url().startsWith(address)?route.continue():route.abort())
  await page.goto(address+'?proof=1')
  await page.waitForFunction(()=>window.spriteforgeProof)
  const sample=await page.evaluate(()=>window.spriteforgeProof.sample())
  assert.deepEqual(sample.props.slice(0,2),[
    {x:205,y:120,depth:120,origin:[0,6/16]},
    {x:200,y:116,depth:116,origin:[5/18,4/14]},
  ])
  assert.deepEqual(sample.blocks.find(b=>b.key==='prop-0'),{key:'prop-0',x:201,y:116,w:8,h:8})
  assert.deepEqual(await page.evaluate(()=>window.spriteforgeProof.pixel(206,116)),[211,67,74,255])
  assert.deepEqual(await page.evaluate(()=>window.spriteforgeProof.pixel(212,125)),[31,139,212,255])
  assert.deepEqual(errors,[])
  if(process.argv[2])await page.screenshot({path:resolve(process.argv[2])})
  console.log('PASS Phaser Canvas: two asymmetric native origins, exact visible overlap and RGBA samples, collision footprint and Y-sort depth.')
}finally{
  await cleanupSceneProof({browser,stopServer,work:root})
}
