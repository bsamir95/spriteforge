// Independent actual Godot+Phaser runtime smoke for opt-in Run, four and eight authored facings.
// GODOT=godot CHROMIUM=/tmp/chromium node tests/fixtures/scene-cardinal-run-engine.mjs
import assert from 'node:assert/strict'
import {spawn,spawnSync} from 'node:child_process'
import {mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {dirname,join} from 'node:path'
import {createInterface} from 'node:readline'
import {unzipSync} from 'fflate'
import {chromium} from 'playwright'
import {studio} from '../../sdk.js'
import {makeSceneDemo} from '../../scripts/fixtures/scene-editor/demo.js'
import {makeRunActor} from './scene-cardinal-run-actor.mjs'
import {watchProofServer} from '../../scripts/scene-proof-cleanup.js'

const work=await mkdtemp(join(tmpdir(),'sf-linked-run-'))
let browser
try {
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']})
 for(const count of (process.env.SF_RUN_COUNTS?.split(',').map(Number)??[4,8])){
  const app=studio({database:':memory:'})
  let stopServer,page
  try{
   const {call,scene}=await makeSceneDemo(app),{assetId}=await makeRunActor(call,count,3)
   const directions=count===4?['right','down','left','up']:['right','down-right']
   const keys=count===4?[['ArrowRight'],['ArrowDown'],['ArrowLeft'],['ArrowUp']]:[['ArrowRight'],['ArrowDown','ArrowRight']]
   const vecs=count===4?[[1,0],[0,1],[-1,0],[0,-1]]:[[1,0],[1,1]]
   const draft={...scene,spawn:[4,3],player:{assetId,walkSpeed:6,runSpeed:12,anchorMode:'authored',...(count===8?{directionMode:'eight',walkProjectionY:.5}:{})}}
   const paths={}
   for(const target of ['godot','phaser']){
    const dir=paths[target]=join(work,count+'-'+target)
    const f=unzipSync(Buffer.from((await call('scene.stage.export',{scene:draft,target})).data,'base64'))
    for(const [name,bytes] of Object.entries(f)){
     const p=join(dir,name);await mkdir(dirname(p),{recursive:true});await writeFile(p,bytes)
    }
   }
   const expected=(i,s)=>vecs[i].map((v,j)=>v/Math.hypot(...vecs[i])*s*(count===8&&j===1?.5:1))
   if(process.env.SF_RUN_PHASER_ONLY!=='1'){
   const gdir=paths.godot, script=`extends SceneTree
func _initialize() -> void:
    run.call_deferred()
func shift(pressed: bool) -> void:
    var key := InputEventKey.new()
    key.physical_keycode = KEY_SHIFT
    key.pressed = pressed
    Input.parse_input_event(key)
func run() -> void:
    var stage = load("res://scene-main.tscn").instantiate()
    root.add_child(stage)
    await process_frame
    stage.test_mode = true
    var rows := []
    for direction: Vector2 in [${vecs.map(([x,y])=>'Vector2('+x+','+y+')').join(',')}]:
        stage.test_direction = Vector2.ZERO
        shift(false)
        await physics_frame
        stage.player.position = Vector2(144,112)
        await physics_frame
        var initial: Vector2 = stage.player.position
        stage.test_direction = direction
        for i in range(60):
            await physics_frame
        var walk: Vector2 = stage.player.position - initial
        var before: Vector2 = stage.player.position
        var walking: String = String(stage.player_sprite.animation)
        shift(true)
        var indices := {}
        for i in range(60):
            await physics_frame
            indices[stage.player_sprite.frame] = true
        var dist: Vector2 = stage.player.position - before
        var running: String = String(stage.player_sprite.animation)
        rows.append({"walk":[walk.x,walk.y],"walkClip":walking,"run":[dist.x,dist.y],"runClip":running,"frames":indices.keys(),"shift":Input.is_action_pressed(&"spriteforge_run"),"loop":stage.player_sprite.sprite_frames.get_animation_loop(stage.player_sprite.animation)})
        shift(false)
        stage.test_direction = Vector2.ZERO
        for i in range(3):
            await physics_frame
        rows[-1]["released"] = String(stage.player_sprite.animation)
    stage.player.position = Vector2(5,112)
    stage.test_direction = Vector2.LEFT
    shift(true)
    for i in range(20):
        await physics_frame
    print("RUN_PROOF ", JSON.stringify({"rows":rows,"blockedX":stage.player.position.x,"blockedClip":String(stage.player_sprite.animation)}))
    shift(false)
    quit()
`
   await writeFile(join(gdir,'run-proof.gd'),script)
   const godot=process.env.GODOT||'godot',genv={...process.env,XDG_DATA_HOME:gdir,XDG_CACHE_HOME:gdir,XDG_CONFIG_HOME:gdir}
   const runG=(args)=>spawnSync(godot,['--headless','--path',gdir,...args],{encoding:'utf8',timeout:120000,env:genv})
   const imp=runG(['--editor','--import','--quit'])
   assert.equal(imp.status,0,imp.stderr+'\n'+imp.stdout+'\n'+imp.error?.message)
   const ran=runG(['--fixed-fps','60','--script','res://run-proof.gd'])
   assert.equal(ran.status,0,ran.stderr+'\n'+ran.stdout)
   const result=JSON.parse(ran.stdout.split('\n').find(l=>l.startsWith('RUN_PROOF '))?.slice(10)??'null')
   assert.ok(result,ran.stderr+'\n'+ran.stdout)
   // Shift arrives on the next physics tick, so at most one walk tick may
   // be included in the measured 60-tick run displacement.
   for(const [i,r] of result.rows.entries()){
    assert.equal(r.shift,true);assert.equal(r.loop,true)
    assert.equal(r.walkClip,directions[i]+'_walk');assert.equal(r.runClip,directions[i]+'_run');assert.equal(r.released,directions[i]+'_idle')
    assert.ok(r.frames.includes(0)&&r.frames.includes(1)&&r.frames.includes(2))
    for(let j=0;j<2;j++){assert.ok(Math.abs(r.walk[j]-expected(i,6)[j])<.12,JSON.stringify(r));assert.ok(Math.abs(r.run[j]-expected(i,12)[j])<.25,JSON.stringify(r))}
   }
   assert.ok(Math.abs(result.blockedX-5)<.05);assert.equal(result.blockedClip,'left_idle')
   console.log('Godot',count,JSON.stringify(result))
   }
   const child=spawn(process.execPath,['serve.mjs'],{cwd:paths.phaser,env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']})
   stopServer=watchProofServer(child)
   const url=await new Promise((done,fail)=>{
    const timer=setTimeout(()=>fail(Error('server startup timeout')),15000)
    createInterface({input:child.stdout}).on('line',line=>{if(line.startsWith('http://127.0.0.1:')){clearTimeout(timer);done(line)}})
    child.on('error',fail)
   })
   page=await browser.newPage({viewport:{width:800,height:600}})
   const errors=[];page.on('pageerror',e=>errors.push(e.message))
   await page.goto(url+'?proof');await page.waitForFunction(()=>window.spriteforgeProof!==undefined)
   const waitClip=(facing,clip)=>page.waitForFunction(({facing,clip})=>{
    const p=window.spriteforgeProof.sample().player;return p.facing===facing&&p.clip===clip
   },{facing,clip})
   const rows=[]
   for(const [i,pressed] of keys.entries()){
    await page.evaluate(()=>window.spriteforgeProof.place(144,112));await page.waitForTimeout(50)
    for(const k of pressed)await page.keyboard.down(k)
    await waitClip(directions[i],'walk')
    const measure=(clip)=>page.evaluate(async(clip)=>{
     const api=window.spriteforgeProof,d=[],frames=new Set;let prev=api.sample(),wrap=false,last=prev.player.frame,transitions=[last]
     const started=performance.now(),end=started+12000,expectedCount=clip==='run'?3:2
     const fullOrder=()=>transitions.some((f,i)=>f===0 && transitions.slice(i,i+expectedCount+1).every((x,j)=>x===j%expectedCount) && transitions.length>=i+expectedCount+1)
     while(performance.now()<end && !(d.length>=15 && frames.size===expectedCount && wrap && fullOrder() && performance.now()-started>=900)){await new Promise(requestAnimationFrame);const cur=api.sample(),dx=cur.x-prev.x,dy=cur.y-prev.y
      if(Math.hypot(dx,dy)>1e-5)d.push([dx,dy]);frames.add(cur.player.frame);if(cur.player.frame<last)wrap=true;if(cur.player.frame!==last)transitions.push(cur.player.frame);last=cur.player.frame;prev=cur}
     return {velocity:d.sort((a,b)=>Math.hypot(...a)-Math.hypot(...b))[0].map(v=>v*60),frames:[...frames].sort(),wrap,fullOrder:fullOrder(),transitions}
    },clip)
    const walk=await measure('walk')
    await page.keyboard.down('Shift');await waitClip(directions[i],'run')
    const run=await measure('run')
    await page.keyboard.up('Shift');await waitClip(directions[i],'walk')
    for(const k of pressed)await page.keyboard.up(k)
    await waitClip(directions[i],'idle')
    for(let j=0;j<2;j++){assert.ok(Math.abs(walk.velocity[j]-expected(i,6)[j])<.05,JSON.stringify(walk));assert.ok(Math.abs(run.velocity[j]-expected(i,12)[j])<.05,JSON.stringify(run))}
    assert.deepEqual(run.frames,[0,1,2]);assert.ok(run.wrap&&run.fullOrder,JSON.stringify(run))
    rows.push({facing:directions[i],walk,run})
   }
   await page.evaluate(()=>window.spriteforgeProof.place(5,112));await page.keyboard.down('ArrowLeft');await page.keyboard.down('Shift')
   await page.waitForTimeout(250)
   const blocked=await page.evaluate(()=>window.spriteforgeProof.sample())
   await page.keyboard.up('ArrowLeft');await page.keyboard.up('Shift')
   assert.ok(Math.abs(blocked.x-5)<.05);assert.equal(blocked.player.clip,'idle')
   assert.deepEqual(errors,[])
   console.log('Phaser',count,JSON.stringify({rows,blockedX:blocked.x,blockedClip:blocked.player.clip}))
  }finally{await page?.close();await stopServer?.();await app.close()}
 }
 console.log('PASS actual Run runtime for requested direction counts and engines.')
}finally{await browser?.close();await rm(work,{recursive:true,force:true})}
