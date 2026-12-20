import assert from 'node:assert/strict'
import test from 'node:test'
import { Engine } from '../core/index.js'
import '../core/clip-cleanup.js'
import { frameGameMetadata } from '../core/game-metadata.js'
import { clipOrder } from '../core/clips.js'
import { get } from '../core/raster.js'

test('cleanup previews without a write and bakes a common crop with exact playback, pivot/anchor and gameplay', (t) => {
  const e = new Engine(':memory:'); t.after(()=>e.store.db.close())
  const run=(name,args={})=>{
    const r=e.call(name,args); assert.ok(r.ok,r.error?.message); return r.result
  }
  const getAssets=()=>e.store.load('woodland').p.assets
  const {assetId,asset}=run('asset.create',{name:'Motion clean',width:32,height:32})
  const layerId=asset.layers[0].id
  const ref={assetId,layerId}
  run('asset.update',{assetId,patch:{pivot:[.5,.5],anchor:[.5,.75]}})
  run('draw.set_pixel',{...ref,x:14,y:14,color:'#225566'})
  run('draw.set_pixel',{...ref,x:28,y:30,color:'#ffffff04'})
  run('skeleton.add_bone',{assetId,boneId:'root',offset:[16,16]})
  run('skeleton.bind_layer',{...ref,boneId:'root',pivot:[16,16]})
  run('timeline.frame',{assetId,index:0,action:'duplicate'})
  run('timeline.frame',{assetId,index:0,action:'update',tag:'Walk',duration:240,event:'step'})
  run('timeline.frame',{assetId,index:1,action:'update',tag:'Walk',duration:80})
  run('sfx.assign_frame',{assetId,index:0,event:'step',preset:'stone-impact',seed:124})
  run('skeleton.pose',{assetId,index:1,boneId:'root',x:4})
  run('timeline.clip',{assetId,tag:'Walk',direction:'left',loop:false,order:[1,0,1]})
  run('game.socket',{assetId,name:'grip',boneId:'root',point:[2,1]})
  run('game.frame_boxes',{assetId,index:1,hitboxes:[{name:'hit',x:21,y:16,width:4,height:3}],hurtboxes:[]})
  const old=getAssets()[assetId]
  const oldVersion=e.store.row('woodland').version
  const options={assetId,tag:'Walk',padding:1,alphaThreshold:4}
  const preview=run('clip_cleanup.preview',options)
  assert.equal(preview.metadata.removedPixels,1)
  assert.equal(preview.metadata.playbackFrames,3)
  assert.equal(preview.metadata.uniqueFrames,2)
  const crop=preview.metadata.crop
  assert.deepEqual(crop,{x:13,y:13,width:7,height:12})
  assert.equal(run('clip_cleanup.preview',{...options,alphaThreshold:0}).metadata.crop.width,17)
  assert.equal(e.store.row('woodland').version,oldVersion)
  assert.equal(e.call('clip_cleanup.create_copy',options).ok,false)
  const result=run('clip_cleanup.create_copy',{...options,acknowledgeRasterBake:true,expectedVersion:oldVersion})
  const copy=getAssets()[result.assetId]
  assert.deepEqual(getAssets()[assetId],old)
  assert.equal(e.store.row('woodland').version,oldVersion+1)
  assert.equal(copy.skeleton,undefined)
  assert.equal(copy.layers.length,1)
  assert.equal(copy.frames.length,2)
  assert.deepEqual(clipOrder(copy,'Walk').map(i=>copy.frames[i].duration),[80,240,80])
  assert.equal(copy.frames[clipOrder(copy,'Walk')[1]].event,'step')
  assert.deepEqual(copy.frames[clipOrder(copy,'Walk')[1]].sfx,old.frames[0].sfx)
  assert.equal(copy.clips[0].loop,false)
  assert.equal(copy.clips[0].direction,'left')
  for (const [i,expectedX] of [[0,18],[1,14]]) {
    assert.deepEqual(get(e.store.render(copy,i),expectedX-crop.x,14-crop.y),[34,85,102,255])
  }
  assert.deepEqual([copy.anchor[0]*copy.width+crop.x,copy.anchor[1]*copy.height+crop.y],[16,24])
  assert.deepEqual([copy.pivot[0]*copy.width+crop.x,copy.pivot[1]*copy.height+crop.y],[16,16])
  assert.deepEqual(frameGameMetadata(copy,0),{ hitboxes:[{name:'hit',x:8,y:3,width:4,height:3}],hurtboxes:[],
    sockets:[{name:'grip',x:9,y:4,angle:0}] })
  assert.ok(run('project.export_file').data)
  run('history.undo')
  assert.equal(getAssets()[copy.id],undefined)
  assert.deepEqual(getAssets()[assetId],old)
})

test('blank clip, missing tag and high threshold do not create a copy', (t) => {
  const engine=new Engine(':memory:'); t.after(()=>engine.store.db.close())
  const {result:{assetId,asset}}=engine.call('asset.create',{name:'Blank pilot',width:16,height:16})
  const p={assetId,tag:'Idle',acknowledgeRasterBake:true}
  assert.match(engine.call('clip_cleanup.create_copy',p).error.message,/No painted pixels/)
  assert.match(engine.call('clip_cleanup.create_copy',{...p,tag:'Missing'}).error.message,/existing clip/)
  engine.call('draw.set_pixel',{assetId,layerId:asset.layers[0].id,x:4,y:4,color:'#00112230'})
  assert.equal(engine.call('clip_cleanup.preview',{assetId,tag:'Idle',alphaThreshold:0}).ok,true)
  const v=engine.store.row('woodland').version
  assert.match(engine.call('clip_cleanup.create_copy',{...p,alphaThreshold:240}).error.message,/No painted pixels/)
  assert.equal(engine.store.row('woodland').version,v)
})
