// Focused runtime proof. Creates its own trusted engine bundles through the SDK test.
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { unzipSync } from 'fflate'
import { chromium } from 'playwright'
import { cleanupSceneProof, watchProofServer } from './scene-proof-cleanup.js'
const root=await mkdtemp(join(tmpdir(),'spriteforge-footprints-'))
let browser,stopServer
try{
  const prefix=join(root,'fixture')
  const fixture=spawnSync(process.execPath,['--test','tests/scene-prop-footprints.test.js'],{cwd:new URL('..',import.meta.url),env:{...process.env,SF_FOOTPRINT_EXPORT:prefix},encoding:'utf8'})
  assert.equal(fixture.status,0,fixture.stdout+fixture.stderr)
  const extract=async(target,project)=>{
    const entries=unzipSync(await readFile(prefix+'-'+target+'.zip'))
    await mkdir(project)
    for(const [name,data] of Object.entries(entries)){
      const path=join(project,name);await mkdir(dirname(path),{recursive:true});await writeFile(path,data)
    }
  }
  const game=join(root,'godot')
  await extract('godot',game)
  // The production scene uses the real CharacterBody2D and physics fixture. Only inject
  // targeted movement assertions before the standard generated verifier executes.
  const sourcePath=join(game,'scene-main.gd')
  const original=await readFile(sourcePath,'utf8')
  const needle='    if not point_clear(spawn, RADIUS):'
  assert.ok(original.includes(needle))
  const checks=`    var gap: Vector2 = await step(Vector2(319, 197), Vector2.DOWN, 45)
    if gap.y < 70 or not collisions.is_empty():
        return fail("Arch center passage was blocked.")
    var left: Vector2 = await step(Vector2(301, 197), Vector2.DOWN, 45)
    if left.y < 25 or left.y > 32 or collisions.is_empty():
        return fail("Left pillar did not block player.")
    var right: Vector2 = await step(Vector2(337, 197), Vector2.DOWN, 45)
    if right.y < 25 or right.y > 32 or collisions.is_empty():
        return fail("Right pillar did not block player.")
    print("PASS: Godot CharacterBody2D passed the arch center and stopped at each pillar.")
`
  await writeFile(sourcePath,original.replace(needle,checks+needle))
  const godot=process.env.GODOT||'godot',env={...process.env,XDG_DATA_HOME:game,XDG_CACHE_HOME:game,XDG_CONFIG_HOME:game}
  const imported=spawnSync(godot,['--headless','--editor','--path',game,'--import'],{env,encoding:'utf8',timeout:60000})
  assert.equal(imported.status,0,imported.stdout+imported.stderr)
  const verified=spawnSync(godot,['--headless','--path',game,'--audio-driver','Dummy','--','--verify'],{env,encoding:'utf8',timeout:60000})
  assert.equal(verified.status,0,verified.stdout+verified.stderr)
  assert.match(verified.stdout,/PASS: Godot CharacterBody2D passed the arch center and stopped at each pillar/)
  console.log(verified.stdout)
  const web=join(root,'web');await extract('phaser',web)
  const server=spawn(process.execPath,['serve.mjs'],{cwd:web,env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']})
  stopServer=watchProofServer(server)
  const address=await new Promise((done,fail)=>{
    const timeout=setTimeout(()=>fail(Error('Fixture server startup timed out')),5000)
    server.stdout.once('data',data=>{clearTimeout(timeout);done(data.toString().trim())})
    server.once('error',error=>{clearTimeout(timeout);fail(error)})
  })
  const executablePath=process.env.CHROMIUM||process.env.SPRITEFORGE_BROWSER_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
  browser=await chromium.launch({executablePath,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']})
  const page=await browser.newPage({viewport:{width:800,height:647},deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',error=>errors.push(String(error)))
  await page.route('**/*',route=>route.request().url().startsWith(address)?route.continue():route.abort())
  await page.goto(address+'?proof=1')
  await page.waitForFunction(()=>window.spriteforgeProof)
  const state=()=>page.evaluate(()=>window.spriteforgeProof.sample())
  const sample=await state()
  assert.deepEqual(sample.blocks,[
    {key:'prop-0:0',x:290,y:232,w:22,h:8},
    {key:'prop-0:1',x:328,y:232,w:18,h:8},
  ])
  await page.locator('canvas').focus()
  const move=async(x,y)=>{
    await page.evaluate(([x,y])=>window.spriteforgeProof.place(x,y),[x,y])
    await page.keyboard.down('ArrowDown');await page.waitForTimeout(850);await page.keyboard.up('ArrowDown');await page.waitForTimeout(50)
    return state()
  }
  const gap=await move(319,197)
  assert.ok(gap.y>267&&gap.contacts.length===0,JSON.stringify(gap))
  const left=await move(301,197)
  assert.ok(Math.abs(left.y-227)<1.2&&left.contacts.includes('prop-0:0'),JSON.stringify(left))
  const right=await move(337,197)
  assert.ok(Math.abs(right.y-227)<1.2&&right.contacts.includes('prop-0:1'),JSON.stringify(right))
  assert.deepEqual(errors,[])
  if(process.argv[2])await page.screenshot({path:resolve(process.argv[2])})
  console.log('PASS: Phaser Arcade Physics passed arch center and stopped at left and right pillar footprints.')
}finally{
  await cleanupSceneProof({browser,stopServer,work:root})
}
