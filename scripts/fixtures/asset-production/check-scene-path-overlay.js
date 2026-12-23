// Pilot11 independent native engine acceptance, not production adapter code.
// Repeatable from final repo: node scripts/fixtures/asset-production/check-scene-path-overlay.js [output-dir]
// Optional --sdk-only skips local binaries but never claims an engine verification.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises'
import {dirname,join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {createHash} from 'node:crypto'
import {spawn,spawnSync} from 'node:child_process'
import {unzipSync} from 'fflate'
import {chromium} from 'playwright'
import {studio} from '../../../sdk.js'
import {decode,png} from '../../../core/raster.js'
import {watchProofServer,cleanupSceneProof} from '../../scene-proof-cleanup.js'

const out=resolve(process.argv[2]??'output/pilot11-overlay-qa')
const sample='sample/asset-production-pro/pilot10-quiet-materials'
const bytes=s=>Buffer.from(s,'base64'),sha=b=>createHash('sha256').update(b).digest('hex')
const json=b=>JSON.parse(Buffer.from(b).toString('utf8'))
const filename='path-overlay.png'
const fixture={
  width:640,height:448,
  props:[
    {archive:'sample/foliage-pro/alder.sfasset.zip',x:292,y:206,collision:{width:12,height:10}},
    {archive:'sample/asset-production-pro/pilot3/slate.sfasset.zip',x:426,y:166,collisionFootprints:[{dx:-8,dy:0,width:16,height:10},{dx:8,dy:0,width:16,height:10}]},
  ],
  spawn:[1,10],blocked:[[13,2],[5,10]]
}
// Independent oracle, straight RGBA alpha compositor over the opaque game grid.
// Tests native path alpha binary; sprite shadows may be translucent.
function overlay(dst,src,left=0,top=0){
 for(let y=0;y<src.h;y++)for(let x=0;x<src.w;x++){
  const X=left+x,Y=top+y
  if(X<0||X>=dst.w||Y<0||Y>=dst.h)continue
  const i=(y*src.w+x)*4,j=(Y*dst.w+X)*4,a=src.data[i+3]
  if(!a)continue
  for(let k=0;k<3;k++)dst.data[j+k]=Math.round((src.data[i+k]*a+dst.data[j+k]*(255-a))/255)
  dst.data[j+3]=255
 }
 return dst
}
const copy=r=>({...r,data:Buffer.from(r.data)})
const projectZip=async files=>{
 const path=await mkdtemp(join(tmpdir(),'pilot11-engine-overlay-'))
 for(const [name,data] of Object.entries(files)){
  assert.ok(!name.startsWith('/')&&!name.split('/').includes('..'),name)
  await mkdir(dirname(join(path,name)),{recursive:true});await writeFile(join(path,name),data)
 }
 return path
}
async function makeFixture(){
 const app=studio({database:':memory:'})
 try{
  const projectId=(await app.call('project.create',{name:'Overlay independent native QA'})).result.id
  const run=(tool,args={})=>app.call(tool,{projectId,...args})
  const go=async(tool,args={})=>(await run(tool,args)).result
  // Original authored terrain, not external bitmap. Project deliberately unlocked
  // so original previous-prop archives keep their complete native palette.
  const art=json(await readFile(join(sample,'quiet-material-proof.json')))
  await go('style.update',{patch:{name:'Quiet woodland native QA',palette:art.palette,locked:false,tileSize:32,pixelScale:1,worldScale:32}})
  const read=async stem=>(await readFile(join(sample,stem+'.png'))).toString('base64')
  const baseTiles={foregroundPng:await read('quiet-track-a'),backgroundPng:await read('quiet-meadow-a')}
  const grid=Array.from({length:14},(_,y)=>Array.from({length:20},(_,x)=>y>=1&&y<=2&&x>=1&&x<=3?'1':'0').join(''))
  const map=await go('tileset.save',{baseTiles:{...baseTiles,variants:true},grid,name:'Native atlas base'})
  const nativeBefore=await go('tileset.preview',{assetId:map.assetId})
  const recipe=json(await readFile(join(sample,'route.json')))
  const path=await go('terrain.path.save',{recipe,baseTiles:{...baseTiles,
   foregroundVariantPngs:await Promise.all(['quiet-track-b','quiet-track-c'].map(read)),
   backgroundVariantPngs:await Promise.all(['quiet-meadow-b','quiet-meadow-c'].map(read))},name:'Continuous curved overlay'})
  const pathId=path.assetId??path.asset.id
  const inspected=await go('asset.inspect',{assetId:pathId})
  const pathLayer=inspected.asset.layers.find(l=>l.name==='Continuous path')
  assert.ok(pathLayer)
  const pinnedPath=unzipSync(bytes((await go('terrain.path.export',{assetId:pathId})).data))
  const directLayer=bytes((await go('render.preview',{assetId:pathId,layerId:pathLayer.id})).data)
  assert.deepEqual(directLayer,Buffer.from(pinnedPath['path.png']))
  const previewAssets=[]
  for(const spec of fixture.props){
   const archive=await readFile(spec.archive)
   const pre=await run('editable_asset.preview',{data:archive.toString('base64')})
   const p=await go('editable_asset.restore',{data:archive.toString('base64'),fingerprint:pre.result.fingerprint,expectedVersion:pre.version})
   const inspect=(await go('asset.inspect',{assetId:p.assetId})).asset
   const [px,py]=inspect.pivot.map((v,i)=>Math.round(v*[inspect.width,inspect.height][i]))
   previewAssets.push({assetId:p.assetId,anchor:[px,py],x:spec.x,y:spec.y,collision:spec.collision,collisionFootprints:spec.collisionFootprints,
    art:decode(bytes(pre.result.data))})
  }
  const props=previewAssets.map(({art,collision,collisionFootprints,...p})=>({...p,...(collision?{collision}:{}),...(collisionFootprints?{collisionFootprints}:{})}))
  const scene={mapId:map.assetId,spawn:fixture.spawn,blocked:fixture.blocked,props}
  const pathOverlay={assetId:pathId,layerId:pathLayer.id}
  const withPath={...scene,pathOverlay}
  const baseExport={}
  for(const target of ['godot','phaser'])baseExport[target]=unzipSync(bytes((await go('scene.stage.export',{scene,target})).data))
  const initialVersion=(await run('workspace.inspect')).version
  const first=await run('scene.stage.preview',{scene:withPath})
  assert.equal(first.version,initialVersion)
  assert.deepEqual(first.result.scene,withPath)
  const saved=await run('scene.stage.save',{scene:withPath,expectedVersion:initialVersion,name:'Native curved route + original props'})
  assert.equal(saved.version,initialVersion+1)
  const stageId=saved.result.assetId
  const stage=(await go('asset.inspect',{assetId:stageId})).asset
  assert.ok(stage.references.includes(pathId))
  assert.deepEqual(stage.sceneStage,withPath)
  assert.equal((await go('scene.stage.preview',{assetId:stageId})).data,first.result.data)
  const portable=await go('project.export_file')
  const imported=(await app.call('project.import_file',{data:portable.data})).result.id
  assert.equal((await app.call('scene.stage.preview',{projectId:imported,assetId:stageId})).result.data,first.result.data)
  const nativeAfter=await go('tileset.preview',{assetId:map.assetId})
  for(const field of ['data','atlasData','map','tileset'])assert.deepEqual(nativeAfter[field],nativeBefore[field],field+' altered by overlay')
  const expectedGround=overlay(decode(bytes(nativeAfter.data)),decode(directLayer))
  const expectedScene=copy(expectedGround)
  for(const p of [...previewAssets].sort((a,b)=>a.y-b.y))overlay(expectedScene,p.art,p.x-p.anchor[0],p.y-p.anchor[1])
  assert.deepEqual(decode(bytes(first.result.data)).data,expectedScene.data,'SDK preview exact independent compositing')
  const baseGround=decode(bytes(nativeAfter.data)),pathImage=decode(directLayer)
  let changed=0,opaque=0,behindProps=0
  for(let i=0;i<expectedGround.data.length;i+=4){
   const alpha=pathImage.data[i+3];assert.ok(alpha===0||alpha===255)
   if(alpha){opaque++;assert.deepEqual([...expectedGround.data.subarray(i,i+4)],[...pathImage.data.subarray(i,i+4)])}
   else assert.deepEqual([...expectedGround.data.subarray(i,i+4)],[...baseGround.data.subarray(i,i+4)])
   if(!expectedGround.data.subarray(i,i+4).equals(baseGround.data.subarray(i,i+4)))changed++
   if(alpha&&!expectedScene.data.subarray(i,i+4).equals(expectedGround.data.subarray(i,i+4)))behindProps++
  }
  assert.ok(opaque>10000&&changed>10000&&behindProps>25,{opaque,changed,behindProps})
  const bundles={}
  let manifest
  const expectedBeforeVersion=(await run('workspace.inspect')).version
  for(const target of ['godot','phaser']){
   const r=await go('scene.stage.export',{assetId:stageId,target})
   assert.equal(r.terrainMode,'tilemap')
   assert.equal((await app.call('scene.stage.export',{projectId:imported,assetId:stageId,target})).result.data,r.data,'portable archive deterministic export')
   const files=bundles[target]=unzipSync(bytes(r.data))
   const prefix=target==='phaser'?'assets/':''
   const current=json(files[prefix+'scene.json']),prior=json(baseExport[target][prefix+'scene.json'])
   const {pathOverlay:overlayManifest,...withoutPath}=current
   assert.deepEqual(withoutPath,prior,'Manifest placement/spawn/collision/base terrain identity')
   assert.deepEqual(overlayManifest,{image:filename,width:fixture.width,height:fixture.height,sha256:sha(directLayer)})
   assert.deepEqual(Buffer.from(files[prefix+filename]),directLayer)
   for(const entry of ['map.json','tileset.json','atlas.png',...current.props.map(p=>p.image)])
    assert.deepEqual(files[prefix+entry],baseExport[target][prefix+entry],entry+' changed')
   if(target==='godot'){
    for(const entry of ['terrain.png','terrain-editable.tscn','terrain-editable.tres'])
      assert.deepEqual(files[entry],baseExport[target][entry],entry+' changed')
    assert.deepEqual(Buffer.from(files['preview.png']),bytes(first.result.data))
   }else assert.ok(!files['assets/terrain.png']&&!files['terrain.png'],'Phaser must retain Tilemap, not flattened ground')
   if(manifest)assert.deepEqual(current,manifest);else manifest=current
   await writeFile(join(out,'native-path-'+target+'.zip'),bytes(r.data))
  }
  assert.equal((await run('workspace.inspect')).version,expectedBeforeVersion)
  await writeFile(join(out,'overlay-ground.png'),png(expectedGround))
  await writeFile(join(out,'overlay-scene.png'),bytes(first.result.data))
  await writeFile(join(out,'base-ground.png'),png(baseGround))
  await writeFile(join(out,'native-path.png'),directLayer)
  const report={sdkPixels:fixture.width*fixture.height,visiblePathPixels:opaque,changedPixels:changed,pathPixelsCoveredByProps:behindProps,
    nativeAtlas:sha(Buffer.from(bundles.godot['atlas.png'])),overlay:sha(directLayer),preview:sha(bytes(first.result.data)),portableReopenExact:true}
  console.log('PASS SDK/native atlas + exact overlay/layer/props/original manifest + portable replay',JSON.stringify(report))
  return {bundles,baseExport,expectedGround,expectedScene,baseGround,pathImage,manifest,report}
 }finally{app.close()}
}

const godotScript=`extends SceneTree

func _initialize() -> void:
    check_scene.call_deferred()

func require_ok(ok: bool, label: String) -> bool:
    if not ok:
        printerr("Native path QA: " + label)
        quit(1)
    return ok

func check_scene() -> void:
    var packed := load("res://scene-main.tscn") as PackedScene
    if not require_ok(packed != null, "native scene failed to load"): return
    var root := packed.instantiate()
    get_root().add_child(root)
    await process_frame
    var terrain := root.get_node_or_null("Terrain") as TileMapLayer
    var path_node := root.get_node_or_null("ContinuousPathOverlay") as Sprite2D
    if not require_ok(terrain != null and terrain.get_used_cells().size() == 280, "editable TileMapLayer lost"): return
    if not require_ok(path_node != null and path_node.texture != null, "missing separate actual path Sprite2D"): return
    if not require_ok(path_node.get_parent() == root and root.world.get_parent() == root, "overlay must be outside Y-sort world"): return
    if not require_ok(terrain.get_index() < path_node.get_index() and path_node.get_index() < root.world.get_index(), "path layering changed"): return
    if not require_ok(path_node.position == Vector2.ZERO and not path_node.centered and path_node.offset == Vector2.ZERO and path_node.scale == Vector2.ONE, "not native unscaled zero-origin overlay"): return
    var actual := path_node.texture.get_image()
    var expected := Image.new()
    if not require_ok(expected.load_png_from_buffer(FileAccess.get_file_as_bytes("res://path-overlay.png")) == OK, "bad path PNG"): return
    actual.convert(Image.FORMAT_RGBA8)
    expected.convert(Image.FORMAT_RGBA8)
    if not require_ok(actual.get_size() == Vector2i(640, 448), "runtime texture dimensions differ"): return
    # Godot importer can repair RGB in fully transparent border pixels;
    # ensure all alpha and visible RGBA are exact, ignore only invisible RGB.
    var ap := actual.get_data()
    var ep := expected.get_data()
    var invisible_rgb := 0
    var opaque := 0
    for i in range(0, ap.size(), 4):
        if not require_ok(ap[i+3] == ep[i+3], "runtime alpha differs"): return
        if ep[i+3] > 0:
            opaque += 1
            if not require_ok(ap[i] == ep[i] and ap[i+1] == ep[i+1] and ap[i+2] == ep[i+2], "runtime visible RGB differs"): return
        elif ap[i] != ep[i] or ap[i+1] != ep[i+1] or ap[i+2] != ep[i+2]:
            invisible_rgb += 1
    if not require_ok(opaque == 42398, "runtime opaque area changed"): return
    print("Godot import: ", opaque, " visible native path pixels exact; ", invisible_rgb, " transparent hidden RGB repairs")
    if not require_ok(root.world.y_sort_enabled and root.props.size() == 2 and root.player.get_parent() == root.world, "prop/player Y-sort changed"): return
    if not require_ok(root.blockers.size() == 9 and root.spawn == Vector2(48,336), "collision/spawn changed or path blocks actor"): return
    if not require_ok(path_node.get_child_count() == 0 and root.player.position.is_equal_approx(root.spawn), "overlay has collision children or moved spawn"): return
    print("PASS Godot active separate native path Sprite2D, 286720 alpha pixels and 42398 visible texture pixels, 280 native tiles, exact 2 prop Y-sort, 9 existing blockers incl 4 boundaries, spawn unchanged")
    quit(0)
`

function runGodot(work,args,ok=true){
 const env={...process.env,XDG_DATA_HOME:work,XDG_CACHE_HOME:work,XDG_CONFIG_HOME:work}
 const result=spawnSync(process.env.GODOT||'godot',['--headless','--audio-driver','Dummy','--path',work,...args],{env,encoding:'utf8',timeout:60000})
 assert.ok(!result.error,result.error?.message)
 if(ok)assert.equal(result.status,0,result.stdout+'\n'+result.stderr)
 else assert.notEqual(result.status,0,'Tampered path overlay was accepted: '+result.stdout+'\n'+result.stderr)
 return result.stdout+'\n'+result.stderr
}
async function godotProof(bundle){
 const work=await projectZip(bundle)
 const tampered=await projectZip({...bundle,[filename]:bundle['prop-0.png']})
 try{
  await writeFile(join(work,'qa-path.gd'),godotScript)
  runGodot(work,['--editor','--import'])
  const check=runGodot(work,['--script','res://qa-path.gd'])
  assert.match(check,/PASS Godot active separate native path/)
  console.log(check.trim())
  const movement=runGodot(work,['--','--verify'])
  assert.match(movement,/PASS: active CharacterBody2D walks from spawn/)
  assert.match(movement,/native editable Terrain TileMapLayer/)
  console.log(movement.trim())
  runGodot(tampered,['--editor','--import'])
  const rejected=runGodot(tampered,['--quit-after','30'],false)
  assert.match(rejected,/path|overlay/i)
  const bad=json(bundle['scene.json']);bad.pathOverlay.width=32
  await writeFile(join(work,'scene.json'),JSON.stringify(bad))
  const malformed=runGodot(work,['--quit-after','30'],false)
  assert.match(malformed,/path|overlay/i)
  console.log('PASS Godot rejects foreign-size overlay PNG and malformed manifest dimensions')
  await writeFile(join(out,'godot-runtime-proof.log'),check+'\n'+movement+'\n'+rejected+'\n'+malformed)
 }finally{await Promise.all([rm(work,{recursive:true,force:true}),rm(tampered,{recursive:true,force:true})])}
}
async function phaserProof(d){
 const work=await projectZip(d.bundles.phaser)
 let browser,stopServer
 try{
  const server=spawn(process.execPath,['serve.mjs'],{cwd:work,env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']})
  stopServer=watchProofServer(server)
  const url=await new Promise((ok,no)=>{const timeout=setTimeout(()=>no(Error('Server timeout')),6000);server.stdout.once('data',data=>{clearTimeout(timeout);ok(data.toString().trim())})})
  browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']})
  const page=await browser.newPage({viewport:{width:800,height:575},deviceScaleFactor:1})
  const errors=[];page.on('pageerror',e=>errors.push(String(e)))
  await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
  await page.goto(url+'?proof=1')
  await page.waitForFunction(()=>!!window.spriteforgeProof)
  const state=()=>page.evaluate(()=>window.spriteforgeProof.sample())
  const initial=await state()
  assert.ok(initial.tilemap&&initial.physics)
  assert.deepEqual([initial.x,initial.y],d.manifest.spawn.map(v=>v*32+16))
  assert.deepEqual(initial.props,d.manifest.props.map(p=>({x:p.x,y:p.y,depth:p.y,origin:[p.anchor[0]/p.width,p.anchor[1]/p.height]})))
  assert.equal(initial.blocks.length,5)
  const tilemap=json(d.bundles.phaser['assets/map.json']),atlas=json(d.bundles.phaser['assets/tileset.json'])
  const ids=new Map(atlas.tiles.map(t=>[t.id,t.row*atlas.columns+t.col]))
  assert.deepEqual(initial.cells,tilemap.cells.map(id=>ids.get(id)))
  // Entire actual game canvas (not source screenshot). Browser Canvas with
  // true native terrain Tilemap + overlay, all props/actor hidden only for sampling.
  await page.evaluate(()=>window.spriteforgeProof.terrainOnly(true))
  await page.waitForTimeout(100)
  const canvasData=async()=>Buffer.from(await page.evaluate(()=>{
   const c=document.querySelector('canvas'),rgba=c.getContext('2d').getImageData(0,0,c.width,c.height).data
   let binary='';for(let i=0;i<rgba.length;i+=32768)binary+=String.fromCharCode(...rgba.subarray(i,i+32768))
   return btoa(binary)
  }),'base64')
  const observed=await canvasData()
  assert.deepEqual(observed,d.expectedGround.data,'Phaser native tilemap + path compositing pixel parity')
  // Actual prop over path: compare native opaque prop pixels overlapping
  // the path independently, not just props on plain ground.
  await page.evaluate(()=>{window.spriteforgeProof.terrainOnly(false);window.spriteforgeProof.place(24,24,true)})
  await page.waitForTimeout(90)
  const samples=[]
  for(const p of d.manifest.props){
   const art=decode(Buffer.from(d.bundles.godot[p.image]))
   const left=p.x-p.anchor[0],top=p.y-p.anchor[1]
   for(let y=0;y<art.h;y++)for(let x=0;x<art.w;x++){
    const X=left+x,Y=top+y
    if(X<0||Y<0||X>=fixture.width||Y>=fixture.height)continue
    const k=(Y*fixture.width+X)*4,i=(y*art.w+x)*4
    if(art.data[i+3]===255&&d.pathImage.data[k+3]===255&&d.expectedScene.data.subarray(k,k+4).equals(art.data.subarray(i,i+4)))samples.push({x:X,y:Y,rgba:[...art.data.subarray(i,i+4)]})
   }
  }
  assert.ok(samples.length>25)
  const current=await canvasData()
  for(const {x,y,rgba} of samples){const i=(y*fixture.width+x)*4;assert.deepEqual([...current.subarray(i,i+4)],rgba,'Prop occlusion above overlay')}
  // Path collision is not invented: actor moves along path from spawn,
  // existing blocked tile stops the actor exactly as before.
  const [sx,sy]=d.manifest.spawn.map(v=>v*32+16)
  await page.evaluate(([x,y])=>window.spriteforgeProof.place(x,y),[sx,sy])
  await page.locator('canvas').focus()
  await page.keyboard.down('ArrowRight');await page.waitForTimeout(420);await page.keyboard.up('ArrowRight')
  const walked=await state();assert.ok(walked.x>sx+30,'Actor blocked by visual-only path')
  await page.keyboard.down('ArrowRight');await page.waitForTimeout(900);await page.keyboard.up('ArrowRight')
  const stopped=await state();assert.ok(Math.abs(stopped.x-155)<1.5,'Existing blocked tile collision: '+JSON.stringify(stopped))
  assert.equal(stopped.depth,stopped.y)
  assert.deepEqual(errors,[])
  await page.screenshot({path:join(out,'phaser-native-runtime.png')})
  // Fresh browser upload of foreign-sized PNG to same local proof payload.
  await writeFile(join(work,'assets/'+filename),d.bundles.phaser['assets/prop-0.png'])
  async function expectRejected(label){
   const malformed=await browser.newPage({viewport:{width:800,height:575}})
   await malformed.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
   await malformed.goto(url+'?proof=1&foreign='+label)
   await malformed.waitForFunction(()=>document.querySelector('#status')?.dataset.state==='error'||!!window.spriteforgeProof,null,{timeout:10000})
   const result=await malformed.evaluate(()=>({state:document.querySelector('#status').dataset.state,message:document.querySelector('#status').textContent,proof:!!window.spriteforgeProof}))
   assert.equal(result.state,'error');assert.equal(result.proof,false);assert.match(result.message,/path|overlay/i)
   await malformed.close()
   return result.message
  }
  const reject=await expectRejected('size')
  await writeFile(join(work,'assets/'+filename),d.bundles.phaser['assets/'+filename])
  const invalid=json(d.bundles.phaser['assets/scene.json']);invalid.pathOverlay.height=32
  await writeFile(join(work,'assets/scene.json'),JSON.stringify(invalid))
  const malformed=await expectRejected('metadata')
  console.log('PASS Phaser '+observed.length/4+' native framebuffer pixels, '+samples.length+' opaque prop-over-path pixels, exact atlas cells + 5 blockers, movement & solid stop; foreign PNG and malformed metadata rejected')
  return {framebufferPixels:observed.length/4,propOverlayPixels:samples.length,walkedX:walked.x,blockedX:stopped.x,rejected:reject,malformed}
 }finally{await cleanupSceneProof({browser,stopServer,work})}
}

await mkdir(out,{recursive:true})
const data=await makeFixture()
if(process.argv.includes('--sdk-only')){
 await writeFile(join(out,'engine-proof.json'),JSON.stringify({...data.report,engineRuntime:'not run (--sdk-only)'},null,2)+'\n')
}else{
 await godotProof(data.bundles.godot)
 const phaser=await phaserProof(data)
 await writeFile(join(out,'engine-proof.json'),JSON.stringify({...data.report,godotRuntime:true,phaserRuntime:phaser},null,2)+'\n')
}
