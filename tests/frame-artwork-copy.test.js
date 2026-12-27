import test from 'node:test'
import assert from 'node:assert/strict'
import { Engine } from '../core/index.js'
import { unzipSync } from 'fflate'
import { decode,region } from '../core/raster.js'
import { frameArtworkCopyPlan } from '../public/frame-artwork-copy.js'
import { createFrameArtworkFixture } from '../scripts/frame-artwork-copy-fixture.js'

const match=(a,b,layerId,indices,donorPixels)=>{
  for(let i=0;i<a.frames.length;i++){
    if(!indices.includes(i)){assert.deepEqual(a.frames[i],b.frames[i]);continue}
    const expected=structuredClone(a.frames[i])
    expected.overrides[layerId]={...expected.overrides[layerId],pixels:donorPixels}
    delete expected.overrides[layerId].celLink
    assert.deepEqual(b.frames[i],expected)
  }
}
for(const mode of ['base','explicit','linked'])test('Artwork copy keeps exact donor, destination keys and unrelated frames: '+mode,async t=>{
  const e=new Engine(':memory:');t.after(()=>e.store.db.close())
  const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r.result}
  const {assetId,layerId}=await createFrameArtworkFixture(call,mode)
  const state=()=>e.store.load('woodland'),before=state(),a=before.p.assets[assetId]
  const donorPixels=a.frames[0].overrides[layerId]?.pixels??a.layers[0].pixels
  const described=call('asset.inspect',{assetId}).asset
  const plan=frameArtworkCopyPlan(described,layerId,0,[1,3])
  assert.equal(plan.steps.length,mode==='linked'?4:5)
  assert.equal(e.call('workflow.batch',{expectedVersion:before.row.version-1,steps:plan.steps}).error.code,'CONFLICT')
  assert.deepEqual(state(),before)
  call('workflow.batch',{expectedVersion:before.row.version,steps:plan.steps})
  const after=state(),b=after.p.assets[assetId]
  assert.equal(after.row.version,before.row.version+1)
  assert.deepEqual(a.layers,b.layers)
  assert.deepEqual(a.clips,b.clips)
  match(a,b,layerId,[1,3],donorPixels)
  for(const i of [1,3])assert.deepEqual(e.store.pixels(b,b.frames[i].overrides[layerId].pixels).data,e.store.pixels(a,donorPixels).data)
  call('history.undo')
  assert.deepEqual(state().p,before.p)
  call('history.redo')
  assert.deepEqual(state().p,after.p)
  const exported=call('project.export_file',{assetIds:[assetId]}).data
  const reopenedId=call('project.import_file',{data:exported}).id
  const reopened=e.store.load(reopenedId).p.assets[assetId]
  assert.deepEqual(reopened.frames,b.frames)
  for(let i=0;i<6;i++)assert.deepEqual(e.store.render(reopened,i).data,e.store.render(b,i).data)
  for(const engine of ['godot','phaser']){
    const files=unzipSync(Buffer.from(call('export.engine',{ids:[assetId],engine}).data,'base64'))
    const exportedClips=JSON.parse(Buffer.from(files['animations.json']))
    const clip=exportedClips.find(c=>c.assetId===assetId&&c.tag==='Reuse')
    assert.ok(clip)
    assert.equal(clip.frames.length,6)
    const atlas=decode(Buffer.from(files['atlas.png']))
    for(const [i,f] of clip.frames.entries()){
      assert.equal(f.index,i);assert.equal(f.ms,b.frames[i].duration);assert.equal(f.event,b.frames[i].event)
      assert.deepEqual(region(atlas,...f.rect).data,e.store.render(b,i).data)
    }
  }
  call('draw.set_pixel',{assetId,layerId,frame:3,x:9,y:9,color:'#ddaa33'})
  const edit=state().p.assets[assetId]
  assert.notEqual(edit.frames[3].overrides[layerId].pixels,b.frames[3].overrides[layerId].pixels)
  for(const i of [0,1,2,4,5])assert.deepEqual(edit.frames[i],b.frames[i])
})
test('Artwork plan guards source-only, duplicate/missing targets, layer and 100-step cap',()=>{
  const layerId='layer';const a={id:'fixture',layers:[{id:layerId}],frames:Array.from({length:55},()=>({overrides:{}}))}
  const range=n=>Array.from({length:n},(_,i)=>i+1)
  assert.equal(frameArtworkCopyPlan(a,layerId,0,range(49)).steps.length,99)
  assert.throws(()=>frameArtworkCopyPlan(a,layerId,0,range(50)),/Too many target/)
  a.frames[0].overrides[layerId]={cel:true,celLink:'linked'}
  assert.equal(frameArtworkCopyPlan(a,layerId,0,range(50)).steps.length,100)
  assert.throws(()=>frameArtworkCopyPlan(a,layerId,0,range(51)),/Too many target/)
  for(const targets of [[],[0],[1,1],[99]])assert.throws(()=>frameArtworkCopyPlan(a,layerId,0,targets),/source frame outside/)
  a.layers[0].locked=true
  assert.throws(()=>frameArtworkCopyPlan(a,layerId,0,[1]),/unlocked editable/)
})
