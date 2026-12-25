import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises'
import {join,resolve,dirname} from 'node:path'
import {tmpdir} from 'node:os'
import {spawn,spawnSync} from 'node:child_process'
import {unzipSync} from 'fflate'
import {chromium} from 'playwright'
import {watchProofServer} from '../../scripts/scene-proof-cleanup.js'
const out=resolve(process.argv[2]??'output/winter-pilot'),work=await mkdtemp(join(tmpdir(),'winter-runtime-'))
let browser,stopServer
try{
 for(const target of ['godot','phaser']){
  const files=unzipSync(await readFile(join(out,'winter-'+target+'.zip')))
  for(const [name,b]of Object.entries(files)){const p=join(work,target,name);await mkdir(dirname(p),{recursive:true});await writeFile(p,b)}
 }
 const godotRoot=join(work,'godot'),env={...process.env,XDG_DATA_HOME:godotRoot,XDG_CACHE_HOME:godotRoot,XDG_CONFIG_HOME:godotRoot}
 const invoke=args=>{const r=spawnSync(process.env.GODOT||'godot',['--headless','--audio-driver','Dummy','--path',godotRoot,...args],{env,encoding:'utf8',timeout:90000,maxBuffer:10_000_000});assert.equal(r.status,0,r.error?.message??r.stdout+'\n'+r.stderr);return r.stdout+'\n'+r.stderr}
 const importLog=invoke(['--editor','--import'])
 const harness=`extends SceneTree
func _initialize() -> void:
    call_deferred("proof")
func fail(message: String) -> void:
    push_error(message)
    quit(1)
func proof() -> void:
    var scene = load("res://scene-main.tscn").instantiate()
    root.add_child(scene)
    await process_frame
    scene.test_mode = true
    scene.set_process(false)
    if scene.live_props.size() != 1:
        return fail("Smoke animation missing")
    var smoke: Dictionary = scene.live_props[0]
    var pos: Vector2 = smoke.sprite.position
    var offset: Vector2 = smoke.sprite.offset
    if pos != Vector2(191,69) or offset != Vector2(-9,-54) or smoke.total != 1380:
        return fail("Incorrect anchor or timing " + str(pos) + " " + str(offset))
    smoke.time = 0.0
    var ids := {}
    for i in range(12):
        scene.live_prop_frame(smoke)
        if smoke.frame != i or smoke.sprite.position != pos or smoke.sprite.offset != offset:
            return fail("Smoke frame/anchor drift " + str(i))
        ids[smoke.sprite.texture.get_image().get_data().hex_encode()] = true
        scene.advance_live_props(115.0)
    if ids.size() != 12 or smoke.frame != 0:
        return fail("Smoke not distinct or loop failed")
    var before: Vector2 = scene.spawn
    var east = await scene.step(before, Vector2.RIGHT, 60)
    if east.x < 20.0 or absf(east.y) > 0.01:
        return fail("Player movement failed " + str(east))
    var house = await scene.step(Vector2(160,181), Vector2.UP, 120)
    if house.y > -15.0 or house.y < -34.0 or scene.collisions.is_empty():
        return fail("House collision failed " + str(house))
    print("WINTER PASS frames=12 anchor=",pos," movement=",east," house=",house)
    quit(0)
`
 await writeFile(join(godotRoot,'winter-proof.gd'),harness)
 const godotLog=invoke(['--script','res://winter-proof.gd']);assert.match(godotLog,/WINTER PASS/);await writeFile(join(out,'godot-runtime.txt'),importLog+'\n'+godotLog);console.log(godotLog)
 const server=spawn(process.execPath,['serve.mjs'],{cwd:join(work,'phaser'),env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']});stopServer=watchProofServer(server)
 const address=await new Promise((done,fail)=>{const t=setTimeout(()=>fail(Error('server timeout')),10000);server.once('error',e=>{clearTimeout(t);fail(e)});server.once('exit',c=>{clearTimeout(t);fail(Error('server exited '+c))});server.stdout.once('data',d=>{clearTimeout(t);done(String(d).trim())})})
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||'/usr/bin/chromium',args:['--no-sandbox']})
 const page=await browser.newPage({viewport:{width:1100,height:900}}),errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto(address+'?proof=1');await page.waitForFunction(()=>window.spriteforgeProof||document.querySelector('#status')?.dataset.state==='error');assert.equal(await page.locator('#status').getAttribute('data-state'),'ready')
 const sample=()=>page.evaluate(()=>window.spriteforgeProof.sample()),place=(x,y)=>page.evaluate(([x,y])=>window.spriteforgeProof.place(x,y),[x,y])
 const first=await sample();assert.equal(first.animations.length,1);const observed=new Set()
 for(let i=0;i<38;i++){const s=await sample(),a=s.animations[0];assert.deepEqual([a.x,a.y,a.anchor],[191,69,[9,54]]);observed.add(a.frame);await page.waitForTimeout(48)}
 assert.equal(observed.size,12)
 const move=async(key,ms)=>{await page.locator('canvas').focus();await page.keyboard.down(key);await page.waitForTimeout(ms);await page.keyboard.up(key);return sample()}
 const east=await move('ArrowRight',1100);assert.ok(east.x-first.x>18);assert.ok(Math.abs(east.y-first.y)<1)
 await place(160,181);const house=await move('ArrowUp',1800);assert.ok(house.y>147&&house.y<165);assert.ok(house.contacts.length)
 await page.screenshot({path:join(out,'phaser-winter-play.png')});assert.deepEqual(errors,[])
 const report={godot:godotLog.match(/WINTER PASS.*/)[0],phaser:{version:first.version,smokeFrames:observed.size,automaticPlayback:true,anchor:[191,69],spawn:[first.x,first.y],moved:[east.x,east.y],houseStopped:[house.x,house.y],contacts:house.contacts,errors}}
 await writeFile(join(out,'runtime.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report))
}finally{await browser?.close();await stopServer?.();await rm(work,{recursive:true,force:true,maxRetries:5})}
