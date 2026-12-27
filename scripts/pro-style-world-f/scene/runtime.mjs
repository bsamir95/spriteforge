// Actual exported Godot and Phaser runtime test; not an animation renderer.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises'
import {dirname,join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {spawn,spawnSync} from 'node:child_process'
import {createInterface} from 'node:readline'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {chromium} from 'playwright'
import {studio} from '../../../sdk.js'
import {decode} from '../../../core/raster.js'
import {watchProofServer} from '../../scene-proof-cleanup.js'
const [source='sample/pro-style-world-f/scene/village-integrated.spriteforge',outArg='output/misli-world-runtime',sceneName='Misli Meşə · village integrated']=process.argv.slice(2)
const out=resolve(outArg);await mkdir(out,{recursive:true})
const sha=b=>createHash('sha256').update(b).digest('hex'),bytes=r=>Buffer.from(r.data,'base64'),original=await readFile(source)
const work=await mkdtemp(join(tmpdir(),'sf-misli-runtime-')),app=studio({database:':memory:'})
let browser,stopServer
const dirs=['right','down','left','up'],vecs=[[1,0],[0,1],[-1,0],[0,-1]]
const report={scope:'Actual native Misli Meşə scene gameplay probe; no new art or inferred animation.',sourceSha256:sha(original)}
try{
 const projectId=(await app.call('project.import_file',{data:original.toString('base64')})).result.id
 const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
 const assets=(await go('workspace.inspect')).assets,sceneId=assets.find(a=>a.name===sceneName)?.id;assert.ok(sceneId)
 const before=(await go('project.export_file')).data,exports={},paths={}
 for(const target of ['godot','phaser']){
  const data=bytes(await go('scene.stage.export',{assetId:sceneId,target})),files=exports[target]=unzipSync(data),path=paths[target]=join(work,target)
  await writeFile(join(out,target+'.zip'),data)
  for(const [name,b] of Object.entries(files)){const dest=join(path,name);await mkdir(dirname(dest),{recursive:true});await writeFile(dest,b)}
 }
 assert.equal((await go('project.export_file')).data,before)
 const gf=exports.godot,pf=exports.phaser,m=JSON.parse(Buffer.from(gf['scene.json']))
 assert.deepEqual(m,JSON.parse(Buffer.from(pf['assets/scene.json'])))
 assert.equal(m.width,640);assert.equal(m.height,448);assert.equal(m.player.walkSpeed,20);assert.deepEqual(m.player.anchor,[16,29])
 const treeProps=m.props.filter(p=>p.animation);assert.equal(treeProps.length,3)
 const rooted=treeProps.every(p=>p.animation.collisionMode==='fixed-root')
 const collisionProbes=[[312,185,177],[480,320,312]]
 if(rooted){for(const p of treeProps){assert.equal(p.collisionFootprints.length,1);const b=p.collisionFootprints[0],x=p.x+b.dx,y=p.y+b.dy+b.height/2+5;collisionProbes.push([x,Math.min(y+15,443),y])}}
 const expected={}
 for(const v of Object.values(m.player.views))for(const clip of Object.values(v))for(const f of clip){const b=Buffer.from(gf[f.image]);assert.deepEqual(b,Buffer.from(pf['assets/'+f.image]));expected[f.image]=decode(b).data}
 for(const p of treeProps)for(const f of p.animation.frames){const b=Buffer.from(gf[f.image]);assert.deepEqual(b,Buffer.from(pf['assets/'+f.image]));expected[f.image]=decode(b).data}
 const gd=`extends SceneTree
func _initialize() -> void:
    run.call_deferred()
func image_hash(texture: Texture2D) -> String:
    var image := texture.get_image()
    image.convert(Image.FORMAT_RGBA8)
    var ctx := HashingContext.new()
    ctx.start(HashingContext.HASH_SHA256)
    ctx.update(image.get_data())
    var hash := ctx.finish().hex_encode()
    var f := FileAccess.open("res://runtime-pixels/" + hash + ".rgba", FileAccess.WRITE)
    f.store_buffer(image.get_data())
    f.close()
    return hash
func run() -> void:
    var stage = load("res://scene-main.tscn").instantiate()
    root.add_child(stage)
    await process_frame
    var rows := []
    var seen := {}
    var wraps := {}
    var previous := {}
    var tree_hashes := {}
    for item: Dictionary in stage.live_props:
        seen[item.index] = {}
        wraps[item.index] = false
        previous[item.index] = item.time
        tree_hashes[item.index] = {}
    for action: StringName in [&"ui_right",&"ui_down",&"ui_left",&"ui_up"]:
        stage.player.position = Vector2(304,240)
        await physics_frame
        var start: Vector2 = stage.player.position
        Input.action_press(action)
        var frames := {}
        for i in range(72):
            await physics_frame
            if str(stage.player_sprite.animation).ends_with("_walk"):
                var n: int = stage.player_sprite.frame
                if not frames.has(n):
                    frames[n] = image_hash(stage.player_sprite.sprite_frames.get_frame_texture(stage.player_sprite.animation,n))
            for item: Dictionary in stage.live_props:
                if not seen[item.index].has(item.frame):
                    tree_hashes[item.index][item.frame] = image_hash(item.sprite.texture)
                seen[item.index][item.frame] = true
                if float(item.time) < float(previous[item.index]):
                    wraps[item.index] = true
                previous[item.index] = item.time
        var delta: Vector2 = stage.player.position - start
        var animation := String(stage.player_sprite.animation)
        Input.action_release(action)
        for i in range(4):
            await physics_frame
        rows.append({"delta":[delta.x,delta.y],"clip":animation,"frames":frames,"released":String(stage.player_sprite.animation)})
    var collisions := []
    for info: Array in ${JSON.stringify(collisionProbes)}:
        stage.player.position = Vector2(info[0],info[1])
        await physics_frame
        Input.action_press(&"ui_up")
        for i in range(60):
            await physics_frame
        collisions.append({"x":stage.player.position.x,"y":stage.player.position.y,"clip":String(stage.player_sprite.animation),"expectedY":info[2]})
        Input.action_release(&"ui_up")
        await physics_frame
    print("MISLI_RUNTIME ", JSON.stringify({"rows":rows,"seen":seen,"wraps":wraps,"treeHashes":tree_hashes,"collisions":collisions}))
    quit()
`
 const dir=paths.godot;await mkdir(join(dir,'runtime-pixels'));await writeFile(join(dir,'probe.gd'),gd)
 const env={...process.env,XDG_DATA_HOME:dir,XDG_CACHE_HOME:dir,XDG_CONFIG_HOME:dir},godot=process.env.GODOT||'godot'
 const execute=args=>spawnSync(godot,['--headless','--path',dir,...args],{env,encoding:'utf8',timeout:120000})
 const imported=execute(['--editor','--import','--quit']);assert.equal(imported.status,0,imported.stderr+'\n'+imported.stdout+'\n'+imported.error?.message)
 const ran=execute(['--fixed-fps','60','--script','res://probe.gd']);await writeFile(join(out,'godot-runtime.log'),ran.stdout+'\n'+ran.stderr);assert.equal(ran.status,0,ran.stderr+'\n'+ran.stdout)
 const g=JSON.parse(ran.stdout.split('\n').find(s=>s.startsWith('MISLI_RUNTIME '))?.slice(14)??'null');assert.ok(g)
 const diagnostics=[]
 async function verifyTexture(name,hash){
  const native=expected[name],actual=await readFile(join(dir,'runtime-pixels',hash+'.rgba'));assert.equal(sha(actual),hash);assert.equal(native.length,actual.length)
  let changedAlpha=0,changedVisible=0,changedHiddenRGB=0
  for(let j=0;j<native.length;j+=4){if(native[j+3]!==actual[j+3])changedAlpha++;if(!native.subarray(j,j+3).equals(actual.subarray(j,j+3))){if(native[j+3]||actual[j+3])changedVisible++;else changedHiddenRGB++}}
  const info={name,changedAlpha,changedVisible,changedHiddenRGB};diagnostics.push(info);assert.equal(changedAlpha,0,JSON.stringify(info));assert.equal(changedVisible,0,JSON.stringify(info))
 }
 for(const [i,row] of g.rows.entries()){
  assert.equal(row.clip,dirs[i]+'_walk');assert.equal(row.released,dirs[i]+'_idle')
  for(let j=0;j<2;j++)assert.ok(Math.abs(row.delta[j]-24*vecs[i][j])<.5,JSON.stringify(row))
  assert.equal(Object.keys(row.frames).length,m.player.views[dirs[i]].walk.length)
  for(const [idx,h] of Object.entries(row.frames))await verifyTexture(m.player.views[dirs[i]].walk[idx].image,h)
 }
 for(const [index,values] of Object.entries(g.treeHashes)){
  const p=m.props[index];assert.ok(g.wraps[index]);assert.equal(Object.keys(values).length,p.animation.frames.length)
  for(const [i,h] of Object.entries(values))await verifyTexture(p.animation.frames[i].image,h)
 }
 for(const c of g.collisions){assert.ok(Math.abs(c.y-c.expectedY)<.08,JSON.stringify(c));assert.equal(c.clip,'up_idle')}
 report.godot={...g,rooted,textureDiagnostics:diagnostics,hiddenRGBNote:'Godot imported Fix Alpha Border may change RGB underneath zero alpha; visible RGB and every alpha byte checked.'}
 await writeFile(join(out,'godot-report.json'),JSON.stringify(report,null,2)+'\n')
 console.log('Godot actual four walk loops, three animated trees, collisions PASS',diagnostics.length,'texture samples')
 const child=spawn(process.execPath,['serve.mjs'],{cwd:paths.phaser,env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']});stopServer=watchProofServer(child)
 const url=await new Promise((done,fail)=>{const timer=setTimeout(()=>fail(Error('server timeout')),15000);createInterface({input:child.stdout}).on('line',s=>{if(s.startsWith('http://127.0.0.1:')){clearTimeout(timer);done(s)}});child.on('error',fail)})
 browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,args:['--no-sandbox']})
 const page=await browser.newPage({viewport:{width:960,height:700},deviceScaleFactor:1}),errors=[]
 page.on('pageerror',e=>errors.push(e.message));await page.goto(url+'?proof');await page.waitForFunction(()=>window.spriteforgeProof!==undefined)
 const waitClip=(facing,clip)=>page.waitForFunction(({facing,clip})=>{const p=window.spriteforgeProof.sample().player;return p.facing===facing&&p.clip===clip},{facing,clip})
 const sample=()=>page.evaluate(()=>window.spriteforgeProof.sample())
 const rows=[],grassSeen={},grassLast={},grassWrap={}
 for(const [i,key] of ['ArrowRight','ArrowDown','ArrowLeft','ArrowUp'].entries()){
  await page.evaluate(()=>window.spriteforgeProof.place(304,240))
  await page.keyboard.down(key);await waitClip(dirs[i],'walk')
  const state=await page.evaluate(async()=>{
   const api=window.spriteforgeProof,frames={},observations=[],d=[],seen={},wraps={},last={};let prev=api.sample(),started=performance.now()
   while(performance.now()-started<2400&&!(Object.keys(frames).length>=8&&d.length>=15&&performance.now()-started>=1000)){
    await new Promise(requestAnimationFrame);const cur=api.sample(),x=cur.x-prev.x,y=cur.y-prev.y
    if(Math.hypot(x,y)>1e-5)d.push([x,y])
    frames[cur.player.frame]=cur.player.image
    for(const a of cur.animations){(seen[a.index]??={})[a.frame]=a.image;if(last[a.index]!==undefined&&a.timeMs<last[a.index])wraps[a.index]=true;last[a.index]=a.timeMs}
    prev=cur
   }
   return {frames,seen,wraps,velocity:d.sort((a,b)=>Math.hypot(...a)-Math.hypot(...b))[0]?.map(v=>v*60)}
  })
  await page.keyboard.up(key);await waitClip(dirs[i],'idle')
  assert.ok(state.velocity)
  for(let j=0;j<2;j++)assert.ok(Math.abs(state.velocity[j]-20*vecs[i][j])<.07,JSON.stringify(state))
  for(const [idx,name] of Object.entries(state.frames))assert.equal(name,m.player.views[dirs[i]].walk[idx].image)
  assert.equal(Object.keys(state.frames).length,m.player.views[dirs[i]].walk.length)
  for(const [k,v] of Object.entries(state.seen)){Object.assign(grassSeen[k]??={},v);if(state.wraps[k])grassWrap[k]=true}
  rows.push({facing:dirs[i],...state})
 }
 // Keep real trees running until observed all authored frame indices and a wrap.
 const end=performance.now()+4000
 while(performance.now()<end){
  for(const a of (await sample()).animations){
   (grassSeen[a.index]??={})[a.frame]=a.image
   if(grassLast[a.index]!==undefined&&a.timeMs<grassLast[a.index])grassWrap[a.index]=true
   grassLast[a.index]=a.timeMs
  }
  if(Object.entries(grassSeen).every(([idx,v])=>Object.keys(v).length===m.props[idx].animation.frames.length&&grassWrap[idx]))break
  await page.waitForTimeout(15)
 }
 for(const [k,v] of Object.entries(grassSeen)){assert.equal(Object.keys(v).length,m.props[k].animation.frames.length);assert.ok(grassWrap[k]);for(const [i,image] of Object.entries(v))assert.equal(image,m.props[k].animation.frames[i].image)}
 assert.equal(Object.keys(grassSeen).length,3)
 const collisions=[]
 for(const [x,y,expectedY] of collisionProbes){
  await page.evaluate(([x,y])=>window.spriteforgeProof.place(x,y),[x,y]);await page.keyboard.down('ArrowUp');await page.waitForTimeout(850)
  const hit=await sample();await page.keyboard.up('ArrowUp');assert.ok(Math.abs(hit.y-expectedY)<.12,JSON.stringify(hit));assert.equal(hit.player.clip,'idle')
  collisions.push({x:hit.x,y:hit.y,clip:hit.player.clip})
 }
 assert.deepEqual(errors,[])
 await page.evaluate(()=>window.spriteforgeProof.place(304,240));await page.waitForTimeout(100)
 const capture=async(file)=>{const uri=await page.evaluate(()=>document.querySelector('canvas').toDataURL('image/png'));await writeFile(file,Buffer.from(uri.split(',')[1],'base64'))}
 await capture(join(out,'actual-native.png'));const screen=decode(await readFile(join(out,'actual-native.png')));assert.deepEqual([screen.w,screen.h],[640,448])
 // Atomic actual rendered tree sample: a few opaque texels on each native source
 // texture, not a separately composited screenshot or generated PNG.
 const candidates={}
 for(const p of treeProps)for(const f of p.animation.frames){const b=decode(Buffer.from(gf[f.image])),points=[];for(let y=0;y<b.h&&points.length<24;y++)for(let x=0;x<b.w&&points.length<24;x++){const at=(y*b.w+x)*4;if(b.data[at+3]===255)points.push({x,y,rgba:[...b.data.subarray(at,at+4)]})}candidates[f.image]=points}
 const readback=await page.evaluate(({candidates,props})=>window.spriteforgeProof.sample().animations.map(a=>({index:a.index,frame:a.frame,points:candidates[a.image].map(p=>({...p,actual:window.spriteforgeProof.pixel(props[a.index].x-props[a.index].anchor[0]+p.x,props[a.index].y-props[a.index].anchor[1]+p.y)}))})),{candidates,props:m.props})
 let pixels=0;for(const r of readback)for(const p of r.points){assert.deepEqual(p.actual,p.rgba);pixels++}
 report.phaser={rows,rooted,treeFrames:grassSeen,treeWraps:grassWrap,collisions,nativeScreenshot:[screen.w,screen.h],treeFramebufferOpaqueSamples:pixels,pageErrors:errors}
 // Optional short real gameplay capture, using native canvas and measured intervals.
 if(process.env.SF_CAPTURE_GAMEPLAY==='1'){
  const framesDir=join(out,'gameplay-frames');await mkdir(framesDir,{recursive:true})
  await page.evaluate(()=>window.spriteforgeProof.place(275,240));await page.keyboard.down('ArrowRight')
  const timestamps=[]
  for(let j=0;j<20;j++){if(j===16)await page.keyboard.up('ArrowRight');timestamps.push(performance.now());await capture(join(framesDir,String(j).padStart(2,'0')+'.png'));await page.waitForTimeout(90)}
  report.phaser.captureFrames=timestamps.length
  report.phaser.captureIntervalsMs=timestamps.map((v,i)=>i+1<timestamps.length?Math.round(timestamps[i+1]-v):120)
 }
 assert.equal(sha(await readFile(source)),report.sourceSha256)
 await writeFile(join(out,'runtime-report.json'),JSON.stringify(report,null,2)+'\n')
 console.log('Phaser actual four walk loops, three animated trees, collision, native framebuffer PASS')
}finally{await browser?.close();await stopServer?.();await app.close();await rm(work,{recursive:true,force:true})}
