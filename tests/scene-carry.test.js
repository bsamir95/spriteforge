import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {unzipSync} from 'fflate'
import {makeNativeCarryScene} from '../sample/character-scene-carry-pro/fixture.mjs'
import {bounds,blit,decode} from '../core/raster.js'
const parse=(files,name)=>JSON.parse(Buffer.from(files[name]))
const unpack=r=>unzipSync(Buffer.from(r.data,'base64'))
const carryTags=['floor-pickup','floor-putdown','carry-idle','carry-walk']
const ownership=(tag,i)=>tag==='floor-pickup'&&i<3||tag==='floor-putdown'&&i>=3?'world':'held'

test('Native carry opt-in preserves the old scene and exact authored frame/prop pixels, permits only the reviewed down-facing action, and reopens',t=>{
 const f=makeNativeCarryScene();t.after(f.close)
 const {e,go,get,base,enabled,layer,root,crateAnchor,floorOffset,propIndex,crop,group}=f
 const version=()=>e.store.load(f.projectId).row.version
 const run=(scene,target)=>unpack(go('scene.stage.export',{scene,target}))
 const before=version()
 const old=Object.fromEntries(['godot','phaser'].map(engine=>[engine,run(base,engine)]))
 // The same opt-out runtime bytes existed before this branch, even if the
 // native linked actor contains additional, unexposed action clips.
 for(const [engine,name] of [['godot','scene-main.gd'],['phaser','game.js']]){
  const previous=unzipSync(fs.readFileSync(new URL('../sample/character-native-action-pro/qa/run-scene/'+engine+'.zip',import.meta.url)))
  assert.deepEqual(Buffer.from(old[engine][name]),Buffer.from(previous[name]))
 }
 const current=Object.fromEntries(['godot','phaser'].map(engine=>[engine,run(enabled,engine)]))
 assert.equal(version(),before)
 const manifest=parse(current.godot,'scene.json'),player=manifest.player
 assert.deepEqual(manifest,parse(current.phaser,'assets/scene.json'))
 assert.deepEqual(player.carry,{propIndex,carrySpeed:8,facing:'down',floorOffset,objectAnchor:crateAnchor})
 assert.deepEqual(manifest.props,parse(old.godot,'scene.json').props)
 assert.deepEqual(decode(Buffer.from(current.godot[manifest.props[propIndex].image])),crop)
 for(const file of ['atlas.png','map.json','tileset.json',...manifest.props.map(p=>p.image)])
  assert.deepEqual(Buffer.from(current.godot[file]),Buffer.from(old.godot[file]))
 assert.deepEqual(Buffer.from(current.godot['preview.png']),Buffer.from(old.godot['preview.png']))
 const live=get(group.down),body=structuredClone(live);body.layers.find(l=>l.id===layer.id).visible=false
 let actionFrames=0,worldFrames=0,heldFrames=0,locomotionFrames=0
 for(const [direction,view] of Object.entries(player.views)){
  const asset=get(group[direction])
  for(const [tag,sequence] of Object.entries(view)){
   const clip=asset.clips.find(c=>c.tag===tag)
   assert.ok(clip);assert.equal(sequence.length,clip.order.length)
   for(const [i,index] of clip.order.entries()){
    const row=sequence[i],source=e.store.render(asset,index)
    assert.equal(row.duration,asset.frames[index].duration);assert.equal(row.event||null,asset.frames[index].event||null)
    const pixels=decode(Buffer.from(current.godot[row.image]))
    assert.deepEqual(Buffer.from(current.godot[row.image]),Buffer.from(current.phaser['assets/'+row.image]))
    if(!carryTags.includes(tag)){
     assert.deepEqual(pixels,source);assert.equal(row.ownership,undefined);locomotionFrames++
    }else{
     assert.equal(direction,'down');actionFrames++
     const isolated=e.store.render(asset,index,layer.id),box=bounds(isolated)
     assert.deepEqual(row.objectOffset,[box.x-root[0]+crateAnchor[0],box.y-root[1]+crateAnchor[1]])
     const own=ownership(tag,i);assert.equal(row.ownership,own)
     if(own==='world'){
      worldFrames++;const expected=e.store.render(body,index)
      assert.deepEqual(pixels,expected)
      assert.deepEqual(blit({...expected,data:Buffer.from(expected.data)},isolated),source)
     }else{
      heldFrames++;assert.deepEqual(pixels,source)
     }
    }
   }
  }
  if(direction!=='down')for(const tag of carryTags)assert.ok(!view[tag])
 }
 assert.equal(locomotionFrames,168)
 assert.equal(actionFrames,24);assert.equal(worldFrames,5);assert.equal(heldFrames,19)
 assert.deepEqual(player.views.down['floor-pickup'].flatMap(f=>f.event?[f.event]:[]),['crate_grasp','crate_lifted'])
 assert.deepEqual(player.views.down['floor-putdown'].flatMap(f=>f.event?[f.event]:[]),['crate_grounded','crate_release'])
 assert.deepEqual(player.clips,parse(old.godot,'scene.json').player.clips)
 const saved=go('scene.stage.save',{scene:enabled,name:'Native carry QA scene'})
 const portable=go('project.export_file'),pid=f.call('project.import_file',{data:portable.data}).id
 const reopened=f.call('asset.inspect',{projectId:pid,assetId:saved.assetId}).asset.sceneStage
 assert.deepEqual(reopened,enabled)
 const reopenedPack=unpack(f.call('scene.stage.export',{projectId:pid,assetId:saved.assetId,target:'godot'}))
 assert.deepEqual(reopenedPack,current.godot)
 // Portable import must reject tampered saved carry references/config before
 // creating a project; the original saved scene stays usable.
 const rawPortable=Buffer.from(portable.data,'base64')
 for(const tamper of [
  a=>a.sceneStage.player.carry.propIndex=31,
  a=>a.sceneStage.player.carry.carrySpeed=99,
  a=>a.references=a.references.filter(id=>id!==group.up),
  a=>a.references=a.references.filter(id=>id!==f.crateId),
 ]){
  const doc=JSON.parse(rawPortable),beforeBad=version();tamper(doc.project.assets[saved.assetId])
  const r=e.call('project.import_file',{data:Buffer.from(JSON.stringify(doc)).toString('base64')})
  assert.equal(r.ok,false,'Malformed saved carry archive accepted')
  assert.equal(version(),beforeBad)
 }
 assert.deepEqual(get(saved.assetId).sceneStage,enabled)
 f.assertSourceUnchanged()
})

test('Malformed native carry inputs reject atomically without mutating source or enabling an unsupported action',t=>{
 const f=makeNativeCarryScene();t.after(f.close)
 const {e,raw,go,get,base,enabled,propIndex,crateId,group}=f
 const version=()=>e.store.load(f.projectId).row.version
 const draft=patch=>({...enabled,player:{...enabled.player,...patch}})
 function reject(scene,pattern){
  const before=version()
  for(const [tool,o] of [['scene.stage.preview',{scene}],['scene.stage.save',{scene,name:'Invalid carry'}],['scene.stage.export',{scene,target:'godot'}]]){
   const r=raw(tool,o);assert.equal(r.ok,false,tool+' accepted invalid scene')
   if(pattern)assert.match(r.error.message,pattern)
   assert.equal(version(),before)
  }
 }
 for(const config of [
  {carrySpeed:11,propIndex},{carrySpeed:0,propIndex},{carrySpeed:8,propIndex:31},{carrySpeed:8,propIndex:0},
 ])reject(draft({carry:config}))
 for(const patch of [{directionMode:undefined},{anchorMode:undefined},{walkSpeed:undefined},{walkProjectionY:undefined}])reject(draft(patch))
 const alterProp=patch=>({...enabled,props:enabled.props.map((p,i)=>i===propIndex?{...p,...patch}:p)})
 reject(alterProp({anchor:[3,6]}),/prop.*(match|anchor)/i)
 reject(alterProp({assetId:enabled.props[0].assetId}))
 reject(alterProp({collision:{width:4,height:4}}))
 reject(alterProp({x:1}))
 reject(alterProp({x:146,y:210}),/approach|collision/i)
 // One pixel differs from approved native isolated prop despite same size.
 const bad=go('asset.duplicate',{assetId:crateId,name:'Invalid almost-identical crate'}).assetId
 go('draw.set_pixel',{assetId:bad,x:4,y:2,color:'#ff00ff'})
 reject(alterProp({assetId:bad}),/match/i)
 // Actual clip event corruption must not be silently ignored.
 const actor=get(group.down),clip=actor.clips.find(x=>x.tag==='floor-pickup'),grasp=clip.order[3]
 assert.equal(actor.frames[grasp].event,'crate_grasp')
 go('timeline.frame',{assetId:actor.id,index:grasp,action:'update',event:'not_grasp'})
 reject(enabled,/event/i)
 const ordinary=raw('scene.stage.export',{scene:base,target:'godot'})
 assert.ok(ordinary.ok,'Unenabled carry clips cannot affect valid ordinary Run scene')
 go('timeline.frame',{assetId:actor.id,index:grasp,action:'update',event:'crate_grasp'})
 assert.ok(raw('scene.stage.export',{scene:enabled,target:'godot'}).ok)
 f.assertSourceUnchanged()
})
