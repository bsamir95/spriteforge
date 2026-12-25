import assert from 'node:assert/strict'
import { studio } from '../sdk.js'
import { readFile,writeFile,mkdir,mkdtemp,rm } from 'node:fs/promises'
import { join,resolve,dirname } from 'node:path'
import { tmpdir } from 'node:os'
import { spawn,spawnSync } from 'node:child_process'
import { unzipSync } from 'fflate'
import { chromium } from 'playwright'
import { watchProofServer } from './scene-proof-cleanup.js'
const output=resolve(process.argv[2]??'output/scene-terrain-collision-runtime')
const work=await mkdtemp(join(tmpdir(),'sf-terrain-collision-runtime-'))
await mkdir(output,{recursive:true})
const app=studio({database:':memory:'}),run=async(...args)=>(await app.call(...args)).result
let browser,stopServer
try{
 // Reuse the original art pilot, not a new cosmetic generator.
 const {assetId}=await run('image.import',{name:'Native east-west bridge',png:(await readFile('sample/asset-production-pro/pilot21-bridge/bridge.png')).toString('base64')})
 const grid=['11011','11011','11011','11011']
 const {assetId:mapId}=await run('tileset.save',{name:'Barrier and bridge',grid,seed:81})
 const scene={mapId,spawn:[0,1],blocked:[[4,0]],terrainCollision:{blockedClass:'0',passable:[[2,1]]},props:[{assetId,x:80,y:65,anchor:[50,38]}]}
 const {assetId:sceneId}=await run('scene.stage.save',{scene})
 const preview=await run('scene.stage.preview',{assetId:sceneId})
 const expected=[[2,0],[4,0],[2,2],[2,3]]
 assert.deepEqual(preview.effectiveBlocked,expected)
 await writeFile(join(output,'preview.png'),Buffer.from(preview.data,'base64'))
 for(const target of ['godot','phaser']){
  const bytes=Buffer.from((await run('scene.stage.export',{assetId:sceneId,target})).data,'base64')
  await writeFile(join(output,target+'.zip'),bytes)
  const root=join(work,target),files=unzipSync(bytes)
  const manifest=JSON.parse(Buffer.from(files[(target==='phaser'?'assets/':'')+'scene.json']))
  assert.deepEqual(manifest.blocked,expected)
  for(const [name,bytes] of Object.entries(files)){
   await mkdir(dirname(join(root,name)),{recursive:true})
   await writeFile(join(root,name),bytes)
  }
 }
 const godotRoot=join(work,'godot'),env={...process.env,XDG_DATA_HOME:godotRoot,XDG_CACHE_HOME:godotRoot,XDG_CONFIG_HOME:godotRoot}
 const godot=process.env.GODOT||'godot'
 const invoke=args=>{
  const r=spawnSync(godot,['--headless','--audio-driver','Dummy','--path',godotRoot,...args],{env,encoding:'utf8',timeout:90000,maxBuffer:10_000_000})
  assert.equal(r.status,0,r.error?.message??r.stdout+'\n'+r.stderr)
  return r.stdout+'\n'+r.stderr
 }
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
    if scene.spawn != Vector2(16,48):
        return fail("Incorrect runtime spawn")
    var east = await scene.step(scene.spawn, Vector2.RIGHT, 67)
    if east.x < 100.0 or absf(east.y) > 0.01 or not scene.collisions.is_empty():
        return fail("Eastbound crossing failed " + str(east))
    var west = await scene.step(Vector2(144,48), Vector2.LEFT,67)
    if west.x > -100.0 or absf(west.y) > 0.01 or not scene.collisions.is_empty():
        return fail("Westbound crossing failed " + str(west))
    var bank = await scene.step(Vector2(16,16), Vector2.RIGHT,67)
    if absf(bank.x - 43.0) > 1.1 or scene.collisions.is_empty():
        return fail("Closed water cell did not stop the player " + str(bank))
    print("PASS: Godot CharacterBody2D east ",east.x," west ",west.x," blocked water ",bank.x)
    quit(0)
`
 // Separate verifier only. Exported scene-main.gd remains byte-for-byte untouched.
 await writeFile(join(godotRoot,'collision-proof.gd'),harness)
 const godotLog=invoke(['--script','res://collision-proof.gd'])
 assert.match(godotLog,/PASS: Godot CharacterBody2D east/)
 await writeFile(join(output,'godot.txt'),importLog+'\n'+godotLog)
 const phaserRoot=join(work,'phaser')
 const server=spawn(process.execPath,['serve.mjs'],{cwd:phaserRoot,env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']})
 stopServer=watchProofServer(server)
 const address=await new Promise((done,fail)=>{
  const timeout=setTimeout(()=>fail(Error('Phaser server timeout')),10000)
  server.once('error',e=>{clearTimeout(timeout);fail(e)})
  server.once('exit',code=>{clearTimeout(timeout);fail(Error('Phaser server quit '+code))})
  server.stdout.once('data',data=>{clearTimeout(timeout);done(String(data).trim())})
 })
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined,args:['--no-sandbox']})
 const page=await browser.newPage({viewport:{width:800,height:640}}),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto(address+'?proof=1')
 await page.waitForFunction(()=>window.spriteforgeProof||document.querySelector('#status')?.dataset.state==='error')
 assert.equal(await page.locator('#status').getAttribute('data-state'),'ready')
 const state=()=>page.evaluate(()=>window.spriteforgeProof.sample())
 const place=(x,y)=>page.evaluate(([x,y])=>window.spriteforgeProof.place(x,y),[x,y])
 const move=async(key,milliseconds)=>{
  await page.locator('canvas').focus();await page.keyboard.down(key);await page.waitForTimeout(milliseconds);await page.keyboard.up(key);await page.waitForTimeout(70);return state()
 }
 const first=await state()
 assert.equal(first.version,'4.0.0');assert.deepEqual([first.x,first.y],[16,48]);assert.ok(first.tilemap&&first.physics)
 assert.deepEqual(first.blocks.map(({x,y})=>[x/32,y/32]),expected)
 const east=await move('ArrowRight',1150);assert.ok(east.x>116&&Math.abs(east.y-48)<1);assert.equal(east.contacts.length,0)
 await page.screenshot({path:join(output,'phaser-east.png')})
 await place(144,48)
 const west=await move('ArrowLeft',1150);assert.ok(west.x<44&&Math.abs(west.y-48)<1);assert.equal(west.contacts.length,0)
 await place(16,16)
 const bank=await move('ArrowRight',1150);assert.ok(Math.abs(bank.x-59)<1.1);assert.ok(bank.contacts.includes('tile-0'))
 await page.screenshot({path:join(output,'phaser-water-blocked.png')})
 assert.deepEqual(errors,[])
 const report={grid,sceneRule:scene.terrainCollision,manualBlocked:scene.blocked,manifestBlocked:expected,godot:godotLog.match(/PASS: Godot CharacterBody2D east.*/)[0],phaser:{version:first.version,east:[east.x,east.y],west:[west.x,west.y],bank:[bank.x,bank.y],bankContacts:bank.contacts}}
 await writeFile(join(output,'report.json'),JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify(report))
}finally{app.close();await browser?.close();await stopServer?.();await rm(work,{recursive:true,force:true,maxRetries:5})}
