import assert from 'node:assert/strict'
import test from 'node:test'
import { Engine } from '../core/index.js'
import { decode, region } from '../core/raster.js'

test('motion preview and reviewed commit move only skeletal channels from Farmer to Orc', (t) => {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  const raw = (tool,args={}) => engine.call(tool,args)
  const run = (tool,args) => {
    const r = raw(tool,args)
    assert.ok(r.ok, tool + ': ' + r.error?.message)
    return r.result
  }
  const make = archetype => run('generator.create_character',{ archetype, motion:'modular-study', facing:'right' }).assetId
  const sourceAssetId = make('farmer'), assetId = make('orc')
  const asset = id => engine.store.load('woodland').p.assets[id]
  const version = () => engine.store.row('woodland').version
  const tag = 'walk', args = { assetId, sourceAssetId, tag }
  const indices = asset(assetId).frames.flatMap((frame,i) => frame.tag === tag ? [i] : [])
  const index = indices[2]
  const tunic = asset(assetId).layers.find(layer => layer.name === 'Tunic').id
  const donorTunic = asset(sourceAssetId).layers.find(layer => layer.name === 'Tunic').id
  run('skeleton.pose', { assetId:sourceAssetId, index, boneId:'torso', degrees:13 })
  run('draw.set_pixel', { assetId, frame:index, layerId:tunic, x:14, y:21, color:'#f7c453' })
  run('draw.set_pixel', { assetId:sourceAssetId, frame:index, layerId:donorTunic, x:14, y:21, color:'#f7c453' })
  run('timeline.selection', { assetId:sourceAssetId, operation:'update', indices:[index], duration:170 })
  const before = asset(assetId), donor = asset(sourceAssetId), head = version()
  const preview = run('timeline.preview_clip_motion',args)
  assert.equal(version(),head)
  assert.equal(preview.reviewedVersion,head)
  assert.deepEqual(preview.destinationIndices,indices)
  assert.ok(preview.maxContactError <= .01)
  assert.deepEqual(asset(assetId),before)
  assert.equal(raw('timeline.apply_clip_motion',args).ok,false)
  assert.equal(raw('timeline.apply_clip_motion',{...args,expectedVersion:head-1}).error.code,'CONFLICT')
  run('timeline.apply_clip_motion',{...args,expectedVersion:head})
  const after = asset(assetId)
  assert.equal(version(),head+1)
  assert.deepEqual(asset(sourceAssetId),donor)
  assert.deepEqual(after.layers,before.layers)
  assert.deepEqual(after.skeleton,before.skeleton)
  assert.deepEqual(after.clips,before.clips)
  const motionless = ({ bonePose, ikTargets, ...rest }) => rest
  for (const [i,frame] of after.frames.entries()) {
    if (indices.includes(i)) {
      assert.deepEqual(motionless(frame),motionless(before.frames[i]))
      assert.deepEqual(frame.bonePose,donor.frames[i].bonePose)
      assert.deepEqual(frame.ikTargets,donor.frames[i].ikTargets)
    } else assert.deepEqual(frame,before.frames[i])
  }
  assert.equal(after.frames[index].bonePose.torso.degrees,13)
  assert.notDeepEqual(engine.store.render(before,index),engine.store.render(after,index))
  const img=decode(Buffer.from(preview.data,'base64'))
  for (let slot=0;slot<preview.shown.length;slot++) {
    const i=preview.shown[slot]
    assert.deepEqual(region(img,slot*32,0,32,32),engine.store.render(before,i))
    assert.deepEqual(region(img,slot*32,32,32,32),engine.store.render(after,i))
  }
  run('history.undo')
  assert.deepEqual(asset(assetId),before)
  assert.deepEqual(asset(sourceAssetId),donor)
  const root=donor.skeleton.bones.find(b=>!b.parentId)
  run('skeleton.rest_pose',{assetId:sourceAssetId,boneId:root.id,offset:[root.offset[0]+1,root.offset[1]]})
  const changed=version()
  assert.match(raw('timeline.preview_clip_motion',args).error.message,/matching bone geometry/)
  assert.equal(raw('timeline.apply_clip_motion',{...args,expectedVersion:changed}).ok,false)
  assert.equal(version(),changed)
})

test('opt-in time sampling transfers held donor poses to a shorter uneven target clip without changing destination art or timing', t => {
  const engine = new Engine(':memory:')
  t.after(() => engine.store.db.close())
  const run = (tool,args={}) => { const r=engine.call(tool,args); assert.ok(r.ok,tool+': '+r.error?.message); return r.result }
  const make = archetype => run('generator.create_character',{archetype,motion:'modular-study',facing:'right'}).assetId
  const sourceAssetId=make('farmer'), assetId=make('orc'), tag='walk'
  const a=id=>engine.store.load('woodland').p.assets[id]
  const order=id=>a(id).frames.flatMap((f,i)=>f.tag===tag?[i]:[])
  const donor=order(sourceAssetId)
  run('timeline.selection',{assetId,operation:'delete',indices:order(assetId).slice(4)})
  const dest=order(assetId)
  assert.equal(dest.length,4)
  run('timeline.selection',{assetId,operation:'update',indices:dest.slice(0,1),duration:300})
  run('skeleton.pose',{assetId:sourceAssetId,index:donor[0],boneId:'torso',degrees:13})
  run('timeline.selection',{assetId:sourceAssetId,operation:'update',indices:donor.slice(0,2),duration:210})
  const source=a(sourceAssetId), before=a(assetId), head=engine.store.row('woodland').version
  const args={assetId,sourceAssetId,tag}
  assert.equal(engine.call('timeline.preview_clip_motion',args).ok,false)
  const opt={...args,sampling:'normalized-time'}
  const preview=run('timeline.preview_clip_motion',opt)
  assert.equal(engine.store.row('woodland').version,head)
  const duration=(frames,seq)=>seq.reduce((sum,i)=>sum+frames[i].duration,0)
  let elapsed=0
  const expected=dest.map(index=>{
    const sample=elapsed*duration(source.frames,donor)/duration(before.frames,dest)
    elapsed+=before.frames[index].duration
    let end=0
    return donor.find(i=>{end+=source.frames[i].duration;return sample<end})
  })
  assert.deepEqual(preview.sampledSourceIndices,expected)
  assert.deepEqual(preview.destinationIndices,dest)
  assert.equal(engine.call('timeline.apply_clip_motion',opt).ok,false)
  run('timeline.apply_clip_motion',{...opt,expectedVersion:head})
  const after=a(assetId), strip=decode(Buffer.from(preview.data,'base64'))
  assert.deepEqual(a(sourceAssetId),source)
  assert.deepEqual(before.clips,after.clips)
  const withoutPose=({bonePose,ikTargets,...frame})=>frame
  for(const [slot,index] of dest.entries()){
    assert.deepEqual(withoutPose(after.frames[index]),withoutPose(before.frames[index]))
    assert.deepEqual(after.frames[index].bonePose,source.frames[expected[slot]].bonePose)
    assert.deepEqual(after.frames[index].ikTargets,source.frames[expected[slot]].ikTargets)
    assert.deepEqual(region(strip,slot*32,0,32,32),engine.store.render(before,index))
    assert.deepEqual(region(strip,slot*32,32,32,32),engine.store.render(after,index))
  }
  assert.notDeepEqual(engine.store.render(before,dest[0]),engine.store.render(after,dest[0]))
  run('history.undo')
  assert.deepEqual(a(assetId),before)
})
