import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises'
import {dirname,join,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {tmpdir} from 'node:os'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {studio} from '../../sdk.js'
import {decode} from '../../core/raster.js'
import {unzipSync} from 'fflate'
const [sourceArg,outputArg]=process.argv.slice(2)
assert.ok(sourceArg&&outputArg,'Usage: node scripts/pro-reference-environment-combined/export-godot.mjs <combined.spriteforge> <proof-directory>')
const src=resolve(sourceArg),out=resolve(outputArg)
await mkdir(out,{recursive:true})
const repo=resolve(dirname(fileURLToPath(import.meta.url)),'../..')
const sourceCommit=spawnSync('git',['rev-parse','--short','HEAD'],{cwd:repo,encoding:'utf8'}).stdout?.trim()||null
const sha=b=>createHash('sha256').update(b).digest('hex'),bytes=s=>Buffer.from(s,'base64')
const original=await readFile(src),app=studio({database:':memory:'}),work=await mkdtemp(join(tmpdir(),'sf-combined-run-'))
const results={inputSha256:sha(original),sourceCommit,scope:'Actual editable scene with existing native compact player and wind grass; no new art.'}
try{
 const pid=(await app.call('project.import_file',{data:original.toString('base64')})).result.id
 const call=async(tool,args={})=>(await app.call(tool,{projectId:pid,...args})).result
 const prior=JSON.parse(bytes((await call('project.export_file')).data)).project
 const sceneAsset=Object.values(prior.assets).find(a=>a.name==='Willow combined · reference shapes, compact player and wind grass')
 assert.ok(sceneAsset)
 const scene=structuredClone(sceneAsset.sceneStage);scene.player.runSpeed=48
 assert.equal(scene.player.walkSpeed,20);assert.equal(scene.player.anchorMode,'authored')
 const sceneId=(await call('scene.stage.save',{scene,name:'Willow combined · Walk and Run verified'})).assetId
 assert.notEqual(sceneId,sceneAsset.id)
 const portable=bytes((await call('project.export_file')).data),now=JSON.parse(portable).project
 for(const [id,a] of Object.entries(prior.assets))assert.deepEqual(now.assets[id],a,'old asset '+id)
 await writeFile(join(out,'combined-run.spriteforge'),portable)
 const paths={},archives={}
 for(const target of ['godot','phaser']){
  const data=bytes((await call('scene.stage.export',{assetId:sceneId,target})).data),files=unzipSync(data),dir=paths[target]=join(work,target);archives[target]=files
  await writeFile(join(out,target+'.zip'),data)
  for(const [name,b] of Object.entries(files)){const path=join(dir,name);await mkdir(dirname(path),{recursive:true});await writeFile(path,b)}
 }
 const gf=archives.godot,pf=archives.phaser,m=JSON.parse(Buffer.from(gf['scene.json']))
 assert.deepEqual(m,JSON.parse(Buffer.from(pf['assets/scene.json'])))
 assert.deepEqual(m.player.anchor,[16,29]);assert.equal(m.player.runSpeed,48);assert.equal(m.player.walkSpeed,20)
 const sourceActor=prior.assets[scene.player.assetId],dims=[32,32],expected={}
 let count=0,decorCount=0
 for(const [direction,view] of Object.entries(m.player.views)){
  const assetId=sourceActor.directionSet.members[direction],asset=prior.assets[assetId]
  for(const [tag,frames] of Object.entries(view)){
   const order=asset.clips.find(c=>c.tag===tag)?.order??asset.frames.flatMap((f,i)=>f.tag===tag?[i]:[])
   assert.equal(order.length,frames.length)
   for(const [j,f] of frames.entries()){
    const native=bytes((await call('render.preview',{assetId,frame:order[j]})).data)
    assert.deepEqual(Buffer.from(gf[f.image]),native);assert.deepEqual(Buffer.from(pf['assets/'+f.image]),native)
    assert.equal(f.duration,asset.frames[order[j]].duration);assert.equal(f.event,asset.frames[order[j]].event??undefined)
    const raster=decode(native);assert.deepEqual([raster.w,raster.h],dims);expected[f.image]=sha(raster.data);count++
   }
  }
 }
 assert.equal(count,60)
 for(const [i,p] of m.props.entries())if(p.animation){
  const source=scene.props[i],a=prior.assets[source.assetId],clip=a.clips.find(c=>c.tag===p.animation.tag),order=clip.order??a.frames.flatMap((f,j)=>f.tag===p.animation.tag?[j]:[])
  assert.equal(p.animation.phaseMs,source.animation.phaseMs)
  for(const [j,f] of p.animation.frames.entries()){
   const native=bytes((await call('render.preview',{assetId:source.assetId,frame:order[j]})).data)
   assert.deepEqual(Buffer.from(gf[f.image]),native);assert.deepEqual(Buffer.from(pf['assets/'+f.image]),native)
   assert.equal(f.duration,a.frames[order[j]].duration);expected[f.image]=sha(decode(native).data);decorCount++
  }
 }
 // Compare terrain, props and frame files that existed in the earlier scene export.
 const old=unzipSync(bytes((await call('scene.stage.export',{assetId:sceneAsset.id,target:'godot'})).data))
 for(const name of ['atlas.png','map.json','tileset.json','terrain.png'])if(old[name])assert.deepEqual(gf[name],old[name],name)
 for(const [name,data] of Object.entries(old))if(/^prop-.*\.png$/.test(name))assert.deepEqual(gf[name],data,name)
 assert.deepEqual(m.props,JSON.parse(Buffer.from(old['scene.json'])).props)
 assert.equal(sha(await readFile(src)),results.inputSha256)
 await writeFile(join(out,'preview.png'),Buffer.from(gf['preview.png']))
 results.export={oldAssetsRawExact:Object.keys(prior.assets).length,playerFrameOccurrences:count,grassFrameOccurrences:decorCount,terrainAndPropsUnchanged:true,sourceUnchanged:true,nativeExportExact:true,sceneId,godotSha256:sha(await readFile(join(out,'godot.zip'))),phaserSha256:sha(await readFile(join(out,'phaser.zip')))}
 await writeFile(join(out,'export-report.json'),JSON.stringify(results,null,2)+'\n')
 // Test the exported Godot scene, actual input event, physics, texture hashes.
 const gd=`extends SceneTree
func _initialize() -> void:
    run.call_deferred()
func shift(pressed: bool) -> void:
    var key := InputEventKey.new()
    key.physical_keycode = KEY_SHIFT
    key.pressed = pressed
    Input.parse_input_event(key)
func hash_texture(tex: Texture2D) -> String:
    var image := tex.get_image()
    image.convert(Image.FORMAT_RGBA8)
    var ctx := HashingContext.new()
    ctx.start(HashingContext.HASH_SHA256)
    ctx.update(image.get_data())
    var hash := ctx.finish().hex_encode()
    var file := FileAccess.open("res://runtime-pixels/" + hash + ".rgba", FileAccess.WRITE)
    file.store_buffer(image.get_data())
    file.close()
    return hash
func run() -> void:
    var stage = load("res://scene-main.tscn").instantiate()
    root.add_child(stage)
    await process_frame
    stage.test_mode = true
    var proofs := []
    var grass_start := {}
    for item: Dictionary in stage.live_props:
        grass_start[item.index] = item.frame
    var changed := {}
    for direction: Vector2 in [Vector2.RIGHT,Vector2.DOWN,Vector2.LEFT,Vector2.UP]:
        stage.test_direction = Vector2.ZERO
        shift(false)
        await physics_frame
        stage.player.position = Vector2(208,176)
        await physics_frame
        var initial: Vector2 = stage.player.position
        stage.test_direction = direction
        for i in range(15):
            await physics_frame
        var walk: Vector2 = stage.player.position - initial
        var before: Vector2 = stage.player.position
        var walk_name: String = String(stage.player_sprite.animation)
        var walk_frame: int = stage.player_sprite.frame
        var walk_hash := hash_texture(stage.player_sprite.sprite_frames.get_frame_texture(stage.player_sprite.animation,walk_frame))
        shift(true)
        var frames := {}
        for i in range(24):
            await physics_frame
            if str(stage.player_sprite.animation).ends_with("_run"):
                frames[stage.player_sprite.frame] = hash_texture(stage.player_sprite.sprite_frames.get_frame_texture(stage.player_sprite.animation,stage.player_sprite.frame))
            for item: Dictionary in stage.live_props:
                if item.frame != grass_start[item.index]:
                    changed[item.index] = true
        var dist: Vector2 = stage.player.position - before
        var run_name: String = String(stage.player_sprite.animation)
        proofs.append({"walk":[walk.x,walk.y],"walkClip":walk_name,"walkFrame":walk_frame,"walkHash":walk_hash,"run":[dist.x,dist.y],"runClip":run_name,"frames":frames,"shift":Input.is_action_pressed(&"spriteforge_run")})
        shift(false)
        stage.test_direction = Vector2.ZERO
        for i in range(4):
            await physics_frame
        proofs[-1]["released"] = String(stage.player_sprite.animation)
    stage.player.position = Vector2(5,176)
    stage.test_direction = Vector2.LEFT
    shift(true)
    for i in range(20):
        await physics_frame
    var grass := []
    for item: Dictionary in stage.live_props:
        grass.append({"index":item.index,"frame":item.frame,"hash":hash_texture(item.sprite.texture)})
    print("COMBINED ", JSON.stringify({"rows":proofs,"grassChanged":changed.keys(),"grass":grass,"blockedX":stage.player.position.x,"blockedClip":String(stage.player_sprite.animation)}))
    shift(false)
    quit()
`
 const gdir=paths.godot;await mkdir(join(gdir,'runtime-pixels'));await writeFile(join(gdir,'combined-proof.gd'),gd)
 const godot=process.env.GODOT||'godot',env={...process.env,XDG_DATA_HOME:gdir,XDG_CACHE_HOME:gdir,XDG_CONFIG_HOME:gdir}
 const runG=(args)=>spawnSync(godot,['--headless','--path',gdir,...args],{encoding:'utf8',timeout:120000,env})
 const imp=runG(['--editor','--import','--quit']);assert.equal(imp.status,0,imp.stderr+'\n'+imp.stdout+'\n'+imp.error?.message)
 const ran=runG(['--fixed-fps','60','--script','res://combined-proof.gd'])
 await writeFile(join(out,'godot-runtime.log'),ran.stdout+'\n'+ran.stderr)
 assert.equal(ran.status,0,ran.stderr+'\n'+ran.stdout)
 const g=JSON.parse(ran.stdout.split('\n').find(l=>l.startsWith('COMBINED '))?.slice(9)??'null')
 const importDiagnostics=[]
 async function verifyTexture(name,hash){
  const raw=await readFile(join(gdir,'runtime-pixels',hash+'.rgba')),native=decode(Buffer.from(gf[name])).data
  assert.equal(raw.length,native.length)
  assert.equal(sha(raw),hash)
  let changedVisible=0,changedAlpha=0,changedHiddenRGB=0
  for(let i=0;i<raw.length;i+=4){
   if(raw[i+3]!==native[i+3])changedAlpha++
   if(!raw.subarray(i,i+3).equals(native.subarray(i,i+3))){
    if(raw[i+3]||native[i+3])changedVisible++
    else changedHiddenRGB++
   }
  }
  const info={name,hash,rawExportHash:sha(native),changedVisible,changedAlpha,changedHiddenRGB}
  importDiagnostics.push(info)
  await writeFile(join(out,'godot-import-rgba-diagnostics.json'),JSON.stringify(importDiagnostics,null,2)+'\n')
  // Godot's default imported alpha border may expand RGB only underneath
  // zero alpha. Check and disclose actual differences; never accept visible or alpha changes.
  assert.equal(changedAlpha,0,JSON.stringify(info))
  assert.equal(changedVisible,0,JSON.stringify(info))
 }
 assert.ok(g);const dirs=['right','down','left','up'],vecs=[[1,0],[0,1],[-1,0],[0,-1]]
 for(const [i,r] of g.rows.entries()){
  assert.equal(r.walkClip,dirs[i]+'_walk');assert.equal(r.runClip,dirs[i]+'_run');assert.equal(r.released,dirs[i]+'_idle');assert.equal(r.shift,true)
  for(let j=0;j<2;j++){
   assert.ok(Math.abs(r.walk[j]-5*vecs[i][j])<.1,JSON.stringify(r))
   assert.ok(Math.abs(r.run[j]-19.2*vecs[i][j])<.6,JSON.stringify(r))
  }
  await verifyTexture(m.player.views[dirs[i]].walk[r.walkFrame].image,r.walkHash)
  assert.ok(Object.keys(r.frames).length>=2)
  for(const [k,h] of Object.entries(r.frames))await verifyTexture(m.player.views[dirs[i]].run[k].image,h)
 }
 assert.ok(g.grassChanged.length>0);for(const r of g.grass)assert.equal(r.hash,expected[m.props[r.index].animation.frames[r.frame].image])
 assert.ok(Math.abs(g.blockedX-5)<.05);assert.equal(g.blockedClip,'left_idle')
 results.godot={...g,importDiagnostics};await writeFile(join(out,'godot-report.json'),JSON.stringify(results,null,2)+'\n')
 console.log('Godot actual combined PASS',g.grassChanged.length,'grass phases')
}finally{await app.close();await rm(work,{recursive:true,force:true})}
