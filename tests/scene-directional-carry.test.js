import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {bounds,decode,blit} from '../core/raster.js'
import {scenePhaserProjectFiles} from '../core/scene-phaser-project.js'
import {makeDirectionalCarryScene,facings,actionTags} from '../sample/character-scene-directional-carry-pro/fixture.mjs'
const unpack=r=>unzipSync(Buffer.from(r.data,'base64')),parse=(z,key)=>JSON.parse(Buffer.from(z[key]))
const sha=x=>createHash('sha256').update(x).digest('hex')
const world=(tag,i)=>tag==='floor-pickup'&&i<3||tag==='floor-putdown'&&i>=3

test('Explicit three native carry facings preserve old front and Run runtime bytes, side crops and all authored ownership pixels, portable reopen exact',t=>{
 const f=makeDirectionalCarryScene();t.after(f.close)
 const {e,go,get,front,directional,variants,root,group,propIndex}=f
 const v=()=>e.store.load(f.projectId).row.version,version=v()
 // Exact previous accepted front pilot ZIP hashes, generated from its saved
 // real editable native scene and published evidence; current mode is absent.
 const oldPortable=fs.readFileSync(new URL('../sample/character-scene-carry-pro/evidence/scene-carry.spriteforge',import.meta.url))
 const oldProof=JSON.parse(fs.readFileSync(new URL('../sample/character-scene-carry-pro/evidence/fixture-proof.json',import.meta.url)))
 assert.equal(sha(oldPortable),oldProof.portableHash)
 const oldPid=f.call('project.import_file',{data:oldPortable.toString('base64')}).id
 const expectedOld={godot:'8d2be2d3ba971a3ce76f45468d696dde9f92be0b307bddffefe05e42c9e55e5c',phaser:'40789ba74f5848dfc0d4872dc83cdc606a5eb046f6312f592c0d4d8e40db9fb4'}
 for(const engine of ['godot','phaser']){
  const r=f.call('scene.stage.export',{projectId:oldPid,assetId:oldProof.sceneId,target:engine})
  assert.equal(sha(Buffer.from(r.data,'base64')),expectedOld[engine],engine+' legacy front bytes changed')
 }
 const base=Object.fromEntries(['godot','phaser'].map(target=>[target,unpack(go('scene.stage.export',{scene:front,target}))]))
 const packs=Object.fromEntries(['godot','phaser'].map(target=>[target,unpack(go('scene.stage.export',{scene:directional,target}))]))
 const m=parse(packs.godot,'scene.json');assert.deepEqual(m,parse(packs.phaser,'assets/scene.json'))
 assert.deepEqual(m.props,parse(base.godot,'scene.json').props);assert.equal(m.props.length,13)
 const {carry}=m.player
 assert.deepEqual(carry,{propIndex,carrySpeed:8,facing:'down',floorOffset:[0,2],objectAnchor:[4,6],mode:'three',
  variants:Object.fromEntries(facings.map(d=>{const p=variants[d];return[d,{image:d==='down'?'prop-'+propIndex+'.png':'carry-ground-'+d+'.png',objectAnchor:p.objectAnchor,floorOffset:p.floorOffset,width:p.crop.w,height:p.crop.h}]}))})
 for(const direction of facings){
  const profile=carry.variants[direction]
  assert.deepEqual(decode(Buffer.from(packs.godot[profile.image])),variants[direction].crop)
  assert.deepEqual(packs.godot[profile.image],packs.phaser['assets/'+profile.image])
 }
 for(const name of ['atlas.png','map.json','tileset.json',...m.props.map(p=>p.image),'preview.png'])assert.deepEqual(packs.godot[name],base.godot[name])
 let locomotion=0,actions=0,worldCount=0,held=0
 for(const [direction,view] of Object.entries(m.player.views)){
  const a=get(group[direction]),p=variants[direction]
  for(const [tag,values] of Object.entries(view)){
   const clip=a.clips.find(c=>c.tag===tag);assert.ok(clip)
   assert.equal(values.length,clip.order.length)
   for(const [i,index] of clip.order.entries()){
    const row=values[i],source=e.store.render(a,index),img=decode(Buffer.from(packs.godot[row.image]))
    assert.deepEqual(packs.godot[row.image],packs.phaser['assets/'+row.image])
    assert.equal(row.duration,a.frames[index].duration);assert.equal(row.event||null,a.frames[index].event||null)
    if(!actionTags.includes(tag)){assert.equal(row.ownership,undefined);assert.deepEqual(img,source);locomotion++;continue}
    assert.ok(p);actions++
    const isolated=e.store.render(a,index,p.layer.id),b=bounds(isolated)
    assert.deepEqual(row.objectOffset,[b.x+p.objectAnchor[0]-root[0],b.y+p.objectAnchor[1]-root[1]])
    assert.equal(row.ownership,world(tag,i)?'world':'held')
    if(world(tag,i)){
     worldCount++;const body=structuredClone(a);body.layers.find(l=>l.id===p.layer.id).visible=false
     assert.deepEqual(img,e.store.render(body,index))
     assert.deepEqual(blit({...img,data:Buffer.from(img.data)},isolated),source)
    }else{held++;assert.deepEqual(img,source)}
   }
  }
  for(const tag of actionTags)assert.equal(Boolean(view[tag]),facings.includes(direction))
 }
 assert.equal(locomotion,168);assert.equal(actions,72);assert.equal(worldCount,15);assert.equal(held,57)
 assert.equal(v(),version)
 const saved=go('scene.stage.save',{scene:directional,name:'Three directional carry QA'})
 const portable=Buffer.from(go('project.export_file').data,'base64'),opened=f.call('project.import_file',{data:portable.toString('base64')}).id
 assert.deepEqual(f.call('asset.inspect',{projectId:opened,assetId:saved.assetId}).asset.sceneStage,directional)
 for(const target of ['godot','phaser'])assert.deepEqual(unpack(f.call('scene.stage.export',{projectId:opened,assetId:saved.assetId,target})),packs[target])
 for(const mutate of [
  a=>a.sceneStage.player.carry.mode='all',
  a=>a.sceneStage.player.carry.propIndex=31,
  a=>a.references=a.references.filter(id=>id!==group.left),
 ]){
  const doc=JSON.parse(portable),before=v();mutate(doc.project.assets[saved.assetId])
  assert.equal(e.call('project.import_file',{data:Buffer.from(JSON.stringify(doc)).toString('base64')}).ok,false)
  assert.equal(v(),before)
 }
 for(const tamper of [
  a=>a.clips=a.clips.filter(c=>c.tag!=='floor-putdown'),
  a=>a.clips.find(c=>c.tag==='carry-walk').direction='right',
 ]){
  const doc=JSON.parse(portable),before=v();tamper(doc.project.assets[group.left])
  assert.equal(e.call('project.import_file',{data:Buffer.from(JSON.stringify(doc)).toString('base64')}).ok,false,'Saved native carry side clip corruption accepted')
  assert.equal(v(),before)
 }
 f.assertSourceUnchanged()
 // Malformed generated manifest cases cannot emit a playable Phaser package.
 const rasters=Object.fromEntries(Object.entries(packs.phaser).filter(([n])=>n.startsWith('assets/')).map(([n,b])=>[n.slice(7),b]))
 const make=manifest=>scenePhaserProjectFiles({manifest,map:parse(packs.godot,'map.json'),tileset:parse(packs.godot,'tileset.json'),atlas:rasters['atlas.png'],props:rasters,playerFrames:rasters})
 for(const mutate of [
  m=>delete m.player.carry.variants.left,
  m=>m.player.carry.variants.right.width=0,
  m=>m.player.carry.variants.left.image='fake.png',
  m=>m.player.carry.variants.left.floorOffset=[9,3],
  m=>m.player.views.right['carry-idle'][0].ownership='world',
  m=>m.player.views['down-left']['carry-walk']=m.player.views.left['carry-walk'],
  m=>delete m.player.views.left['floor-putdown'],
 ]){
  const bad=structuredClone(m);mutate(bad);assert.throws(()=>make(bad))
 }
})

test('Three native carry draft rejects unsupported modes, malformed side rig events and mismatched prop without revisions',t=>{
 const f=makeDirectionalCarryScene();t.after(f.close)
 const {e,go,raw,get,group,directional}=f
 const version=()=>e.store.load(f.projectId).row.version
 const patch=p=>({...directional,player:{...directional.player,carry:{...directional.player.carry,...p}}})
 function reject(scene,pattern){
  const before=version()
  for(const [tool,extra] of [['scene.stage.preview',{}],['scene.stage.save',{name:'Rejected directional carry'}],['scene.stage.export',{target:'godot'}]]){
   const r=raw(tool,{scene,...extra});assert.equal(r.ok,false,tool+' accepted invalid configuration')
   if(pattern)assert.match(r.error.message,pattern)
   assert.equal(version(),before)
  }
 }
 for(const cfg of [{mode:'eight'},{mode:'five'},{mode:'all'},{mode:'down'},{carrySpeed:11},{propIndex:31}])reject(patch(cfg))
 const a=get(group.left),c=a.clips.find(x=>x.tag==='floor-pickup'),grasp=c.order[3]
 go('timeline.frame',{assetId:a.id,index:grasp,action:'update',event:'wrong_grasp'})
 reject(directional,/event/i)
 // Old front-only pilot remains usable even when an unsupported side clip
 // is missing or edited; opt-in mode is a distinct contract.
 assert.ok(raw('scene.stage.export',{scene:f.front,target:'godot'}).ok)
 go('timeline.frame',{assetId:a.id,index:grasp,action:'update',event:'crate_grasp'})
 assert.ok(raw('scene.stage.export',{scene:directional,target:'godot'}).ok)
 const hand=a.layers.find(l=>l.name==='Near hand')
 go('timeline.cel',{assetId:a.id,index:grasp,layerId:hand.id,op:'clear'})
 reject(directional,/hand.*contact/i)
 f.assertSourceUnchanged()
})
