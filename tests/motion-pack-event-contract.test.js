import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {unzipSync} from 'fflate'
import {Engine} from '../core/index.js'
import {decode,region} from '../core/raster.js'
const call=(e,t,a={})=>{const r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result}
const countOpaque=im=>im.data.filter((v,k)=>k%4===3&&v).length

test('native right chop: missing axe artwork blocks event-bearing append; reviewed strip preserves pose and timing, complete art exact',()=>{
 const sourcePath='sample/scene-native-cultivation-pro/evidence/scene-cultivation-combined.spriteforge',bytes=readFileSync(sourcePath),e=new Engine(':memory:')
 try{
  const projectId=call(e,'project.import_file',{data:bytes.toString('base64')}).id,scope=(t,a)=>call(e,t,{projectId,...a}),get=id=>e.store.load(projectId).p.assets[id],donorId='d4b969d8-c34',donor=structuredClone(get(donorId))
  const makeTarget=()=>{const assetId=scope('asset.duplicate',{assetId:donorId,name:'Neutral native target'}).assetId;scope('timeline.selection',{assetId,operation:'delete',indices:donor.frames.slice(1).map((_,i)=>i+1)});return assetId}
  const a=makeTarget(),before=structuredClone(get(a)),version=e.store.load(projectId).row.version,args={projectId,assetId:a,sourceAssetId:donorId,tags:['chop'],targetFrame:0},p=call(e,'timeline.preview_motion_pack',args)
  assert.equal(p.eventReview.blocked,true);assert.equal(p.eventReview.affectedEventOccurrences,1);assert.equal(p.rows[0].rasterDependent,true);assert.equal(p.rows[0].eventsAtRisk[0].event,'chop_wood');assert.ok(p.rows[0].warnings.includes('event-policy-required'))
  const approved={...args,reviewToken:p.reviewToken,expectedVersion:p.reviewedVersion}
  for(const bad of [approved,{...approved,eventPolicy:'keep'},{...approved,eventPolicy:'strip-affected'}]){assert.equal(e.call('timeline.apply_motion_pack',bad).ok,false);assert.deepEqual(get(a),before);assert.equal(e.store.load(projectId).row.version,version)}
  const strip={...args,eventPolicy:'strip-affected'},review=call(e,'timeline.preview_motion_pack',strip)
  assert.equal(review.eventReview.blocked,false);assert.equal(review.eventReview.strippedOccurrences,1);assert.notEqual(review.reviewToken,p.reviewToken);assert.ok(review.rows[0].warnings.includes('affected-events-stripped'));assert.ok(review.rows[0].frames.every(f=>!f.event))
  assert.equal(e.call('timeline.apply_motion_pack',{...args,reviewToken:review.reviewToken,expectedVersion:review.reviewedVersion}).error.code,'CONFLICT')
  call(e,'timeline.apply_motion_pack',{...strip,reviewToken:review.reviewToken,expectedVersion:review.reviewedVersion})
  const target=get(a),axe=target.layers.find(l=>l.name==='Woodcutting axe'),clip=target.clips.find(c=>c.tag==='chop');assert.equal(clip.order.length,8);assert.deepEqual(target.frames[0],before.frames[0]);assert.deepEqual(target.layers,before.layers)
  for(const row of review.rows[0].frames){const f=target.frames[row.index],source=donor.frames[row.sourceIndex];assert.equal(f.event,undefined);assert.equal(f.duration,source.duration);assert.deepEqual(f.bonePose,source.bonePose);assert.deepEqual(f.ikTargets,source.ikTargets);assert.equal(countOpaque(e.store.render(target,row.index,axe.id)),0)}
  const strippedZip=unzipSync(Buffer.from(scope('export.engine',{engine:'godot',ids:[a]}).data,'base64'));assert.ok(JSON.parse(Buffer.from(strippedZip['animations.json'])).find(c=>c.tag==='chop').frames.every(f=>!f.event))
  const b=makeTarget(),base=structuredClone(get(b)),pairs=donor.layers.map(l=>({sourceLayerId:l.id,targetLayerId:base.layers.find(n=>n.name===l.name).id})),full={...args,assetId:b,artwork:{layerPairs:pairs,copyLayerOrder:true}},exact=call(e,'timeline.preview_motion_pack',full)
  assert.equal(exact.eventReview.blocked,false);assert.equal(exact.eventReview.affectedEventOccurrences,0);assert.equal(exact.artwork.completeMapping,true)
  call(e,'timeline.apply_motion_pack',{...full,reviewToken:exact.reviewToken,expectedVersion:exact.reviewedVersion});const complete=get(b),fullAxe=complete.layers.find(l=>l.name==='Woodcutting axe');assert.deepEqual(complete.frames[0],base.frames[0]);assert.deepEqual(complete.layers,base.layers)
  for(const row of exact.rows[0].frames){const f=complete.frames[row.index],d=donor.frames[row.sourceIndex];assert.deepEqual(e.store.render(complete,row.index),e.store.render(donor,row.sourceIndex));assert.equal(f.event,d.event);assert.equal(f.duration,d.duration);assert.ok(countOpaque(e.store.render(complete,row.index,fullAxe.id))>0)}
  for(const engine of ['godot','phaser']){const z=unzipSync(Buffer.from(scope('export.engine',{engine,ids:[b]}).data,'base64')),c=JSON.parse(Buffer.from(z['animations.json'])).find(c=>c.tag==='chop'),atlas=decode(Buffer.from(z['atlas.png']));assert.equal(c.frames.filter(f=>f.event==='chop_wood').length,1);for(const f of c.frames)assert.deepEqual(region(atlas,...f.rect),e.store.render(complete,f.index))}
  assert.deepEqual(get(donorId),donor);assert.deepEqual(readFileSync(sourcePath),bytes)
 }finally{e.store.db.close()}
})

test('eventless raster-dependent clips still append; partial artwork with otherwise no omitted raster key blocks generic event',()=>{
 const e=new Engine(':memory:')
 try{
  const make=name=>{const {assetId,asset}=call(e,'asset.create',{name,width:24,height:24}),go=(t,a)=>call(e,t,{assetId,...a}),body=asset.layers[0].id,prop=go('layer.create',{name:'Equipment'}).layerId;go('draw.stroke',{layerId:body,kind:'line',points:[[8,10],[8,18]],color:'#ab834b'});go('draw.stroke',{layerId:prop,kind:'line',points:[[9,10],[9,13]],color:'#ab834b'});go('skeleton.add_bone',{boneId:'trunk',offset:[8,10]});go('skeleton.bind_layer',{layerId:body,boneId:'trunk',pivot:[8,10]});go('timeline.clip',{tag:'Idle',direction:'right',loop:true});return{assetId,go,body,prop}}
  const s=make('source'),t=make('target')
  s.go('timeline.frame',{index:0,action:'duplicate'});s.go('timeline.frame',{index:1,action:'update',tag:'visual-only',duration:120});s.go('skeleton.pose',{index:1,boneId:'trunk',x:1});s.go('draw.set_pixel',{layerId:s.prop,frame:1,x:9,y:14,color:'#eeca56'});s.go('timeline.clip',{tag:'visual-only',direction:'right',loop:false})
  s.go('timeline.frame',{index:0,action:'duplicate'});s.go('timeline.frame',{index:1,action:'update',tag:'generic-event',duration:130,event:'arbitrary-user-event'});s.go('skeleton.pose',{index:1,boneId:'trunk',x:2});s.go('timeline.clip',{tag:'generic-event',direction:'right',loop:false})
  const args={assetId:t.assetId,sourceAssetId:s.assetId,targetFrame:0,tags:['visual-only']},p=call(e,'timeline.preview_motion_pack',args);assert.equal(p.rows[0].rasterDependent,true);assert.equal(p.eventReview.blocked,false);assert.equal(p.eventReview.affectedEventOccurrences,0);call(e,'timeline.apply_motion_pack',{...args,reviewToken:p.reviewToken,expectedVersion:p.reviewedVersion})
  const partial={...args,tags:['generic-event'],artwork:{layerPairs:[{sourceLayerId:s.body,targetLayerId:t.body}]}},q=call(e,'timeline.preview_motion_pack',partial);assert.equal(q.rows[0].rasterDependent,false);assert.equal(q.artwork.completeMapping,false);assert.equal(q.eventReview.blocked,true);assert.equal(q.eventReview.affectedEventOccurrences,1);assert.equal(q.rows[0].eventsAtRisk[0].event,'arbitrary-user-event');const old=e.store.load('woodland').row.version;assert.equal(e.call('timeline.apply_motion_pack',{...partial,reviewToken:q.reviewToken,expectedVersion:q.reviewedVersion}).ok,false);assert.equal(e.store.load('woodland').row.version,old)
  // No explicit artwork transfer and no omitted donor raster key: legacy
  // generic event/timing remains valid metadata; no semantic promise.
  const safe={...args,tags:['generic-event']},r=call(e,'timeline.preview_motion_pack',safe);assert.equal(r.eventReview.blocked,false);assert.equal(r.eventReview.affectedEventOccurrences,0);call(e,'timeline.apply_motion_pack',{...safe,reviewToken:r.reviewToken,expectedVersion:r.reviewedVersion});const target=e.store.load('woodland').p.assets[t.assetId],frame=target.frames[target.clips.find(c=>c.tag==='generic-event').order[0]];assert.equal(frame.duration,130);assert.equal(frame.event,'arbitrary-user-event')
 }finally{e.store.db.close()}
})
