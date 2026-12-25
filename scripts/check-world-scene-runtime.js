import assert from 'node:assert/strict'
import {studio} from '../sdk.js'
import {worldExample} from '../core/terrain-world.js'
import {unzipSync} from 'fflate'
import {mkdirSync,writeFileSync,readFileSync} from 'node:fs'
import {spawnSync} from 'node:child_process'
import {resolve,join} from 'node:path'
import {createServer} from 'node:http'
import {chromium} from 'playwright'
const root=resolve(process.argv[2]??'output/world-scene-runtime')
mkdirSync(root,{recursive:true})
const app=studio({database:':memory:'}),call=async (...args)=>(await app.call(...args)).result
let browser,server
try {
 const reviewed=await app.call('terrain.world.preview',{recipe:worldExample}),world=reviewed.result
 const map=await call('terrain.world.save',{recipe:world.recipe,fingerprint:world.fingerprint,expectedVersion:reviewed.version,name:'Mixed world original'})
 const props=[]
 for(const [path,cell,name] of [
  ['sample/asset-production-pro/pilot12-undergrowth/meadow-tuft.png',[8,10],'Native meadow tuft'],
  ['sample/blank-asset-benchmark/wetland/cattail-reeds.png',[7,11],'Native cattail'],
 ]){const prop=await call('image.import',{png:readFileSync(path).toString('base64'),name})
  const [x,y]=world.metadata.anchors.find(n=>n.x===cell[0]&&n.y===cell[1]).pixel;props.push({assetId:prop.assetId,x,y})}
 const scene={mapId:map.assetId,worldGraph:{},spawn:[2,12],blocked:[],props}
 const image=await call('scene.stage.preview',{scene})
 writeFileSync(join(root,'scene-native.png'),Buffer.from(image.data,'base64'))
 const saved=await call('scene.stage.save',{scene,name:'Reviewed graph scene',expectedVersion:(await app.call('workspace.inspect')).version})
 const archive=await call('project.export_file',{assetIds:[saved.assetId]})
 writeFileSync(join(root,'scene.spriteforge'),Buffer.from(archive.data,'base64'))
 const sets={}
 for(const [target,motion] of [['godot',true],['phaser',false]]){
  const dir=join(root,target);mkdirSync(dir,{recursive:true})
  const out=await call('scene.stage.export',{scene:{...scene,worldGraph:{waterMotion:motion}},target})
  const files=unzipSync(Buffer.from(out.data,'base64'));sets[target]=files
  for(const [name,b] of Object.entries(files))writeFileSync(join(dir,name),b)
  writeFileSync(join(root,target+'.zip'),Buffer.from(out.data,'base64'))
 }
 const godot=join(root,'godot'),data=JSON.parse(Buffer.from(sets.godot['runtime.json']))
 // Independent headless probe loads the actual generated scene and asserts
 // the newly introduced spawn and overlay before the legacy verify mutates it.
 const probe=`extends SceneTree
func _initialize():
    call_deferred("run")
func fail(message: String):
    printerr(message)
    quit(1)
func run():
    var world = load("res://world.tscn").instantiate()
    root.add_child(world)
    await process_frame
    var data: Dictionary = JSON.parse_string(FileAccess.get_file_as_string("res://runtime.json"))
    var p: Array = data.nodes[int(data.startNode)].pixel
    if world.actor.position != Vector2(p[0],p[1]) or world.current != int(data.startNode):
        fail("Graph spawn mismatch")
        return
    var overlay := world.get_child(1) as Sprite2D
    if overlay == null or overlay.centered or overlay.position != Vector2.ZERO or overlay.texture_filter != CanvasItem.TEXTURE_FILTER_NEAREST:
        fail("Overlay placement mismatch")
        return
    var got := overlay.texture.get_image()
    var want := Image.new()
    want.load_png_from_buffer(FileAccess.get_file_as_bytes("res://scene-overlay.png"))
    got.convert(Image.FORMAT_RGBA8)
    want.convert(Image.FORMAT_RGBA8)
    if got.get_data() != want.get_data():
        fail("Overlay texture differs from native PNG")
        return
    print("GRAPH_SCENE_SPAWN_OVERLAY_PASS ", JSON.stringify({"spawn":[p[0],p[1]],"overlayWidth":got.get_width(),"overlayHeight":got.get_height()}))
    quit()
`
 writeFileSync(join(godot,'scene-probe.gd'),probe)
 const env={...process.env,XDG_DATA_HOME:join(root,'godot-data'),XDG_CACHE_HOME:join(root,'godot-cache')}
 const g=spawnSync(process.env.GODOT_BIN||'godot',['--headless','--path',godot,'--script','res://scene-probe.gd'],{encoding:'utf8',timeout:30000,env})
 assert.equal(g.status,0,g.stdout+'\n'+g.stderr);assert.match(g.stdout,/GRAPH_SCENE_SPAWN_OVERLAY_PASS/)
 const motion=spawnSync(process.env.GODOT_BIN||'godot',['--headless','--path',godot,'--','--verify-motion'],{encoding:'utf8',timeout:30000,env})
 assert.equal(motion.status,0,motion.stdout+'\n'+motion.stderr)
 assert.match(motion.stdout,/WORLD_MOTION_PASS/);assert.match(motion.stdout,/WORLD_ENGINE_PASS/)
 writeFileSync(join(root,'godot-proof.txt'),g.stdout+motion.stdout)
 const files=sets.phaser
 server=createServer((req,res)=>{
  const file=req.url==='/'?'index.html':req.url?.slice(1)
  if(!Object.hasOwn(files,file)){res.writeHead(404).end();return}
  res.setHeader('Content-Type',file.endsWith('.js')?'text/javascript':file.endsWith('.json')?'application/json':file.endsWith('.png')?'image/png':'text/html')
  res.end(Buffer.from(files[file]))
 })
 await new Promise(r=>server.listen(0,'127.0.0.1',r))
 browser=await chromium.launch({executablePath:process.env.SPRITEFORGE_BROWSER_PATH||undefined,args:['--no-sandbox']})
 const page=await browser.newPage({viewport:{width:760,height:650}})
 const errors=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('http://127.0.0.1:'+server.address().port);await page.waitForFunction(()=>window.worldReady===true)
 const state=await page.evaluate(()=>window.worldState()),start=data.nodes[data.startNode]
 assert.equal(state.idx,data.startNode);assert.deepEqual(state.position,start.pixel)
 // Canvas must show the separately loaded overlay at the actual native prop
 // pixels. Compare those opaque pixels to the original composed preview.
 const rendered=await page.evaluate(async()=>{
   const scene=new Image();scene.src='preview.png';await scene.decode()
   const layer=new Image();layer.src='scene-overlay.png';await layer.decode()
   const c=document.createElement('canvas');c.width=scene.width;c.height=scene.height
   const ctx=c.getContext('2d',{willReadFrequently:true})
   ctx.drawImage(scene,0,0);const expected=ctx.getImageData(0,0,c.width,c.height).data
   ctx.clearRect(0,0,c.width,c.height);ctx.drawImage(layer,0,0)
   const mask=ctx.getImageData(0,0,c.width,c.height).data
   const actual=document.querySelector('canvas:not([hidden])').getContext('2d',{willReadFrequently:true}).getImageData(0,0,c.width,c.height).data
   let checked=0,differences=0
   for(let i=0;i<mask.length;i+=4)if(mask[i+3]===255){checked++;if(expected.slice(i,i+4).some((v,j)=>v!==actual[i+j]))differences++}
   return {checked,differences}
 })
 assert.ok(rendered.checked>0);assert.equal(rendered.differences,0)
 await page.screenshot({path:join(root,'phaser-scene.png')})
 const route=(a,b)=>{const prev=new Map([[a,null]]),q=[a];for(let i=0;i<q.length;i++){let n=q[i];if(n===b){const path=[];while(n!==null){path.push(n);n=prev.get(n)}return path.reverse()}for(const e of data.edges){if(!e.includes(n))continue;const v=e.find(x=>x!==n);if(!prev.has(v)){prev.set(v,n);q.push(v)}}}return null}
 const key=(a,b)=>{let x=data.nodes[b].x-data.nodes[a].x,y=data.nodes[b].y-data.nodes[a].y;return x>0?'ArrowRight':x<0?'ArrowLeft':y>0?'ArrowDown':'ArrowUp'}
 const cross=data.crossings.find(c=>c.connection).connection,entrance=cross.nodes.find(n=>route(data.startNode,n))
 assert.ok(entrance!==undefined)
 const path=route(data.startNode,entrance);for(let i=1;i<path.length;i++){await page.keyboard.press(key(path[i-1],path[i]));assert.equal((await page.evaluate(()=>window.worldState())).idx,path[i])}
 await page.keyboard.press('b');assert.ok((await page.evaluate(()=>window.worldState())).bridge>=0)
 for(let i=1;i<cross.points.length;i++){await page.keyboard.press('ArrowRight');if(i===Math.floor(cross.points.length/2))await page.screenshot({path:join(root,'phaser-crossing.png')})}
 assert.equal((await page.evaluate(()=>window.worldState())).idx,cross.nodes.find(n=>n!==entrance))
 const summary=await page.evaluate(()=>window.verifyWorld())
 assert.ok(summary.connectedBridges&&summary.rampLinks&&summary.blockedPixels)
 assert.deepEqual(errors,[])
 writeFileSync(join(root,'report.json'),JSON.stringify({godotProbe:g.stdout.trim(),godotMotion:motion.stdout.trim(),phaser:{start:state,rendered,keyboardBridgeSteps:cross.points.length-1,...summary},sceneArchive:archive.selection},null,2)+'\n')
 console.log('GRAPH_SCENE_RUNTIME_PASS',JSON.stringify({overlayOpaquePixels:rendered.checked,graphEdges:data.edges.length,connectedBridges:summary.connectedBridges,keyboardBridgeSteps:cross.points.length-1}))
}finally{await browser?.close();if(server)await new Promise(r=>server.close(r));await app.close()}
