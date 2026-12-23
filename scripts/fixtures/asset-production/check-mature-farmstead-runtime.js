import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises'
import {dirname,join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {spawn,spawnSync} from 'node:child_process'
import {unzipSync} from 'fflate'
import {chromium} from 'playwright'
import {decode,blit} from '../../../core/raster.js'
import {scenePhaserProjectFiles} from '../../../core/scene-phaser-project.js'
import {sceneGodotProjectFiles} from '../../../core/scene-godot-project.js'
import {tilesetGodotProjectFiles,godotEditableFilenames} from '../../../core/tileset-godot-project.js'
import {cleanupSceneProof,watchProofServer} from '../../scene-proof-cleanup.js'
const folder=resolve(process.argv[2]??'output/pilot14-farmstead')
const [g,p]=await Promise.all(['godot','phaser'].map(async target=>unzipSync(await readFile(join(folder,target+'.zip')))))
const json=b=>JSON.parse(Buffer.from(b)),manifest=json(g['scene.json']),map=json(g['map.json']),tiles=json(g['tileset.json'])
assert.deepEqual(json(p['assets/scene.json']),manifest)
assert.equal(manifest.terrainMode,'tilemap');assert.ok(manifest.pathOverlay)
const pfiles=Object.fromEntries(Object.entries(p).filter(([k])=>k.startsWith('assets/')).map(([k,v])=>[k.slice(7),v]))
const expected=scenePhaserProjectFiles({manifest,map,tileset:tiles,atlas:pfiles['atlas.png'],props:pfiles,playerFrames:pfiles,playerAudio:pfiles,pathOverlay:pfiles['path-overlay.png']})
for(const [k,v] of Object.entries(expected))assert.deepEqual(Buffer.from(p[k]),Buffer.from(v),k)
for(const [k,v] of Object.entries(sceneGodotProjectFiles({nativeTerrain:true,pathOverlay:true,animatedPlayer:Boolean(manifest.player),explicitPropAnchors:true,multiPropFootprints:true})))assert.deepEqual(Buffer.from(g[k]),Buffer.from(v),k)
const nativeResources=tilesetGodotProjectFiles(tiles,map);for(const k of godotEditableFilenames)assert.deepEqual(Buffer.from(g[k]),Buffer.from(nativeResources[k]),k)
const ground=blit(decode(Buffer.from(g['terrain.png'])),decode(Buffer.from(g['path-overlay.png'])),0,0)
const scene=decode(await readFile(join(folder,'c-mature-final.png')))
const boxes=manifest.props.reduce((n,p)=>n+(p.collisionFootprints?.length??(p.collision?1:0)),0)+(manifest.blocked?.length??0)
const temp=await mkdtemp(join(tmpdir(),'sf-hawthorn-runtime-')),godotDir=join(temp,'godot'),web=join(temp,'web')
const unpack=async(files,dir)=>{for(const [name,data] of Object.entries(files)){assert.ok(!name.startsWith('/')&&!name.split('/').includes('..'));const to=join(dir,name);await mkdir(dirname(to),{recursive:true});await writeFile(to,data)}}
let browser,stopServer
try{
 await unpack(g,godotDir);await unpack(expected,web)
 const godot=process.env.GODOT||'godot',env={...process.env,XDG_DATA_HOME:godotDir,XDG_CACHE_HOME:godotDir,XDG_CONFIG_HOME:godotDir}
 const base=['--headless','--audio-driver','Dummy','--path',godotDir]
 const run=args=>{const r=spawnSync(godot,[...base,...args],{env,encoding:'utf8',timeout:60000});assert.equal(r.status,0,r.stdout+'\n'+r.stderr);return r.stdout+'\n'+r.stderr}
 const imported=run(['--editor','--import'])
 // Use runtime node data and visible PNG alpha, not a screenshot of source art.
 await writeFile(join(godotDir,'verify-village.gd'),`extends SceneTree\nfunc _initialize() -> void:\n    check_scene.call_deferred()\nfunc check_scene() -> void:\n    var root = load("res://scene-main.tscn").instantiate()\n    get_root().add_child(root)\n    await process_frame\n    var terrain = root.get_node_or_null("Terrain") as TileMapLayer\n    var path = root.get_node_or_null("ContinuousPathOverlay") as Sprite2D\n    if terrain == null or terrain.get_used_cells().size() != ${map.cells.length} or path == null or root.props.size() != ${manifest.props.length} or root.blockers.size() != ${boxes+4} or not root.world.y_sort_enabled or path.get_index() >= root.world.get_index():\n        printerr("Village node/geometry mismatch"); quit(1); return\n    print("PASS Village native tiles ", terrain.get_used_cells().size(), "; props ", root.props.size(), "; blockers ", root.blockers.size(), "; separate path, Y-sort")\n    quit(0)\n`)
 const structural=run(['--script','res://verify-village.gd']);assert.match(structural,/PASS Village native tiles/)
 const physics=run(['--','--verify']);assert.match(physics,/PASS: active CharacterBody2D walks from spawn and stops against/)
 await writeFile(join(folder,"farmstead-godot.log"),imported+"\n"+structural+"\n"+physics)

 const server=spawn(process.execPath,['serve.mjs'],{cwd:web,env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']});stopServer=watchProofServer(server)
 const url=await new Promise((ok,no)=>{const timer=setTimeout(()=>no(Error('Server timeout')),6000);server.stdout.once('data',d=>{clearTimeout(timer);ok(d.toString().trim())})})
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']})
 const page=await browser.newPage({viewport:{width:900,height:650},deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(String(e)))
 await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());await page.goto(url+'?proof=1');await page.waitForFunction(()=>!!window.spriteforgeProof)
 const state=()=>page.evaluate(()=>window.spriteforgeProof.sample()),initial=await state()
 assert.ok(initial.tilemap&&initial.physics);assert.equal(initial.blocks.length,boxes)
 assert.deepEqual(initial.props,manifest.props.map(v=>({x:v.x,y:v.y,depth:v.y,origin:[v.anchor[0]/v.width,v.anchor[1]/v.height]})));assert.ok(initial.player,'actual animated actor absent')
 const ids=new Map(tiles.tiles.map(t=>[t.id,t.row*tiles.columns+t.col]));assert.deepEqual(initial.cells,map.cells.map(id=>ids.get(id)))
 const canvas=async()=>Buffer.from(await page.evaluate(()=>{const c=document.querySelector('canvas'),v=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let b='';for(let i=0;i<v.length;i+=32768)b+=String.fromCharCode(...v.subarray(i,i+32768));return btoa(b)}),'base64')
 await page.evaluate(()=>window.spriteforgeProof.terrainOnly(true));await page.waitForTimeout(100)
 assert.deepEqual(await canvas(),ground.data)
 await page.evaluate(()=>{window.spriteforgeProof.terrainOnly(false);window.spriteforgeProof.place(16,16,true)});await page.waitForTimeout(100)
 const runtime=await canvas();let sampled=0
 for(const prop of manifest.props){const art=decode(Buffer.from(g[prop.image]));let n=0;for(let y=0;y<art.h&&n<3;y++)for(let x=0;x<art.w&&n<3;x++){
  const u=prop.x-prop.anchor[0]+x,v=prop.y-prop.anchor[1]+y,i=(y*art.w+x)*4,j=(v*manifest.width+u)*4
  if(u<0||v<0||u>=manifest.width||v>=manifest.height||(u<70&&v<70)||art.data[i+3]!==255||!scene.data.subarray(j,j+4).equals(art.data.subarray(i,i+4)))continue
  assert.deepEqual(runtime.subarray(j,j+4),scene.data.subarray(j,j+4));sampled++;n++
 }}
 assert.ok(sampled>=manifest.props.length*2,'Too few actual visible world samples')
 // Player walks on the visual road and stops against the first building's actual footprint.
 const clear=(x,y,margin=6)=>x>margin&&y>margin&&x<manifest.width-margin&&y<manifest.height-margin&&initial.blocks.every(b=>x<b.x-margin||x>b.x+b.w+margin||y<b.y-margin||y>b.y+b.h+margin)
 const box=initial.blocks.find(b=>b.key.startsWith('prop-')&&clear(b.x+b.w/2,b.y+b.h+14)&&clear(b.x+b.w/2,b.y+b.h+25))
 assert.ok(box,'No reachable native prop footprint found')
 const startX=box.x+box.w/2,startY=box.y+box.h+25
 await page.evaluate(([x,y])=>window.spriteforgeProof.place(x,y,false),[startX,startY]);await page.locator('canvas').focus();await page.keyboard.down('ArrowUp');await page.waitForTimeout(650);await page.keyboard.up('ArrowUp');await page.waitForTimeout(80)
 const stop=await state();assert.ok(Math.abs(stop.y-(box.y+box.h+5))<2,JSON.stringify(stop));assert.equal(stop.depth,stop.y);assert.ok(stop.contacts.includes(box.key))
 await page.evaluate(([x,y])=>window.spriteforgeProof.place(x,y,true),manifest.spawn)
 await page.waitForTimeout(80)
 assert.deepEqual(errors,[]);await page.screenshot({path:join(folder,'farmstead-phaser-runtime.png')})
 await writeFile(join(folder,'farmstead-godot.log'),imported+'\n'+structural+'\n'+physics)
 const report={nativeTiles:map.cells.length,props:manifest.props.length,footprints:boxes,godotNative:true,godotPhysics:physics.split('\n').filter(l=>l.startsWith('PASS:')),animatedActor:true,phaserFramebufferPixels:ground.w*ground.h,phaserVisiblePropSamples:sampled,actualCollisionStop:stop.y}
 await writeFile(join(folder,'farmstead-runtime-proof.json'),JSON.stringify(report,null,2)+'\n');console.log(report)
}finally{await cleanupSceneProof({browser,stopServer,work:temp})}
