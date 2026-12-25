import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Engine} from '../core/index.js'
import {decode} from '../core/raster.js'

test('native imported artwork cannot silently copy motion without usable bindings; rig-only is explicit and neutral', t=>{
 const e=new Engine(':memory:');t.after(()=>e.store.db.close())
 const call=(tool,args)=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
 const archive=readFileSync(new URL('../sample/scene-native-cultivation-pro/evidence/scene-cultivation-combined.spriteforge',import.meta.url))
 const projectId=call('project.import_file',{data:archive.toString('base64')}).id,donor='ce1e5896-612'
 const run=(tool,args={})=>call(tool,{projectId,...args})
 const source=e.store.load(projectId).p.assets[donor];assert.equal(source.width,32);assert.equal(source.height,32);assert.equal(source.skeleton.bones.length,16)
 const png=run('render.preview',{assetId:donor,frame:0}).data,rgba=decode(Buffer.from(png,'base64')).data
 const art=run('image.import',{name:'Native flat artwork',png,category:'Characters'}).asset
 const snapshot=()=>({row:e.store.row(projectId),state:structuredClone(e.store.load(projectId).p),blobs:e.store.db.prepare('SELECT count(*) n FROM blobs').get().n})
 function rejects(assetId,extra={},regex=/Motion reuse requires/){
  const before=snapshot(),r=e.call('skeleton.reuse',{projectId,assetId,templateId:donor,tags:['walk'],...extra})
  assert.ok(!r.ok);assert.match(r.error.message,regex);assert.deepEqual(snapshot(),before)
 }
 rejects(art.id)
 const torso=source.layers.find(l=>l.name==='Torso')
 assert.ok(torso);assert.ok(source.skeleton.bindings.some(b=>b.layerId===torso.id))
 // The guard rejects nominal but unusable name matches.
 const empty=run('asset.create',{name:'Empty bound layer',width:32,height:32}).asset
 run('layer.update',{assetId:empty.id,layerId:empty.layers[0].id,patch:{name:'Torso'}});rejects(empty.id)
 run('layer.update',{assetId:art.id,layerId:art.layers[0].id,patch:{name:'Torso',visible:false}});rejects(art.id)
 run('layer.update',{assetId:art.id,layerId:art.layers[0].id,patch:{visible:true,opacity:0}});rejects(art.id)
 run('layer.update',{assetId:art.id,layerId:art.layers[0].id,patch:{opacity:1,x:32}});rejects(art.id)
 run('layer.update',{assetId:art.id,layerId:art.layers[0].id,patch:{x:0}})
 run('selection.create_mask',{assetId:art.id,mode:'rectangle',x:0,y:0,width:1,height:1})
 run('layer.mask',{assetId:art.id,layerId:art.layers[0].id});rejects(art.id)
 run('layer.mask',{assetId:art.id,layerId:art.layers[0].id,clear:true})
 run('layer.update',{assetId:art.id,layerId:art.layers[0].id,patch:{name:'My unmatched image'}})
 const beforeArt=structuredClone(e.store.load(projectId).p.assets[art.id])
 const prepared=run('skeleton.reuse',{assetId:art.id,templateId:donor,rigOnly:true})
 assert.deepEqual(prepared.reuse,{mode:'rig-only',boundLayers:0,usableBindings:0,copiedMotionFrames:0})
 assert.equal(prepared.asset.frames.length,1);assert.ok(!prepared.asset.frames[0].bonePose&&!prepared.asset.frames[0].ikTargets&&!prepared.asset.frames[0].event)
 assert.ok(!prepared.asset.clips?.length);assert.ok(!prepared.asset.poseLibrary?.length)
 assert.equal(prepared.asset.skeleton.bones.length,16);assert.equal(prepared.asset.skeleton.bindings.length,0)
 assert.deepEqual(decode(Buffer.from(run('render.preview',{assetId:prepared.assetId,frame:0}).data,'base64')).data,rgba)
 rejects(art.id,{rigOnly:true},/does not copy motion clips/)
 // Bind and pose manually afterwards. This is one rigid layer, not a claim of articulation.
 run('skeleton.bind_layer',{assetId:prepared.assetId,layerId:prepared.asset.layers[0].id,boneId:'root',pivot:[16,28]})
 run('skeleton.pose',{assetId:prepared.assetId,index:0,boneId:'root',x:1,y:0,degrees:0})
 assert.notDeepEqual(decode(Buffer.from(run('render.preview',{assetId:prepared.assetId,frame:0}).data,'base64')).data,rgba)
 assert.deepEqual(e.store.load(projectId).p.assets[art.id],beforeArt)
 // Real explicit separate raster head and body, not inferred hidden parts.
 run('selection.create_mask',{assetId:art.id,mode:'rectangle',x:0,y:0,width:32,height:12})
 run('layer.split_selection',{assetId:art.id,layerId:art.layers[0].id,name:'My head'})
 const split=e.store.load(projectId).p.assets[art.id]
 const head=split.layers.find(l=>l.name==='My head'),body=split.layers.find(l=>l.name==='My unmatched image')
 const donorHead=source.layers.find(l=>l.name==='Head')
 assert.ok(head&&body&&donorHead)
 const layerMap={[body.id]:torso.id,[head.id]:donorHead.id}
 const beforeSplit=structuredClone(split)
 const moved=run('skeleton.reuse',{assetId:art.id,templateId:donor,tags:['walk'],layerMap})
 assert.equal(moved.reuse.boundLayers,2);assert.equal(moved.reuse.usableBindings,2);assert.equal(moved.reuse.mode,'motion')
 assert.equal(moved.asset.frames.length,8);assert.equal(moved.reuse.copiedMotionFrames,8)
 assert.ok(new Set(moved.asset.frames.map((_,i)=>createHash('sha256').update(decode(Buffer.from(run('render.preview',{assetId:moved.assetId,frame:i}).data,'base64')).data).digest('hex'))).size>1)
 assert.deepEqual(e.store.load(projectId).p.assets[art.id],beforeSplit);assert.deepEqual(e.store.load(projectId).p.assets[donor],source)
})
