import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join,dirname} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {studio} from '../../sdk.js'
import {Engine} from '../../core/index.js'
import {selectProjectAssets} from '../../core/project-selection.js'
import {exportProjectFile} from '../../core/project-file.js'
import {decode,png,bitmap,blit,resize} from '../../core/raster.js'
const out=resolve(process.argv[2]??'sample/pro-reference-mechanical-animation-h'),runtime=process.argv[3]&&resolve(process.argv[3])
const sceneFile=new URL('../pro-style-world-f/scene/village-rooted.spriteforge',import.meta.url),sceneBytes=readFileSync(sceneFile)
const sourceFile=join(out,'winding-station-editable.spriteforge'),sourceBytes=readFileSync(sourceFile),sourceProof=JSON.parse(readFileSync(join(out,'proof.json')))
const sceneProof=JSON.parse(readFileSync(new URL('../pro-style-world-f/scene/rooted-scene-proof.json',import.meta.url)))
const app=studio({database:':memory:'}),sha=b=>createHash('sha256').update(b).digest('hex'),bytes=r=>Buffer.from(r.data,'base64'),put=(n,b)=>writeFileSync(join(out,n),b)
try{
 // Editable asset archive is static-only. Use the already established
 // source-only portable union of complete animated asset metadata and blobs,
 // not flattening nor a new editor merge API.
 const e=new Engine(':memory:'),call=(t,args)=>{const r=e.call(t,args);assert.ok(r.ok,t+' '+r.error?.message);return r.result}
 let merged
 try{
  const basePid=call('project.import_file',{data:sceneBytes.toString('base64')}).id,propPid=call('project.import_file',{data:sourceBytes.toString('base64')}).id
  const base=e.store.load(basePid).p,source=e.store.load(propPid).p,target=structuredClone(base)
  for(const k of ['name','palette','locked','materials','tileSize','pixelScale','worldScale','lighting','shadow','perspective'])assert.deepEqual(base.style[k],source.style[k])
  const subset=selectProjectAssets(source,[sourceProof.assetId],e.store).copy
  for(const [id,a]of Object.entries(subset.assets)){assert.ok(!target.assets[id]);target.assets[id]={...structuredClone(a),projectId:target.id}}
  target.categories=[...new Set([...target.categories,...subset.categories])]
  merged=exportProjectFile(target,e.store.db).data
 }finally{e.store.db.close()}
 const oldPid=(await app.call('project.import_file',{data:merged})).result.id
 const go=(t,args={})=>app.call(t,{projectId:oldPid,...args}).then(r=>r.result)
 const oldId=sceneProof.rows[0].sceneId,old=(await go('asset.inspect',{assetId:oldId})).asset
 const oldStage=structuredClone(old.sceneStage),oldPreview=bytes(await go('scene.stage.preview',{assetId:oldId})),oldMap=bytes(await go('render.preview',{assetId:oldStage.mapId}))
 const propId=sourceProof.assetId
 const prop=(await go('asset.inspect',{assetId:propId})).asset
 for(const f of sourceProof.frames)assert.equal(sha(bytes(await go('render.preview',{assetId:propId,frame:f.index}))),f.compositeSha)
 const placement={assetId:propId,x:300,y:375,anchor:sourceProof.anchor,animation:{tag:'spin',phaseMs:0}}
 const index=oldStage.props.length,stage={...oldStage,props:[...oldStage.props,placement]},saved=await go('scene.stage.save',{name:'Misli Meşə · winding station demonstration',scene:stage})
 const candidate=bytes(await go('scene.stage.preview',{assetId:saved.assetId})),before=decode(oldPreview),after=decode(candidate),box={x:placement.x-placement.anchor[0],y:placement.y-placement.anchor[1],width:prop.width,height:prop.height}
 let diff=0;for(let y=0;y<before.h;y++)for(let x=0;x<before.w;x++){let k=(y*before.w+x)*4;if(!before.data.subarray(k,k+4).equals(after.data.subarray(k,k+4))){assert.ok(x>=box.x&&x<box.x+box.width&&y>=box.y&&y<box.y+box.height);diff++}}
 assert.ok(diff>0);assert.deepEqual((await go('asset.inspect',{assetId:oldId})).asset,old);assert.deepEqual(bytes(await go('scene.stage.preview',{assetId:oldId})),oldPreview);assert.deepEqual(bytes(await go('render.preview',{assetId:oldStage.mapId})),oldMap)
 const outputs={},manifest={}
 for(const engine of ['godot','phaser']){
  const exp=bytes(await go('scene.stage.export',{assetId:saved.assetId,target:engine})),f=unzipSync(exp),prefix=engine==='phaser'?'assets/':'',m=JSON.parse(Buffer.from(f[prefix+'scene.json']))
  const me=m.props[index];assert.equal(me.animation.tag,'spin');assert.equal(me.animation.frames.length,8);assert.equal(me.animation.loop,true);assert.deepEqual(me.anchor,placement.anchor)
  assert.equal(me.collision,undefined);assert.equal(me.collisionFootprints,undefined)
  for(const [i,frame]of me.animation.frames.entries()){assert.equal(frame.duration,sourceProof.frames[i].ms);assert.equal(sha(Buffer.from(f[prefix+frame.image])),sourceProof.frames[i].compositeSha)}
  manifest[engine]=m;outputs[engine]={archiveBytes:exp.length,frameCount:8,frameHashes:me.animation.frames.map(q=>q.sha256)}
  if(runtime){const d=join(runtime,engine);mkdirSync(d,{recursive:true});for(const[n,b]of Object.entries(f)){const p=join(d,n);mkdirSync(dirname(p),{recursive:true});writeFileSync(p,b)}}
 }
 assert.deepEqual(manifest.godot,manifest.phaser)
 const savedArchive=bytes(await go('project.export_file',{assetIds:[oldId,saved.assetId]})),restored=(await app.call('project.import_file',{data:savedArchive.toString('base64')})).result.id
 assert.deepEqual(bytes((await app.call('scene.stage.preview',{projectId:restored,assetId:saved.assetId})).result),candidate)
 assert.deepEqual(bytes((await app.call('scene.stage.preview',{projectId:restored,assetId:oldId})).result),oldPreview)
 assert.deepEqual(readFileSync(sceneFile),sceneBytes);assert.deepEqual(readFileSync(sourceFile),sourceBytes)
 put('scene-native.png',candidate)
 const crop=bitmap(120,112);for(let y=0;y<112;y++)for(let x=0;x<120;x++){const i=((278+y)*after.w+245+x)*4;crop.data.set(after.data.subarray(i,i+4),(y*120+x)*4)}
 put('scene-native-closeup.png',png(crop));put('scene-closeup-3x.png',png(resize(crop,360,336)))
 const meta={scope:'actual Misli Meşə scene, optional decorative spinning station placement only; no collider/drive physics',sourceUnchanged:true,originalSceneUnchanged:true,terrainUnchanged:true,oldPropsUnchanged:oldStage.props.length,changedScenePixelsOnlyInsidePlacement:diff,placement,index,previewHash:sha(candidate),exports:outputs,sceneId:saved.assetId,propId,oldSceneId:oldId,portableReopenExact:true}
 put('scene-proof.json',JSON.stringify(meta,null,2)+'\n')
 if(runtime){writeFileSync(join(runtime,'scene-proof.json'),JSON.stringify(meta,null,2));writeFileSync(join(runtime,'combined-mechanical.spriteforge'),savedArchive)}
 console.log('PASS actual scene placement, engine package frame hashes and preserved original scene')
}finally{app.close()}
