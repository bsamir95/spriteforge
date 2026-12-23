import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises'
import {dirname,join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {spawn,spawnSync} from 'node:child_process'
import {unzipSync} from 'fflate'
import {chromium} from 'playwright'
import {decode,blit,bitmap,bounds,png} from '../../../core/raster.js'
import {scenePhaserProjectFiles} from '../../../core/scene-phaser-project.js'
import {sceneGodotProjectFiles} from '../../../core/scene-godot-project.js'
import {tilesetGodotProjectFiles,godotEditableFilenames} from '../../../core/tileset-godot-project.js'
import {cleanupSceneProof,watchProofServer} from '../../scene-proof-cleanup.js'
const folder=resolve(process.argv[2]??'output/pilot15-constructor')
const spec=JSON.parse(await readFile(process.argv[3]??join(folder,'runtime-checks.json'),'utf8'))
assert.ok(Array.isArray(spec.buildings)&&spec.buildings.length,'Provide actual authored geometry/entry routes; this proof does not invent paths')
const [g,p]=await Promise.all(['godot','phaser'].map(async target=>unzipSync(await readFile(join(folder,target+'.zip')))))
const json=b=>JSON.parse(Buffer.from(b)),manifest=json(g['scene.json']),map=json(g['map.json']),tiles=json(g['tileset.json'])
assert.deepEqual(json(p['assets/scene.json']),manifest)
assert.equal(manifest.terrainMode,'tilemap')
const extended=manifest.props.some(p=>p.collisionFootprints?.length>4||p.collisionFootprints?.some(f=>!Number.isInteger(f.dx)||!Number.isInteger(f.dy)||f.width>64||f.height>64))
if(spec.requireExtended)assert.ok(extended,'Expected actual extended canonical building placement')
const pfiles=Object.fromEntries(Object.entries(p).filter(([k])=>k.startsWith('assets/')).map(([k,v])=>[k.slice(7),v]))
const expected=scenePhaserProjectFiles({manifest,map,tileset:tiles,atlas:pfiles['atlas.png'],props:pfiles,playerFrames:pfiles,playerAudio:pfiles,pathOverlay:pfiles['path-overlay.png']})
for(const [k,v] of Object.entries(expected))assert.deepEqual(Buffer.from(p[k]),Buffer.from(v),k)
for(const [k,v] of Object.entries(sceneGodotProjectFiles({nativeTerrain:true,pathOverlay:Boolean(manifest.pathOverlay),animatedPlayer:Boolean(manifest.player),explicitPropAnchors:true,multiPropFootprints:true,...(extended?{extendedPropFootprints:true}:{})})))assert.deepEqual(Buffer.from(g[k]),Buffer.from(v),k)
const nativeResources=tilesetGodotProjectFiles(tiles,map);for(const k of godotEditableFilenames)assert.deepEqual(Buffer.from(g[k]),Buffer.from(nativeResources[k]),k)
const ground=decode(Buffer.from(g['terrain.png']))
if(manifest.pathOverlay)blit(ground,decode(Buffer.from(g['path-overlay.png'])),0,0)
const scene=decode(await readFile(join(folder,spec.sceneImage??'scene-native.png')))
const player=manifest.player,spawnPoint=manifest.spawn.map(v=>v*manifest.tileSize+manifest.tileSize/2)
assert.ok(player,'Actual library actor required')
const actor=decode(Buffer.from(g[(player.views?.down??player.clips).idle[0].image])),visible=bounds(actor)
assert.ok(actor.w===32&&actor.h===32&&visible,'Expected native 32px library actor')
assert.equal(scene.w,manifest.width);assert.equal(scene.h,manifest.height)
// Browser Canvas premultiplied alpha rounding is allowed ONLY for a
// separately reviewed translucent native prop in this fixture. Every opaque
// and unrelated pixel must remain exact; legacy scenes keep strict equality.
const allowance=spec.alphaRoundingAllowance
let allowedArt,allowedProp
if(allowance){
 allowedProp=manifest.props[allowance.propIndex];assert.ok(allowedProp&&allowance.alpha>0&&allowance.alpha<255&&allowance.maxChannelDelta===1&&allowance.maxPixels<=128)
 allowedArt=decode(Buffer.from(g[allowedProp.image]))
}
const allowedDelta=(x,y,actual,expected,i)=>{
 if(!allowance)return false
 const u=x-(allowedProp.x-allowedProp.anchor[0]),v=y-(allowedProp.y-allowedProp.anchor[1])
 if(u<0||v<0||u>=allowedArt.w||v>=allowedArt.h||allowedArt.data[(v*allowedArt.w+u)*4+3]!==allowance.alpha)return false
 return actual[i+3]===expected[i+3]&&[0,1,2].every(k=>Math.abs(actual[i+k]-expected[i+k])<=allowance.maxChannelDelta)
}
function compareActualFrame(actual,expected){
 if(!allowance){assert.deepEqual(actual,expected,'Whole-prop Y-sort framebuffer mismatch');return 0}
 let compared=0
 for(let i=0;i<actual.length;i+=4)if(!actual.subarray(i,i+4).equals(expected.subarray(i,i+4))){
  assert.ok(allowedDelta((i/4)%manifest.width,Math.floor(i/4/manifest.width),actual,expected,i),'Unexplained whole-framebuffer difference');compared++
 }
 assert.ok(compared<=allowance.maxPixels,'Excess translucent blend differences');return compared
}
const world=bitmap(ground.w,ground.h);world.data.set(ground.data)
for(const p of [...manifest.props].map((p,i)=>({...p,i})).sort((a,b)=>a.y-b.y||a.i-b.i)){
 const art=decode(Buffer.from(g[p.image]));const anchor=p.anchor??[art.w/2,art.h]
 blit(world,art,Math.floor(p.x-anchor[0]),p.y-anchor[1])
}
const rectPixels=(rects,w,h)=>{
 const result=new Set()
 for(const {x,y,width,height}of rects){
   assert.ok([x,y,width,height].every(Number.isInteger)&&x>=0&&y>=0&&width>0&&height>0&&x+width<=w&&y+height<=h)
   for(let v=y;v<y+height;v++)for(let u=x;u<x+width;u++)result.add(v*w+u)
 }
 return result
}
const routes=[]
for(const b of spec.buildings){
 const prop=manifest.props[b.propIndex],anchor=prop?.anchor
 assert.ok(prop&&anchor&&Array.isArray(prop.collisionFootprints)&&prop.collisionFootprints.length<=(extended?32:4),b.label)
 const actual=prop.collisionFootprints.map(({dx,dy,width,height})=>({x:anchor[0]+dx-width/2,y:anchor[1]+dy-height/2,width,height}))
 assert.deepEqual(rectPixels(actual,prop.width,prop.height),rectPixels(b.collisionRects,prop.width,prop.height),b.label+' native rect union differs')
 assert.ok(b.entry?.length===2&&b.approach?.length===2&&b.stop?.length===2,b.label+' entry route incomplete')
 const f=prop.collisionFootprints[b.colliderIndex];assert.ok(f,b.label+' absent collider')
 // Explicit approach+stop in world coordinates, authored threshold is native.
 const d=[b.stop[0]-b.approach[0],b.stop[1]-b.approach[1]],dist=Math.abs(d[0])+Math.abs(d[1]);assert.ok(dist>=12&&(d[0]===0||d[1]===0),b.label+' cardinal approach required')
 const dir=d.map(Math.sign),entryWorld=[prop.x-anchor[0]+b.entry[0],prop.y-anchor[1]+b.entry[1]]
 const box={x:prop.x+f.dx-f.width/2,y:prop.y+f.dy-f.height/2,width:f.width,height:f.height}
 assert.ok(Math.abs(b.stop[0]-entryWorld[0])<=8&&Math.abs(b.stop[1]-entryWorld[1])<=8,b.label+' stop must be near authored threshold')
 const edge=dir[0]? (dir[0]>0?box.x-5:box.x+box.width+5):(dir[1]>0?box.y-5:box.y+box.height+5)
 assert.ok(Math.abs(b.stop[dir[0]?0:1]-edge)<=1,b.label+' stop does not match actual collider face')
 routes.push({...b,dir,dist,entryWorld,probeKind:'entry'})
}
assert.ok(routes.length>0,'At least one authored entry route must be tested')
for(const b of spec.objectStops??[]){
 const prop=manifest.props[b.propIndex],f=prop?.collisionFootprints?.[b.colliderIndex]
 assert.ok(f&&b.approach?.length===2&&b.stop?.length===2,b.label+' object collider route incomplete')
 const d=b.stop.map((n,i)=>n-b.approach[i]),dist=Math.abs(d[0])+Math.abs(d[1]),dir=d.map(Math.sign)
 assert.ok(dist>=12&&(d[0]===0||d[1]===0),b.label+' cardinal approach required')
 const box={x:prop.x+f.dx-f.width/2,y:prop.y+f.dy-f.height/2,width:f.width,height:f.height}
 const edge=dir[0]?(dir[0]>0?box.x-5:box.x+box.width+5):(dir[1]>0?box.y-5:box.y+box.height+5)
 assert.ok(Math.abs(b.stop[dir[0]?0:1]-edge)<=1,b.label+' object stop does not match actual collider face')
 routes.push({...b,dir,dist,probeKind:'object'})
}
if(spec.waterBlockProbe){
 const b=spec.waterBlockProbe,d=b.stop.map((n,i)=>n-b.start[i]),dist=Math.abs(d[0])+Math.abs(d[1]),dir=d.map(Math.sign)
 assert.ok(dist>=12&&(d[0]===0||d[1]===0),'Cardinal water stop required')
 const cell=b.stop.map((n,i)=>Math.floor((n+dir[i]*5.01)/32))
 const blockedIndex=(manifest.blocked??[]).findIndex(([x,y])=>x===cell[0]&&y===cell[1])
 assert.ok(blockedIndex>=0,'Water probe must target actual blocked river cell')
 const box={x:cell[0]*32,y:cell[1]*32}
 routes.push({label:'Closed river bank',approach:b.start,stop:b.stop,dir,dist,probeKind:'water',blockedIndex,box})
}
const freeRoutes=routes.flatMap(b=>(b.passage?[{...b.passage,label:b.label+' passage'}]:[]).concat(b.porch?[{...b.porch,label:b.label+' porch'}]:[]))
if(spec.bridgeRoute){freeRoutes.push({...spec.bridgeRoute,label:'Bridge crossing west to east'});if(spec.bridgeRouteReverse)freeRoutes.push({start:spec.bridgeRoute.end,end:spec.bridgeRoute.start,label:'Bridge crossing east to west'})}
for(const r of freeRoutes){const dx=r.end[0]-r.start[0],dy=r.end[1]-r.start[1];assert.ok((dx===0||dy===0)&&(Math.abs(dx)+Math.abs(dy)>=12),r.label+' cardinal clear route required')}

const expectedBoxes=(manifest.blocked??[]).map(([x,y],i)=>({label:'blocked tile',key:'tile-'+i,x:x*32,y:y*32,w:32,h:32}))
for(const [i,p] of manifest.props.entries()){
 for(const [j,f] of (p.collisionFootprints??(p.collision?[{...p.collision,dx:0,dy:0}]:[])).entries()){
  const suffix=p.collisionFootprints?':'+j:''
  expectedBoxes.push({label:'prop '+i+suffix,key:'prop-'+i+suffix,x:p.x+f.dx-f.width/2,y:p.y+f.dy-f.height/2,w:f.width,h:f.height})
 }
}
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
 await writeFile(join(godotDir,'verify-village.gd'),`extends SceneTree\nfunc _initialize() -> void:\n    check_scene.call_deferred()\nfunc check_scene() -> void:\n    var root = load("res://scene-main.tscn").instantiate()\n    get_root().add_child(root)\n    await process_frame\n    var terrain = root.get_node_or_null("Terrain") as TileMapLayer\n    var path = root.get_node_or_null("ContinuousPathOverlay") as Sprite2D\n    if terrain == null or terrain.get_used_cells().size() != ${map.cells.length} or ${manifest.pathOverlay?'path == null or ':''} root.props.size() != ${manifest.props.length} or root.blockers.size() != ${boxes+4} or not root.world.y_sort_enabled  ${manifest.pathOverlay?'or path.get_index() >= root.world.get_index()':''}:\n        printerr("Village node/geometry mismatch"); quit(1); return\n    print("PASS Village native tiles ", terrain.get_used_cells().size(), "; props ", root.props.size(), "; blockers ", root.blockers.size(), "; separate path, Y-sort")\n    quit(0)\n`)
 const structural=run(['--script','res://verify-village.gd']);assert.match(structural,/PASS Village native tiles/)
 const physics=run(['--','--verify']);assert.match(physics,/PASS: active CharacterBody2D walks from spawn and stops against/)
 const vector=p=>'Vector2('+p.join(',')+')'
 const boxScript=expectedBoxes.map((b,i)=>`
    var found_${i} := false
    for item in root.blockers:
        if item.label == "${b.label}" and item.rect.is_equal_approx(Rect2(${b.x}, ${b.y}, ${b.w}, ${b.h})):
            found_${i} = true
    if not found_${i}:
        printerr("Runtime rectangle mismatch ${i}"); quit(1); return
`).join('')
 const spriteScript=manifest.props.map((p,i)=>`
    if root.props[${i}].texture.get_size() != Vector2(${p.width}, ${p.height}) or root.props[${i}].offset != -${vector(p.anchor??[p.width/2,p.height])} or root.props[${i}].position != ${vector([p.x,p.y])}:
        printerr("Native sprite anchor and dimensions mismatch ${i}"); quit(1); return
`).join('')

 const routeScript=routes.map((b,i)=>`
    var step_${i}: Vector2 = await root.step(${vector(b.approach)}, ${vector(b.dir)}, ${Math.ceil((b.dist+16)/1.8)})
    if root.player.position.distance_to(${vector(b.stop)}) > 2:
        printerr("Entry stop mismatch ${i}: ", root.player.position); quit(1); return
    var hit_${i} := false
    for item in root.blockers:
        if ${b.probeKind==='water'?'item.label == "blocked tile" and item.rect.position == Vector2('+b.box.x+','+b.box.y+')':'item.label == "prop '+b.propIndex+':'+b.colliderIndex+'"'} and root.collisions.has(item.body):
            hit_${i} = true
    if not hit_${i}:
        printerr("Entry collider missing ${i}"); quit(1); return
    print("PASS ${b.probeKind==='object'?'Object':b.probeKind==='water'?'Water':'Entry'} ${i}: actual collider stopped library actor at ", root.player.position)
 `).join('')
 const freeScript=freeRoutes.map((r,i)=>{
   const delta=r.end.map((v,k)=>v-r.start[k]),dist=Math.abs(delta[0])+Math.abs(delta[1]),dir=delta.map(Math.sign)
   return `
    var free_${i}: Vector2 = await root.step(${vector(r.start)}, ${vector(dir)}, ${Math.round(dist/1.8)})
    if root.player.position.distance_to(${vector(r.end)}) > 4 or not root.collisions.is_empty():
        printerr("Clear route mismatch ${i}: ", root.player.position); quit(1); return
    print("PASS Clear route ${i}: actual library actor travelled ", free_${i})
`
 }).join('')
 await writeFile(join(godotDir,'verify-constructor-routes.gd'),`extends SceneTree
func _initialize() -> void:
    check_routes.call_deferred()
func check_routes() -> void:
    var root = load("res://scene-main.tscn").instantiate()
    get_root().add_child(root)
    await process_frame
    root.test_mode = true
    ${boxScript}
    ${spriteScript}
    print("PASS Runtime rectangles and native sprite anchors match exported metadata")
    ${routeScript}
    ${freeScript}
    quit(0)
`)
 const godotRoutes=run(['--script','res://verify-constructor-routes.gd'])
 assert.equal(godotRoutes.match(/PASS Entry /g)?.length??0,routes.filter(r=>r.probeKind==='entry').length)
 assert.equal(godotRoutes.match(/PASS Object /g)?.length??0,routes.filter(r=>r.probeKind==='object').length)
 assert.equal(godotRoutes.match(/PASS Water /g)?.length??0,routes.filter(r=>r.probeKind==='water').length)
 assert.equal(godotRoutes.match(/PASS Clear route /g)?.length??0,freeRoutes.length)
 await writeFile(join(folder,"constructor-godot.log"),imported+"\n"+structural+"\n"+physics+"\n"+godotRoutes)

 const server=spawn(process.execPath,['serve.mjs'],{cwd:web,env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']});stopServer=watchProofServer(server)
 const url=await new Promise((ok,no)=>{const timer=setTimeout(()=>no(Error('Server timeout')),6000);server.stdout.once('data',d=>{clearTimeout(timer);ok(d.toString().trim())})})
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']})
 const page=await browser.newPage({viewport:{width:900,height:650},deviceScaleFactor:1});const errors=[];page.on('pageerror',e=>errors.push(String(e)))
 await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());await page.goto(url+'?proof=1');await page.waitForFunction(()=>!!window.spriteforgeProof)
 const state=()=>page.evaluate(()=>window.spriteforgeProof.sample()),initial=await state()
 assert.ok(initial.tilemap&&initial.physics);assert.equal(initial.blocks.length,boxes);assert.deepEqual(initial.blocks,expectedBoxes.map(({label,...box})=>box))
 assert.deepEqual(initial.props,manifest.props.map(v=>({x:v.x,y:v.y,depth:v.y,origin:[v.anchor[0]/v.width,v.anchor[1]/v.height]})));assert.ok(initial.player,'actual animated actor absent');assert.deepEqual(initial.player.anchor,player.anchor)
 const ids=new Map(tiles.tiles.map(t=>[t.id,t.row*tiles.columns+t.col]));assert.deepEqual(initial.cells,map.cells.map(id=>ids.get(id)))
 const canvas=async()=>Buffer.from(await page.evaluate(()=>{const c=document.querySelector('canvas'),v=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let b='';for(let i=0;i<v.length;i+=32768)b+=String.fromCharCode(...v.subarray(i,i+32768));return btoa(b)}),'base64')
 await page.evaluate(()=>window.spriteforgeProof.terrainOnly(true));await page.waitForTimeout(100)
 assert.deepEqual(await canvas(),ground.data)
 await page.evaluate(()=>{window.spriteforgeProof.terrainOnly(false);window.spriteforgeProof.place(16,16,true)});await page.waitForTimeout(100)
 const runtime=await canvas();let sampled=0,worldExact=0,worldDifferent=0,rendererExact=0,rendererDifferent=0
 const near=(x,y,[cx,cy])=>Math.abs(x-cx)<=actor.w&&Math.abs(y-cy)<=actor.h
 for(let y=0;y<scene.h;y++)for(let x=0;x<scene.w;x++){
   const i=(y*scene.w+x)*4
   if(!near(x,y,[16,16])){
      if(runtime.subarray(i,i+4).equals(world.data.subarray(i,i+4)))worldExact++;else{assert.ok(allowedDelta(x,y,runtime,world.data,i),'Unexplained native composition difference');worldDifferent++}
   }
   if(!near(x,y,[16,16])&&!near(x,y,spawnPoint)){
      if(runtime.subarray(i,i+4).equals(scene.data.subarray(i,i+4)))rendererExact++;else{assert.ok(allowedDelta(x,y,runtime,scene.data,i),'Unexplained original renderer difference');rendererDifferent++}
   }
 }
 assert.ok(worldExact>scene.w*scene.h*.75)
 assert.ok(worldDifferent<=(allowance?.maxPixels??0),'Excess native world framebuffer differences')
 assert.ok(rendererDifferent<=(allowance?.maxPixels??0),'Excess original renderer framebuffer differences')
 for(const prop of manifest.props){const art=decode(Buffer.from(g[prop.image]));let n=0;for(let y=0;y<art.h&&n<3;y++)for(let x=0;x<art.w&&n<3;x++){
  const u=prop.x-prop.anchor[0]+x,v=prop.y-prop.anchor[1]+y,i=(y*art.w+x)*4,j=(v*manifest.width+u)*4
  if(u<0||v<0||u>=manifest.width||v>=manifest.height||(u<70&&v<70)||art.data[i+3]!==255||!scene.data.subarray(j,j+4).equals(art.data.subarray(i,i+4)))continue
  assert.deepEqual(runtime.subarray(j,j+4),scene.data.subarray(j,j+4));sampled++;n++
 }}
 assert.ok(sampled>=manifest.props.length*2,'Too few actual visible world samples')
 // Every authored entry approach drives the real browser keyboard and native circle body.
 const keyFor=d=>d[0]?(d[0]>0?'ArrowRight':'ArrowLeft'):(d[1]>0?'ArrowDown':'ArrowUp')
 const stops=[]
 for(const r of routes){
   await page.evaluate(([x,y])=>window.spriteforgeProof.place(x,y,false),r.approach)
   await page.locator('canvas').focus();const key=keyFor(r.dir)
   await page.keyboard.down(key);await page.waitForTimeout(Math.ceil((r.dist+30)/110*1000)+120);await page.keyboard.up(key);await page.waitForTimeout(70)
   const stop=await state(),expectedKey=r.probeKind==='water'?'tile-'+r.blockedIndex:'prop-'+r.propIndex+':'+r.colliderIndex
   assert.ok(Math.hypot(stop.x-r.stop[0],stop.y-r.stop[1])<2,r.label+' entry stop '+JSON.stringify(stop))
   assert.ok(stop.contacts.includes(expectedKey),r.label+' wrong collider contacted');assert.equal(stop.depth,stop.y)
   stops.push({label:r.label,x:stop.x,y:stop.y,collider:expectedKey,...(r.probeKind!=='entry'?{probeKind:r.probeKind}:{})})
 }
 const clearPasses=[]
 for(const r of freeRoutes){
   const delta=r.end.map((v,k)=>v-r.start[k]),dir=delta.map(Math.sign),distance=Math.abs(delta[0])+Math.abs(delta[1])
   await page.evaluate(([x,y])=>window.spriteforgeProof.place(x,y,false),r.start)
   await page.locator('canvas').focus();const key=keyFor(dir)
   await page.keyboard.down(key)
   try{await page.waitForFunction(({start,dir,distance})=>{const s=window.spriteforgeProof.sample();return (s.x-start[0])*dir[0]+(s.y-start[1])*dir[1]>=distance-2},{start:r.start,dir,distance},{timeout:3000})}
   finally{await page.keyboard.up(key)}
   await page.waitForTimeout(50)
   const at=await state()
   assert.deepEqual(at.contacts,[],r.label+' path collided');assert.ok(Math.hypot(at.x-r.end[0],at.y-r.end[1])<=7,r.label+' clear route overshot')
   clearPasses.push({label:r.label,x:at.x,y:at.y})
 }
 // Deliberate stationary render-only probes (not physical walk-through).
 // Compare the entire real framebuffer to the expected native Y-sorted
 // composition and require at least one actual opaque overlap pixel.
 let target,targetArt,targetLeft,targetTop
 const actorAnchor=player.anchor,sortProbes=[]
 const sampleOverlap=(picture,art,x,y,front)=>{
   const actorLeft=x-actorAnchor[0],actorTop=y-actorAnchor[1];let n=0
   for(let v=0;v<art.h;v++)for(let u=0;u<art.w;u++){
     const X=actorLeft+u,Y=actorTop+v,a=(v*art.w+u)*4,b=((Y-targetTop)*targetArt.w+X-targetLeft)*4,j=(Y*manifest.width+X)*4
     if(X<targetLeft||Y<targetTop||X>=targetLeft+targetArt.w||Y>=targetTop+targetArt.h||X<0||Y<0||X>=manifest.width||Y>=manifest.height||art.data[a+3]!==255||targetArt.data[b+3]!==255)continue
     const aPixel=art.data.subarray(a,a+4),bPixel=targetArt.data.subarray(b,b+4)
     if(aPixel.equals(bPixel))continue
     if(picture.subarray(j,j+4).equals(front?aPixel:bPixel))n++
   }
   return n
 }
 const compositionAt=(art,x,y)=>{
   const image=bitmap(ground.w,ground.h);image.data.set(ground.data)
   const items=[...manifest.props.map((p,i)=>({x:p.x,y:p.y,i,art:decode(Buffer.from(g[p.image])),anchor:p.anchor??[p.width/2,p.height]})),{x,y,i:manifest.props.length,art,anchor:actorAnchor}]
   for(const v of items.sort((a,b)=>a.y-b.y||a.i-b.i))blit(image,v.art,v.x-v.anchor[0],v.y-v.anchor[1])
   return image.data
 }
 for(const probe of [routes[0],...routes.filter(r=>r.probeKind==='object')]){
 target=manifest.props[probe.propIndex];targetArt=decode(Buffer.from(g[target.image]));targetLeft=target.x-target.anchor[0];targetTop=target.y-target.anchor[1]
 for(const front of [false,true]){
   let point
   for(const offset of [6,10,14,20]) {
     const y=target.y+(front?offset:-offset)
     for(const x of [target.x,target.x-12,target.x+12,target.x-24,target.x+24]){
       if(x<actor.w||y<actor.h||x>=manifest.width-actor.w||y>=manifest.height-actor.h)continue
       if(sampleOverlap(compositionAt(actor,x,y),actor,x,y,front)>=5){point=[x,y];break}
     }
     if(point)break
   }
   if(!point){sortProbes.push({side:front?'front':'behind',...(probe.probeKind==='object'?{label:probe.label}:{}),status:'no suitable opaque overlap'});continue}
   await page.evaluate(([x,y])=>window.spriteforgeProof.place(x,y,true),point);await page.waitForTimeout(100)
   const actual=await page.evaluate(()=>{const state=window.spriteforgeProof.sample(),c=document.querySelector('canvas'),v=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let b='';for(let i=0;i<v.length;i+=32768)b+=String.fromCharCode(...v.subarray(i,i+32768));return {state,data:btoa(b)}})
   // Frame and framebuffer sampled inside one browser task.
   const live=decode(Buffer.from(g[actual.state.player.image])),framebuffer=Buffer.from(actual.data,'base64')
   const tolerated=compareActualFrame(framebuffer,compositionAt(live,...point))
   const overlap=sampleOverlap(framebuffer,live,...point,front);assert.ok(overlap>=1,'No actual visible overlap')
   sortProbes.push({side:front?'front':'behind',...(probe.probeKind==='object'?{label:probe.label}:{}),point,opaqueOverlapPixels:overlap,wholeFramebufferExact:tolerated===0,...(tolerated?{toleratedTranslucentShadowPixels:tolerated}:{})})
 }
 }
 await page.evaluate(([x,y])=>window.spriteforgeProof.place(x,y,true),spawnPoint)
 await page.waitForTimeout(80)
 assert.deepEqual(errors,[]);await page.screenshot({path:join(folder,'constructor-phaser-runtime.png')});await writeFile(join(folder,'constructor-native-runtime.png'),png({w:manifest.width,h:manifest.height,data:await canvas()}))
 await writeFile(join(folder,'constructor-godot.log'),imported+'\n'+structural+'\n'+physics+'\n'+godotRoutes)
 const report={nativeTiles:map.cells.length,props:manifest.props.length,footprints:boxes,godotNative:true,godotPhysics:physics.split('\n').filter(l=>l.startsWith('PASS:')),animatedActor:true,phaserFramebufferPixels:ground.w*ground.h,phaserVisiblePropSamples:sampled,actorCanvas:[actor.w,actor.h],actorVisibleSize:[visible.w,visible.h],nativeFootprintUnionExact:true,actualEngineRectanglesAndAnchorsExact:true,extendedCanonicalFootprints:extended,rendererExactPixels:rendererExact,worldExactPixels:worldExact,...(allowance?{phaserCompositeAlphaRounding:{propIndex:allowance.propIndex,alpha:allowance.alpha,maxChannelDelta:allowance.maxChannelDelta,worldDifferent,rendererDifferent,allOpaqueAndOtherPixelsExact:true}}:{}),godotEntryAndClearRoutes:godotRoutes.split('\n').filter(l=>l.startsWith('PASS ')),phaserEntryStops:stops,phaserClearRoutes:clearPasses,phaserWholePropSortProbes:sortProbes,limitations:'Closed exterior thresholds only; collision rectangles are projected approximations of the logical footprint. No indoor doors, separate porch-column collision unless explicitly authored, per-layer occlusion or Godot graphical framebuffer asserted.'}
 await writeFile(join(folder,'constructor-runtime-proof.json'),JSON.stringify(report,null,2)+'\n');console.log(report)
}finally{await cleanupSceneProof({browser,stopServer,work:temp})}
