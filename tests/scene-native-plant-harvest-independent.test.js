import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Engine} from '../core/index.js'
import {bitmap,decode,png,bounds,blit} from '../core/raster.js'

import {validateCultivationContract,validateCultivationRasters} from '../core/phaser-scene/cultivation-patch.js'

const source=new URL('../sample/scene-native-three-field-pro/evidence/scene-three-field.spriteforge',import.meta.url)
const sourceProof=JSON.parse(readFileSync(new URL('../sample/scene-native-three-field-pro/evidence/fixture-proof.json',import.meta.url)))
const sha=b=>createHash('sha256').update(b).digest('hex')
const bytes=r=>Buffer.from(r.data,'base64')
const unpack=r=>unzipSync(bytes(r))
const clip=(a,name)=>a.clips.find(c=>c.tag===name)
const layer=(a,name)=>a.layers.find(l=>l.name===name).id
const rasterEqual=(a,b)=>assert.deepEqual(a,b)
const pixels=b=>Array.from({length:1024},(_,i)=>i).filter(i=>b.data[i*4+3])
function translated(im,dx=-8,dy=-12){
 const result=bitmap(32,32)
 for(const i of pixels(im)){
  const x=i%32+dx,y=Math.floor(i/32)+dy
  assert.ok(x>=0&&x<32&&y>=0&&y<32,'source must not crop')
  assert.equal(im.data[i*4+3],255)
  result.data.set(im.data.subarray(i*4,i*4+4),(y*32+x)*4)
 }
 return result
}
// Independent compositing oracle for editable layer ownership. Runtime PNGs
// omit only world-owned settled seed/crop pixels to avoid double ownership;
// source project and its original frames must remain intact.
function actorWithoutWorldForFrame(e,a,index,tag,i,seedSettled){
 const f=a.frames[index],im=bitmap(32,32),original=bitmap(32,32)
 const seedPixels=new Set(pixels(seedSettled))
 for(const id of f.layerOrder??a.layers.map(l=>l.id)){
  const l=a.layers.find(l=>l.id===id)
  if(!l.visible||!l.opacity||f.overrides?.[id]?.opacity===0)continue
  const layerImage=e.store.render(a,index,id)
  blit(original,layerImage)
  if(tag==='harvest'&&i<3&&l.name==='Harvest planted turnip')continue
  if(tag==='plant'&&i>=3&&l.name==='Planting seed'){
   const editable={...layerImage,data:Buffer.from(layerImage.data)}
   for(const index of seedPixels)editable.data.fill(0,index*4,index*4+4)
   blit(im,editable)
  }else blit(im,layerImage)
 }
 rasterEqual(original,e.store.render(a,index))
 return im
}
function fixture(t){
 const raw=readFileSync(source);assert.equal(sha(raw),sourceProof.portableSha)
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
 const projectId=call('project.import_file',{data:raw.toString('base64')}).id
 const go=(tool,args={})=>call(tool,{projectId,...args}),fail=(tool,args={})=>assert.equal(e.call(tool,{projectId,...args}).ok,false,tool)
 const project=()=>e.store.load(projectId).p,oldId=sourceProof.newSceneId,old=structuredClone(project().assets[oldId].sceneStage)
 const a=project().assets[old.player.assetId],plant=clip(a,'plant'),harvest=clip(a,'harvest')
 assert.ok(plant&&harvest)
 const render=(index,name)=>e.store.render(a,index,layer(a,name))
 const seedSettled=render(plant.order[4],'Planting seed'),cropFirst=render(harvest.order[0],'Harvest planted turnip')
 const seed=translated(seedSettled),crop=translated(cropFirst)
 assert.ok(bounds(seed)&&bounds(crop))
 const add=(name,im)=>go('image.import',{name,png:png(im).toString('base64'),category:'Props'}).assetId
 const seedAssetId=add('Independent native seed',seed),cropAssetId=add('Independent native crop',crop)
 const scene=structuredClone(old)
 scene.player.field.cultivation={seedAssetId,cropAssetId,ripeCells:structuredClone(old.player.field.cells)}
 return {e,go,call,fail,project,projectId,oldId,old,a,plant,harvest,render,seed,crop,seedSettled,cropFirst,seedAssetId,cropAssetId,add,scene,raw}
}
test('native cultivation uses exact authored down-only seed/crop layers and preserves old engine bytes',t=>{
 const f=fixture(t),{scene,a,plant,harvest,render}=f,old=structuredClone(f.old)
 const oldExport=Object.fromEntries(['godot','phaser'].map(target=>[target,bytes(f.go('scene.stage.export',{assetId:f.oldId,target}))]))
 for(const [target,zip] of Object.entries(oldExport))assert.equal(sha(zip),sourceProof.newExports[target])
 old.player.field.mode='down-right'
 const legacy=Object.fromEntries(['godot','phaser'].map(target=>[target,bytes(f.go('scene.stage.export',{scene:old,target}))]))
 for(const [target,zip] of Object.entries(legacy))assert.equal(sha(zip),sourceProof.oldSceneExportsExact[target])
 const nonRipe=structuredClone(scene);nonRipe.player.field.cultivation.ripeCells=[]
 assert.equal(f.go('scene.stage.preview',{scene:nonRipe}).data,f.go('scene.stage.preview',{assetId:f.oldId}).data)
 assert.notEqual(f.go('scene.stage.preview',{scene}).data,f.go('scene.stage.preview',{scene:nonRipe}).data)
 const g=unpack(f.go('scene.stage.export',{scene,target:'godot'})),ph=unpack(f.go('scene.stage.export',{scene,target:'phaser'}))
 assert.deepEqual(g['scene.json'],ph['assets/scene.json'])
 const m=JSON.parse(Buffer.from(g['scene.json'])),cfg=m.player.field.cultivation
 assert.deepEqual(cfg.ripeCells,scene.player.field.cultivation.ripeCells)
 assert.equal(cfg.seedImage,'field-seed.png');assert.equal(cfg.cropImage,'field-crop.png')
 for(const [file,im] of [[cfg.seedImage,f.seed],[cfg.cropImage,f.crop]]){
  rasterEqual(decode(Buffer.from(g[file])),im)
  assert.deepEqual(g[file],ph['assets/'+file])
 }
 const transfer=harvest.order[3]
 rasterEqual(render(transfer,'Harvest held turnip'),f.cropFirst)
 assert.equal(pixels(render(transfer,'Harvest planted turnip')).length,0)
 for(const index of harvest.order.slice(0,3)){
  assert.equal(pixels(render(index,'Harvest held turnip')).length,0)
  rasterEqual(render(index,'Harvest planted turnip'),f.cropFirst)
 }
 for(const index of harvest.order.slice(3))assert.equal(pixels(render(index,'Harvest planted turnip')).length,0)
 for(const [tag,event,order] of [['plant','plant_seed',plant.order],['harvest','harvest_grasp',harvest.order]]){
  const profile=cfg.actions[tag]
  assert.equal(profile.event,event)
  assert.deepEqual(profile.root,[8,16])
  const world=tag==='plant'?f.seedSettled:f.cropFirst
  const expected=pixels(world).map(index=>[index%32-16,Math.floor(index/32)-28]).sort((a,b)=>a[1]-b[1]||a[0]-b[0])
  assert.deepEqual(profile.offsets,expected)
  const frames=m.player.views.down['field-'+tag]
  assert.equal(frames.length,7)
  assert.deepEqual(frames.flatMap((x,i)=>x.event?[[i,x.event]]:[]),[[3,event]])
  for(const [i,entry] of frames.entries()){
   assert.equal(entry.duration,a.frames[order[i]].duration)
   const observed=decode(Buffer.from(g[entry.image]))
   rasterEqual(observed,actorWithoutWorldForFrame(f.e,a,order[i],tag,i,f.seedSettled))
   if(tag==='plant'&&i>=3&&i<=5||tag==='harvest'&&i<3){
    const worldBehind=tag==='plant'?f.seedSettled:f.cropFirst
    rasterEqual(blit(blit(bitmap(32,32),worldBehind),observed),f.e.store.render(a,order[i]))
   }
   assert.deepEqual(g[entry.image],ph['assets/'+entry.image])
  }
  for(const [direction,views] of Object.entries(m.player.views))if(direction!=='down')assert.equal(views['field-'+tag],undefined)
 }
 validateCultivationContract(m)
 validateCultivationRasters(m,image=>decode(Buffer.from(g[image])))
 const badManifests=[
  q=>q.player.field.cultivation.actions.plant.offsets.push(q.player.field.cultivation.actions.plant.offsets[0]),
  q=>q.player.field.cultivation.actions.harvest.root=[31,31],
  q=>q.player.views.left['field-plant']=q.player.views.down['field-plant'],
  q=>q.player.views.down['field-harvest'][3].event='harvest_fake',
  q=>q.player.field.cultivation.extraState='instant-growth',
 ]
 for(const mutate of badManifests){const bad=structuredClone(m);mutate(bad);assert.throws(()=>validateCultivationContract(bad))}
 const partial=translated(f.seedSettled);partial.data[pixels(partial)[0]*4+3]=128
 assert.throws(()=>validateCultivationRasters(m,image=>image===cfg.seedImage?partial:decode(Buffer.from(g[image]))))
 const displaced=translated(f.cropFirst,-8,-11)
 assert.throws(()=>validateCultivationRasters(m,image=>image===cfg.cropImage?displaced:decode(Buffer.from(g[image]))))
 for(const [target,zip] of Object.entries(oldExport))assert.deepEqual(bytes(f.go('scene.stage.export',{assetId:f.oldId,target})),zip)
 for(const [target,zip] of Object.entries(legacy))assert.deepEqual(bytes(f.go('scene.stage.export',{scene:old,target})),zip)
 assert.deepEqual(readFileSync(source),f.raw)
})

test('cultivation rejects malformed configuration and source, survives selected project reopen exactly',t=>{
 const f=fixture(t)
 const wrong=translated(f.cropFirst,-1,-12),wrongId=f.add('Crop crossing four-pixel fringe',wrong)
 const recolor=translated(f.seedSettled);const ix=pixels(recolor)[0];recolor.data[ix*4]^=1
 const recolorId=f.add('Incorrect seed material',recolor)
 const before=f.e.call('workspace.inspect',{projectId:f.projectId}).version
 const beforeState=JSON.stringify(f.project())
 const mutations=[
  s=>s.player.field.cultivation.ripeCells.push(s.player.field.cells[0]),
  s=>s.player.field.cultivation.ripeCells=[[0,0]],
  s=>s.player.field.cultivation.seedAssetId=s.player.field.cultivation.cropAssetId,
  s=>s.player.field.cultivation.seedAssetId=s.player.field.dugAssetId,
  s=>s.player.field.cultivation.seedAssetId=recolorId,
  s=>s.player.field.cultivation.cropAssetId=wrongId,
  s=>s.player.field.cultivation.futureAction='instant-growth',
  s=>s.player.field.mode='eight',
 ]
 for(const mutate of mutations){const scene=structuredClone(f.scene);mutate(scene);f.fail('scene.stage.save',{scene})}
 assert.equal(f.e.call('workspace.inspect',{projectId:f.projectId}).version,before)
 assert.equal(JSON.stringify(f.project()),beforeState)
 const saved=f.go('scene.stage.save',{scene:f.scene,name:'Independent cultivation scene'})
 const selected=f.go('project.export_file',{assetIds:[saved.assetId]})
 for(const id of [saved.assetId,f.seedAssetId,f.cropAssetId])assert.ok(selected.selection.retainedAssetIds.includes(id))
 assert.ok(!selected.selection.retainedAssetIds.includes(wrongId))
 const archive=JSON.parse(bytes(selected))
 const dest=f.call('project.import_file',{data:selected.data}).id
 for(const target of ['godot','phaser']){
  const expected=f.go('scene.stage.export',{assetId:saved.assetId,target}).data
  assert.equal(f.call('scene.stage.export',{projectId:dest,assetId:saved.assetId,target}).data,expected)
 }
 const malformed=[
  a=>{const s=a.project.assets[saved.assetId];s.references=s.references.filter(id=>id!==f.cropAssetId)},
  a=>{const d=a.project.assets[f.a.id];delete d.frames[clip(d,'plant').order[3]].event},
  a=>{const d=a.project.assets[f.a.id];clip(d,'harvest').loop=true},
  a=>{const d=a.project.assets[f.a.id];clip(d,'harvest').direction='left'},
  a=>{const d=a.project.assets[f.a.id];d.frames[clip(d,'plant').order[1]].event='plant_seed'},
  a=>{const d=a.project.assets[f.a.id];const h=clip(d,'harvest');d.frames[h.order[0]].overrides[layer(d,'Harvest held turnip')]=d.frames[h.order[3]].overrides[layer(d,'Harvest held turnip')]},
 ]
 const version=f.e.call('workspace.inspect',{projectId:f.projectId}).version
 for(const mutate of malformed){
  const a=structuredClone(archive);mutate(a)
  const r=f.e.call('project.import_file',{data:Buffer.from(JSON.stringify(a)).toString('base64')})
  assert.equal(r.ok,false,'malformed cultivation archive accepted')
 }
 assert.equal(f.e.call('workspace.inspect',{projectId:f.projectId}).version,version)
 assert.deepEqual(readFileSync(source),f.raw)
})
