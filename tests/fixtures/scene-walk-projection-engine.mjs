// Independent actual runtime test. GODOT=/path/to/godot CHROMIUM=/path/to/chromium
// node tests/fixtures/scene-walk-projection-engine.mjs /tmp/projection-evidence
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { createInterface } from 'node:readline'
import { unzipSync } from 'fflate'
import { chromium } from 'playwright'
import { studio } from '../../sdk.js'
import { makeSceneDemo } from '../../scripts/fixtures/scene-editor/demo.js'
import { watchProofServer } from '../../scripts/scene-proof-cleanup.js'
const out=resolve(process.argv[2]??'output/projected-walk-runtime')
await mkdir(out,{recursive:true})
const work=await mkdtemp(join(tmpdir(),'sf-projected-walk-'))
const app=studio({database:':memory:'})
const speed=6, projection=.5, fps=60
const expected=[[1,0],[0,1],[-1,0],[0,-1],[1,1]].map(([x,y])=>{
 const n=Math.hypot(x,y)
 return [x/n*speed,y/n*speed*projection]
})
let browser,stopServer
try {
 const {call,scene}=await makeSceneDemo(app)
 const {assetId}=await call('generator.create_character',{motion:'modular-study',facing:'all',archetype:'orc',scale:1})
 const draft={...scene,spawn:[4,3],player:{assetId,walkSpeed:speed,walkProjectionY:projection}}
 const dirG=join(work,'godot'),dirP=join(work,'phaser')
 for(const [target,dir] of [['godot',dirG],['phaser',dirP]]){
  const {data}=await call('scene.stage.export',{scene:draft,target})
  const files=unzipSync(Buffer.from(data,'base64'))
  for(const [name,bytes] of Object.entries(files)){
   const path=join(dir,name);await mkdir(dirname(path),{recursive:true});await writeFile(path,bytes)
  }
 }
 const script=`extends SceneTree

func _initialize() -> void:
    run.call_deferred()

func run() -> void:
    var stage = load("res://scene-main.tscn").instantiate()
    root.add_child(stage)
    await process_frame
    stage.test_mode = true
    var result := []
    for direction: Vector2 in [Vector2.RIGHT, Vector2.DOWN, Vector2.LEFT, Vector2.UP, Vector2(1,1)]:
        stage.test_direction = Vector2.ZERO
        await physics_frame
        stage.player.position = Vector2(144,112)
        await physics_frame
        var initial: Vector2 = stage.player.position
        stage.test_direction = direction
        for i in range(60):
            await physics_frame
        var motion: Vector2 = stage.player.position - initial
        var animation: String = String(stage.player_sprite.animation)
        stage.test_direction = Vector2.ZERO
        for i in range(3):
            await physics_frame
        result.append({"dx":motion.x,"dy":motion.y,"walk":animation,"released":String(stage.player_sprite.animation)})
    stage.player.position = Vector2(5,112)
    stage.test_direction = Vector2.LEFT
    for i in range(20):
        await physics_frame
    print("PROJECTION_RESULT ", JSON.stringify({"rows":result, "blockedX":stage.player.position.x, "blockedAnimation":String(stage.player_sprite.animation)}))
    quit()
`
 await writeFile(join(dirG,'projection-proof.gd'),script)
 const godot=process.env.GODOT||'godot',genv={...process.env,XDG_DATA_HOME:dirG,XDG_CACHE_HOME:dirG,XDG_CONFIG_HOME:dirG}
 const imported=spawnSync(godot,['--headless','--editor','--path',dirG,'--import'],{env:genv,encoding:'utf8',timeout:60000})
 assert.equal(imported.status,0,imported.stderr||imported.stdout||imported.error?.message)
 const ran=spawnSync(godot,['--headless','--path',dirG,'--fixed-fps','60','--script','res://projection-proof.gd'],{env:genv,encoding:'utf8',timeout:60000})
 assert.equal(ran.status,0,ran.stderr||ran.stdout||ran.error?.message)
 const line=ran.stdout.split('\n').find(x=>x.startsWith('PROJECTION_RESULT '))
 assert.ok(line,ran.stderr+'\n'+ran.stdout)
 const g=JSON.parse(line.slice(18))
 g.rows.forEach(({dx,dy,walk,released},i)=>{
  assert.ok(Math.abs(dx-expected[i][0])<.02&&Math.abs(dy-expected[i][1])<.02,JSON.stringify({dx,dy,expected:expected[i]}))
  assert.match(walk,/_walk$/);assert.match(released,/_idle$/)
 })
 assert.ok(Math.abs(g.blockedX-5)<.03);assert.match(g.blockedAnimation,/_idle$/)
 console.log('Godot projected native movement',JSON.stringify(g))
 // The real ZIP's unchanged server and Canvas are used for keyboard input.
 const child=spawn(process.execPath,['serve.mjs'],{cwd:dirP,env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']})
 stopServer=watchProofServer(child)
 const address=await new Promise((done,fail)=>{
  const timer=setTimeout(()=>fail(Error('Phaser server startup timed out')),15000)
  createInterface({input:child.stdout}).on('line',line=>{if(line.startsWith('http://127.0.0.1:')){clearTimeout(timer);done(line)}})
  child.on('error',error=>{clearTimeout(timer);fail(error)})
 })
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']})
 const page=await browser.newPage({viewport:{width:800,height:600}})
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto(address+'?proof')
 await page.waitForFunction(()=>window.spriteforgeProof!==undefined)
 const rows=[]
 for(const keys of [['ArrowRight'],['ArrowDown'],['ArrowLeft'],['ArrowUp'],['ArrowRight','ArrowDown']]){
  await page.evaluate(()=>window.spriteforgeProof.place(144,112));await page.waitForTimeout(60)
  for(const k of keys)await page.keyboard.down(k)
  const measured=await page.evaluate(async()=>{
   const api=window.spriteforgeProof, deltas=[];let prev=api.sample()
   for(let i=0;i<100&&deltas.length<20;i++){
    await new Promise(requestAnimationFrame)
    const current=api.sample(),dx=current.x-prev.x,dy=current.y-prev.y
    if(Math.hypot(dx,dy)>1e-5)deltas.push([dx,dy])
    prev=current
   }
   return {deltas,clip:api.sample().player.clip,facing:api.sample().player.facing}
  })
  for(const k of keys)await page.keyboard.up(k)
  await page.waitForFunction(()=>window.spriteforgeProof.sample().player.clip==='idle')
  assert.ok(measured.deltas.length>=15);assert.equal(measured.clip,'walk')
  const smallest=[...measured.deltas].sort((a,b)=>Math.hypot(...a)-Math.hypot(...b))[0]
  const i=rows.length, velocity=smallest.map(v=>v*fps)
  assert.ok(Math.abs(velocity[0]-expected[i][0])<.005&&Math.abs(velocity[1]-expected[i][1])<.005,JSON.stringify({velocity,expected:expected[i]}))
  rows.push({velocity,facing:measured.facing,walk:measured.clip,steps:measured.deltas.length,released:'idle'})
 }
 await page.evaluate(()=>window.spriteforgeProof.place(5,112))
 await page.keyboard.down('ArrowLeft');await page.waitForTimeout(220)
 const blocked=await page.evaluate(()=>window.spriteforgeProof.sample())
 await page.keyboard.up('ArrowLeft')
 assert.ok(Math.abs(blocked.x-5)<.03);assert.equal(blocked.player.clip,'idle')
 assert.deepEqual(errors,[])
 const report={speed,projection,expected,godot:g,phaser:{rows,blockedX:blocked.x,blockedAnimation:blocked.player.clip}}
 await writeFile(join(out,'projection-runtime.json'),JSON.stringify(report,null,2)+'\n')
 console.log('Phaser projected native movement',JSON.stringify(report.phaser))
}finally{
 await app.close();await browser?.close();await stopServer?.();await rm(work,{recursive:true,force:true,maxRetries:5,retryDelay:100})
}
