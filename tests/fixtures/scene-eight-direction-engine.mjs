// Independent actual runtime test. GODOT=/path/to/godot CHROMIUM=/path/to/chromium
// node tests/fixtures/scene-eight-direction-engine.mjs /tmp/projection-evidence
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
import { makeEightSceneActor } from './scene-eight-direction-actor.mjs'
import { watchProofServer } from '../../scripts/scene-proof-cleanup.js'
const out=resolve(process.argv[2]??'output/eight-direction-runtime')
await mkdir(out,{recursive:true})
const work=await mkdtemp(join(tmpdir(),'sf-projected-walk-'))
const app=studio({database:':memory:'})
const speed=6, unprojected=process.env.SF_EIGHT_UNPROJECTED==='1', projection=unprojected?1:.5, fps=60
const facings=['right','down','left','up','down-left','down-right','up-left','up-right']
const expected=[[1,0],[0,1],[-1,0],[0,-1],[-1,1],[1,1],[-1,-1],[1,-1]].map(([x,y])=>{
 const n=Math.hypot(x,y)
 return [x/n*speed,y/n*speed*projection]
})
let browser,stopServer
try {
 const {call,scene}=await makeSceneDemo(app)
 const {assetId}=await makeEightSceneActor(call)
 const draft={...scene,spawn:[4,3],player:{assetId,walkSpeed:speed,...(unprojected?{}:{walkProjectionY:projection}),directionMode:'eight',anchorMode:'authored'}}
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
    for direction: Vector2 in [Vector2.RIGHT, Vector2.DOWN, Vector2.LEFT, Vector2.UP, Vector2(-1,1), Vector2(1,1), Vector2(-1,-1), Vector2(1,-1)]:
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
    var actions := []
    var recorded := []
    stage.player_frame_event.connect(func(event: String, facing: StringName, clip: StringName, index: int):
        recorded.append([event, facing, clip, index]))
    for action: StringName in [&"dig", &"mine"]:
        stage.player.position = Vector2(144,112)
        await physics_frame
        var before: Vector2 = stage.player.position
        var started: bool = stage.start_player_dig(action)
        stage.test_direction = Vector2.LEFT
        for i in range(4):
            await physics_frame
        var during: Vector2 = stage.player.position
        stage.test_direction = Vector2.ZERO
        for i in range(24):
            await physics_frame
        actions.append({"started":started,"drift":before.distance_to(during),"released":String(stage.player_sprite.animation)})
    stage.player.position = Vector2(5,112)
    stage.test_direction = Vector2.LEFT
    for i in range(20):
        await physics_frame
    print("PROJECTION_RESULT ", JSON.stringify({"rows":result, "actions":actions, "events":recorded, "blockedX":stage.player.position.x, "blockedAnimation":String(stage.player_sprite.animation)}))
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
  assert.equal(walk,facings[i]+'_walk');assert.equal(released,facings[i]+'_idle')
 })
 assert.deepEqual(g.actions,[{started:true,drift:0,released:'up-right_idle'},{started:true,drift:0,released:'up-right_idle'}])
 assert.deepEqual(g.events,[['dig-proof','up-right','dig',0],['mine-proof','up-right','mine',0]])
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
 for(const keys of [['ArrowRight'],['ArrowDown'],['ArrowLeft'],['ArrowUp'],['ArrowLeft','ArrowDown'],['ArrowRight','ArrowDown'],['ArrowLeft','ArrowUp'],['ArrowRight','ArrowUp']]){
  await page.evaluate(()=>window.spriteforgeProof.place(144,112));await page.waitForTimeout(60)
  for(const k of keys)await page.keyboard.down(k)
  // Two keyboard calls can straddle a physics tick. Require the intended
  // facing before sampling so a transitional cardinal step is not counted
  // as a diagonal velocity (both have equal length without projection).
  await page.waitForFunction(facing=>{
   const player=window.spriteforgeProof.sample().player
   return player.facing===facing && player.clip==='walk'
  },facings[rows.length])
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
  assert.equal(measured.facing,facings[i])
  const retained=await page.evaluate(()=>window.spriteforgeProof.sample().player.facing);assert.equal(retained,facings[i])
  assert.ok(Math.abs(velocity[0]-expected[i][0])<.005&&Math.abs(velocity[1]-expected[i][1])<.005,JSON.stringify({velocity,expected:expected[i]}))
  rows.push({velocity,facing:measured.facing,walk:measured.clip,steps:measured.deltas.length,released:'idle'})
 }
 const actions=[]
 for(const [key,action] of [['e','dig'],['q','mine']]){
  await page.evaluate(()=>window.spriteforgeProof.place(144,112))
  const before=await page.evaluate(()=>window.spriteforgeProof.sample())
  await page.keyboard.down(key)
  await page.waitForFunction(action=>{const p=window.spriteforgeProof.sample().player;return p.acting&&p.clip===action},action)
  await page.keyboard.up(key)
  await page.keyboard.down('ArrowLeft');await page.waitForTimeout(65)
  const during=await page.evaluate(()=>window.spriteforgeProof.sample())
  assert.equal(during.x,before.x);assert.equal(during.y,before.y)
  assert.equal(during.player.facing,'up-right')
  await page.keyboard.up('ArrowLeft')
  await page.waitForFunction(()=>!window.spriteforgeProof.sample().player.acting&&window.spriteforgeProof.sample().player.clip==='idle')
  const after=await page.evaluate(()=>window.spriteforgeProof.sample())
  assert.equal(after.player.facing,'up-right')
  assert.deepEqual(after.player.events.filter(event=>event.clip===action),[{event:action+'-proof',clip:action,facing:'up-right',frame:0}])
  actions.push({clip:action,drift:0,retained:after.player.facing,events:after.player.events.filter(event=>event.clip===action)})
 }
 await page.evaluate(()=>window.spriteforgeProof.place(5,112))
 await page.keyboard.down('ArrowLeft');await page.waitForTimeout(220)
 const blocked=await page.evaluate(()=>window.spriteforgeProof.sample())
 await page.keyboard.up('ArrowLeft')
 assert.ok(Math.abs(blocked.x-5)<.03);assert.equal(blocked.player.clip,'idle')
 assert.deepEqual(errors,[])
 const report={speed,projection,projectionOmitted:unprojected,expected,godot:g,phaser:{rows,actions,blockedX:blocked.x,blockedAnimation:blocked.player.clip}}
 await writeFile(join(out,'eight-direction-runtime.json'),JSON.stringify(report,null,2)+'\n')
 console.log('Phaser projected native movement',JSON.stringify(report.phaser))
}finally{
 await app.close();await browser?.close();await stopServer?.();await rm(work,{recursive:true,force:true,maxRetries:5,retryDelay:100})
}
