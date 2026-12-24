import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Engine} from '../core/index.js'
import {decode} from '../core/raster.js'
const at=p=>new URL('../sample/'+p,import.meta.url)
const read=p=>readFileSync(at(p))
const sha=data=>createHash('sha256').update(data).digest('hex')
const bytes=result=>Buffer.from(result.data,'base64')
const frozenProof=JSON.parse(read('character-scene-field-pro/evidence/runtime/fixture-proof.json'))
const leftProof=JSON.parse(read('character-native-field-pro/left-integrated/proof.json'))

// The original portable scene stays byte-identical; the real 420-frame
// actor archive is imported separately to verify all native pixel blobs. The
// disposable Store represents the edited live project without bypassing
// either portable input or output's unchanged byte caps.
function fixture(){
 const e=new Engine(':memory:')
 const call=(t,args={})=>{const r=e.call(t,args);assert.ok(r.ok,t+': '+JSON.stringify(r.error));return r.result}
 const sceneRaw=read('scene-editable-closure-pro/evidence/field-selected.spriteforge')
 const actorRaw=read('character-native-field-pro/left-integrated/interaction-actions.spriteforge')
 assert.equal(sha(actorRaw),leftProof.projectHash)
 const projectId=call('project.import_file',{data:sceneRaw.toString('base64')}).id
 const actorId=call('project.import_file',{data:actorRaw.toString('base64')}).id
 const {p,row}=e.store.load(projectId),actor=e.store.load(actorId).p
 const saved=Object.values(p.assets).find(a=>a.sceneStage?.player?.field)
 assert.equal(saved.sceneStage.player.field.mode,'down-right')
 const old=structuredClone(saved.sceneStage)
 // Check frozen legacy ZIPs before adding new source tracks.
 for(const target of ['godot','phaser']){
   const result=call('scene.stage.export',{projectId,assetId:saved.id,target})
   assert.equal(sha(bytes(result)),frozenProof[target+'ZipHash'])
 }
 for(const id of Object.values(leftProof.group))p.assets[id]={...structuredClone(actor.assets[id]),projectId}
 e.store.save(p,row,'QA fixture: exact 420 native actor')
 const go=(t,o={})=>call(t,{...o,projectId})
 const raw=(t,o={})=>e.call(t,{...o,projectId})
 const scene=structuredClone(old);scene.player.field.mode='down-left-right'
 return {e,call,go,raw,projectId,old,scene,saved,leftId:leftProof.group.left}
}

test('three-facing native field uses authored left pixels/contact, preserves old ZIPs, and selected save reopens exact',()=>{
 const f=fixture()
 try{
   const before=f.e.store.load(f.projectId)
   // New source actor does not change old down/right exports.
   for(const target of ['godot','phaser'])assert.equal(sha(bytes(f.go('scene.stage.export',{scene:f.old,target}))),frozenProof[target+'ZipHash'])
   const original=f.go('scene.stage.preview',{scene:f.old})
   const preview=f.go('scene.stage.preview',{scene:f.scene})
   assert.equal(original.data,preview.data)
   const g=unzipSync(bytes(f.go('scene.stage.export',{scene:f.scene,target:'godot'})))
   const p=unzipSync(bytes(f.go('scene.stage.export',{scene:f.scene,target:'phaser'})))
   assert.deepEqual(g['scene.json'],p['assets/scene.json'])
   const manifest=JSON.parse(Buffer.from(g['scene.json']))
   assert.equal(manifest.player.field.mode,'down-left-right')
   assert.deepEqual(manifest.player.field.views,{
    down:{dig:[[8,3],[9,3],[10,3]],water:[[10,1],[11,1],[12,1],[13,1]]},
    left:{dig:[[-14,3],[-13,3],[-12,3]],water:[[-13,2],[-12,2],[-11,2],[-10,2]]},
    right:{dig:[[11,3],[12,3],[13,3]],water:[[10,2],[11,2],[12,2],[13,2]]}
   })
   for(const d of ['down','left','right']){
    const a=before.p.assets[leftProof.group[d]]
    for(const [tag,event] of [['dig','dig_ground'],['water','pour']]){
      const clip=a.clips.find(c=>c.tag===tag),frames=manifest.player.views[d]['field-'+tag]
      assert.equal(frames.length,clip.order.length)
      assert.deepEqual(frames.flatMap((x,i)=>x.event?[[i,x.event]]:[]),[[3,event]])
      for(const [i,frame] of frames.entries()){
        assert.deepEqual(g[frame.image],p['assets/'+frame.image])
        assert.deepEqual(decode(Buffer.from(g[frame.image])),f.e.store.render(a,clip.order[i]))
      }
    }
   }
   for(const d of Object.keys(manifest.player.views).filter(d=>!['down','left','right'].includes(d))){
      assert.ok(!manifest.player.views[d]['field-dig']&&!manifest.player.views[d]['field-water'])
   }
   assert.deepEqual(f.e.store.load(f.projectId).row,before.row)
   assert.deepEqual(f.e.store.load(f.projectId).p,before.p)
   const saved=f.go('scene.stage.save',{scene:f.scene,name:'Three native field headings'})
   const portable=f.go('project.export_file',{assetIds:[saved.assetId]})
   assert.ok(portable.selection.portableBytes<18000000)
   const reopened=f.call('project.import_file',{data:portable.data}).id
   assert.equal(f.call('scene.stage.preview',{projectId:reopened,assetId:saved.assetId}).data,preview.data)
   for(const [target,zip] of [['godot',g],['phaser',p]]){
     const restored=unzipSync(bytes(f.call('scene.stage.export',{projectId:reopened,assetId:saved.assetId,target})))
     assert.deepEqual(restored,zip)
   }
   assert.deepEqual(f.e.store.load(f.projectId).p.assets[f.saved.id],f.saved)
   // Legacy full importer already checks actual field ownership after
   // validating all blobs. A valid-looking malformed left clip must fail.
   const bad=JSON.parse(bytes(portable)),left=bad.project.assets[f.leftId]
   left.clips.find(c=>c.tag==='dig').loop=true
   const count=f.e.store.db.prepare('SELECT count(*) n FROM projects').get().n
   const denied=f.e.call('project.import_file',{data:Buffer.from(JSON.stringify(bad)).toString('base64')})
   assert.ok(!denied.ok);assert.equal(f.e.store.db.prepare('SELECT count(*) n FROM projects').get().n,count)
 }finally{f.e.store.db.close()}
})

test('bad left metadata/ownership fails closed in new field mode, never silently falls back or mutates old scene',()=>{
 const f=fixture()
 try{
   const original=f.e.store.load(f.projectId).p
   const badModes=['all','left-right','left','down-left']
   for(const mode of badModes){const scene=structuredClone(f.scene);scene.player.field.mode=mode;assert.equal(f.raw('scene.stage.save',{scene}).ok,false)}
   const cases=[
     a=>{a.clips=a.clips.filter(c=>c.tag!=='dig')},
     a=>{a.clips.find(c=>c.tag==='water').loop=true},
     a=>{a.clips.find(c=>c.tag==='dig').direction='right'},
     a=>{const i=a.clips.find(c=>c.tag==='dig').order[3];delete a.frames[i].event},
     a=>{const i=a.clips.find(c=>c.tag==='water').order[3];const l=a.layers.find(l=>l.name==='Water drops');a.frames[i].overrides[l.id].opacity=0},
     a=>{a.layers.find(l=>l.name==='Gardening spade').visible=false},
   ]
   for(const mutate of cases){
      const p=structuredClone(original),a=p.assets[f.leftId];mutate(a)
      f.e.store.save(p,f.e.store.load(f.projectId).row,'QA corrupted isolated left view')
      const before=f.e.store.load(f.projectId)
      assert.equal(f.raw('scene.stage.save',{scene:f.scene}).ok,false)
      assert.deepEqual(f.e.store.load(f.projectId).row,before.row)
      assert.deepEqual(f.e.store.load(f.projectId).p,before.p)
      assert.ok(f.raw('scene.stage.preview',{scene:f.old}).ok,'old mode must ignore unused left field tracks')
   }
 }finally{f.e.store.db.close()}
})
