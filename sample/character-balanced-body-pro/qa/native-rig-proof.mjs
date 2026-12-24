// Same role contract, real native rigs at each canvas size, built by existing
// editable_asset preview/restore and workflow.batch/skeleton primitives.
// Each profile gets a separate portable project so a wide library's history
// does not grow quadratically in memory while validating dozens of rigs.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {png} from '../../../core/raster.js'
import {compileRig,humanDirections} from '../profile-rig.mjs'
const dir=new URL('../',import.meta.url),read=n=>readFileSync(new URL(n,dir)),source=read('balanced-body-pro.spriteforge'),proof=JSON.parse(read('proof.json')),hash=b=>createHash('sha256').update(b).digest('hex'),records=[],archives={};let total=0
function api(e){return (t,a={})=>{const r=e.call(t,a);assert.ok(r.ok,t+': '+r.error?.message);return r}}
const se=new Engine(':memory:');try{const call=api(se),id=call('project.import_file',{data:source.toString('base64')}).result.id,prior=structuredClone(se.store.load(id).p),version=se.store.row(id).version
 for(const profile of proof.profiles){archives[profile.id]={};for(const mode of ['mannequin','dressed']){archives[profile.id][mode]={};for(const d of humanDirections){const a=prior.assets[profile.views[d].assets[mode]],render=se.store.render(a,0),zip=call('editable_asset.export',{projectId:id,assetId:a.id}).result;archives[profile.id][mode][d]={zip:zip.data,hash:hash(png(render)),sourceId:a.id}}}}
 assert.equal(se.store.row(id).version,version);assert.deepEqual(se.store.load(id).p,prior)
}finally{se.store.db.close()}
mkdirSync(new URL('rigs/',dir),{recursive:true});
for(const profile of proof.profiles){const e=new Engine(':memory:');try{const call=api(e),id=call('project.create',{name:profile.id+' native body rig'}).result.id,go=(t,args={})=>call(t,{projectId:id,...args}).result,groups={};
 for(const mode of ['mannequin','dressed']){const views={},recordsByDir={};for(const d of humanDirections){const src=archives[profile.id][mode][d],preview=go('editable_asset.preview',{data:src.zip}),version=e.store.row(id).version,rest=go('editable_asset.restore',{data:src.zip,fingerprint:preview.fingerprint,expectedVersion:version}),copy=rest.asset.id,a=e.store.load(id).p.assets[copy];assert.equal(hash(png(e.store.render(a,0))),src.hash);const before=structuredClone(a),recipe=compileRig(a,profile,profile.views[d],{tileSize:proof.nativeTileSize,kind:mode});assert.ok(recipe.steps.length<100);go('workflow.batch',{steps:recipe.steps});const done=e.store.load(id).p.assets[copy];assert.equal(done.skeleton.bones.length,16);assert.equal(done.skeleton.bindings.length,before.layers.length);assert.equal(hash(png(e.store.render(done,0))),src.hash,profile.id+' '+d+' rest art changed');
  const pose=go('skeleton.inspect_pose',{assetId:copy,index:0});for(const [name,point]of Object.entries(recipe.points)){const j=pose.joints.find(x=>x.boneId===name);assert.ok(j);assert.ok(Math.abs(j.x-point[0])<1e-8&&Math.abs(j.y-point[1])<1e-8,name)}
  views[d]={kind:'asset',assetId:copy};recordsByDir[d]={sourceId:src.sourceId,assetId:copy,joints:recipe.points,rigLayers:recipe.roleBindings,nativeRestPNGHash:src.hash,artExact:true,steps:recipe.steps.length};total++}
  const set=go('character.create_direction_set',{name:profile.id+' '+mode+' linked rig',views}).directionSet.members;for(const d of humanDirections){const a=e.store.load(id).p.assets[set[d]];assert.equal(a.skeleton.bindings.length,recordsByDir[d].rigLayers.length);assert.equal(hash(png(e.store.render(a,0))),recordsByDir[d].nativeRestPNGHash);recordsByDir[d].groupAssetId=set[d]}
  groups[mode]={set,views:recordsByDir}
 }
 const exported=Buffer.from(go('project.export_file').data,'base64'),reopened=call('project.import_file',{data:exported.toString('base64')}).result.id;for(const mode of ['mannequin','dressed'])for(const d of humanDirections){const a=e.store.load(reopened).p.assets[groups[mode].set[d]];assert.equal(hash(png(e.store.render(a,0))),groups[mode].views[d].nativeRestPNGHash)}
 const file='rigs/'+profile.id+'.spriteforge';writeFileSync(new URL(file,dir),exported);records.push({id:profile.id,canvas:profile.canvas,tileUnits:profile.tileUnits,anchor:profile.anchor,projectFile:file,sha256:hash(exported),group:groups});console.log('NATIVE RIG',profile.id,profile.canvas.join('x'),8,'rest poses exact')
}finally{e.store.db.close()}}
assert.deepEqual(read('balanced-body-pro.spriteforge'),source);writeFileSync(new URL('qa/native-rig-proof.json',dir),JSON.stringify({profileCount:records.length,rigCount:total,sourceProtected:true,portableReopenExact:true,sourceSha256:hash(source),profiles:records},null,2)+'\n');console.log(JSON.stringify({profileCount:records.length,rigCount:total,sourceProtected:true,portableReopenExact:true}))
