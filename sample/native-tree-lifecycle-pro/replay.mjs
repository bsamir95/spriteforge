import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Engine} from '../../core/index.js'
import {bitmap,blit,decode,png,resize,bounds,region} from '../../core/raster.js'
import {authorTreeFamily,stateNames,dimensions,anchor,collision} from './tree.mjs'
const out=resolve(process.argv[2]??'output/native-tree-lifecycle');mkdirSync(out,{recursive:true})
const put=(n,b)=>writeFileSync(join(out,n),b)
const sha=b=>createHash('sha256').update(b).digest('hex'),e=new Engine(':memory:')
const sourcePath='sample/asset-production-pro/pilot2/willow-market.spriteforge',sourceBytes=readFileSync(sourcePath)
const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
const pngBytes=r=>Buffer.from(r.data,'base64')
function delta(a,b){let removed=0,added=0,changed=0,intersection=0,union=0
 for(let i=0;i<a.data.length;i+=4){const aa=!!a.data[i+3],ba=!!b.data[i+3];removed+=aa&&!ba;added+=!aa&&ba;intersection+=aa&&ba;union+=aa||ba;changed+=a.data.readUInt32BE(i)!==b.data.readUInt32BE(i)}
 return {removed,added,changed,intersection,union,iou:intersection/union}
}
try{
 const projectId=call('project.import_file',{data:sourceBytes.toString('base64')}).id
 const go=(tool,args={})=>call(tool,{projectId,...args}),current=()=>e.store.load(projectId).p,get=id=>current().assets[id]
 const old=structuredClone(current()),oldHashes=Object.fromEntries(Object.values(old.assets).map(a=>[a.id,sha(e.store.render(a).data)]))
 const originalScene=old.assets['c1ae9762-a05'],draft=structuredClone(originalScene.sceneStage),index=4,oldTree=old.assets[draft.props[index].assetId]
 const before=e.store.render(originalScene),originalRaster=e.store.render(oldTree),map=e.store.render(old.assets[draft.mapId])
 const profile=old.style
 // Project style metadata stays exactly as in the existing authored sample.
 const family=await authorTreeFamily(go,{palette:profile.palette}),root=get(family.source.id)
 const familyImages={},structImages={},report={scope:'Original native editable tree state forks; explicit saved scene replacements, not global calendar or generated hidden reconstruction',sourceFile:sourcePath,sourceHash:sha(sourceBytes),sourceAssetsUnchanged:Object.keys(old.assets).length,anchor,collision,dimensions,palette:profile.palette,states:{},scenes:{},commonLayerHashes:{},comparisonOrder:['old native','Stage D reference',...stateNames]}
 const layers=family.layerNames,accepted=new Set(profile.palette.map(x=>x.toLowerCase()))
 const common=layers.filter(name=>['Contact roots and lower trunk','Left lateral branch','Right lateral branch','Central leaders','Fine terminal twigs'].includes(name))
 for(const name of common)report.commonLayerHashes[name]=sha(e.store.render(root,0,root.layers.find(l=>l.name===name).id).data)
 for(const [state,a] of Object.entries(family.states)){
  const stored=get(a.id),image=e.store.render(stored),structure=bitmap(...dimensions),layerHashes={}
  assert.deepEqual(stored.anchor,[anchor[0]/dimensions[0],anchor[1]/dimensions[1]])
  assert.deepEqual(stored.collision,{x:anchor[0]-collision.width/2,y:anchor[1]-collision.height/2,...collision})
  assert.ok(stored.collision.y+stored.collision.height<=stored.height)
  for(const [n,l] of stored.layers.entries()){
    const raster=e.store.render(stored,0,l.id);layerHashes[l.name]=sha(raster.data)
    put(state+'-layer-'+n+'.png',png(raster))
    if(common.includes(l.name))assert.equal(layerHashes[l.name],report.commonLayerHashes[l.name])
    if(l.visible&&l.name!=='Cast shadow'&&l.name!=='Season material and fracture')blit(structure,raster,0,0)
  }
  // Distinct state shape measured on actual composite, not recolor score.
  assert.deepEqual([image.w,image.h],dimensions)
  let coverage=0
  for(let i=0;i<image.data.length;i+=4){assert.ok(image.data[i+3]===0||image.data[i+3]===255);if(image.data[i+3]){coverage++;assert.ok(accepted.has('#'+image.data.subarray(i,i+3).toString('hex')))}}
  familyImages[state]=image;structImages[state]=structure
  report.states[state]={assetId:a.id,visible:coverage,bounds:bounds(image),layerHashes,hidden:stored.layers.filter(l=>!l.visible).map(l=>l.name),rasterSha256:sha(image.data),anchor:stored.anchor,pixelScale:stored.pixelScale,tileSize:stored.tileSize,localCollision:stored.collision}
  put(state+'.png',png(image))
  const editable=pngBytes(go('editable_asset.export',{assetId:a.id}));put(state+'.sfasset.zip',editable)
 }
 for(const state of stateNames.slice(1))report.states[state].vsSummer=delta(familyImages.summer,familyImages[state])
 report.states.dead.vsWinterStructure=delta(structImages.winter,structImages.dead)
 report.states.broken.vsWinterStructure=delta(structImages.winter,structImages.broken)
 for(const state of ['autumn','winter','dead','broken'])assert.ok(report.states[state].vsSummer.removed>0,'Real native foliage/structure loss required')
 assert.ok(report.states.dead.vsWinterStructure.removed>0);assert.ok(report.states.broken.vsWinterStructure.removed>0)
 // Compare old original at its ground anchor and independent reference oak at
 // actual native scale. Reference is benchmark only, never a source layer.
 const ref=decode(readFileSync('sample/pro-reference-environment-fit/oak-64color.png')),refBounds=bounds(ref),refAnchor=[Math.floor(refBounds.x+refBounds.w/2),refBounds.y+refBounds.h-1]
 const board=bitmap(7*84,88),place=(r,a,n)=>blit(board,r,n*84+42-a[0],80-a[1])
 place(originalRaster,draft.props[index].anchor,0);place(ref,refAnchor,1)
 stateNames.forEach((s,i)=>place(familyImages[s],anchor,i+2))
 put('lineup-native.png',png(board));put('lineup-4x.png',png(resize(board,board.w*4,board.h*4)))
 const allScenes=bitmap(before.w*3,before.h*2);blit(allScenes,before,0,0)
 const placements=structuredClone(draft.props),stateSceneIds=[],baselineExports={}
 for(const target of ['godot','phaser'])baselineExports[target]=unzipSync(pngBytes(go('scene.stage.export',{assetId:originalScene.id,target})))
 for(const [k,state] of stateNames.entries()){
  const a=family.states[state],scene=structuredClone(draft)
  assert.deepEqual(scene.props[index].collision,collision)
  scene.props[index]={...scene.props[index],assetId:a.id,anchor}
  assert.deepEqual(scene.props.filter((_,i)=>i!==index),placements.filter((_,i)=>i!==index))
  const b=bounds(familyImages[state]),x=scene.props[index].x-anchor[0],y=scene.props[index].y-anchor[1]
  assert.ok(x+b.x>=0&&y+b.y>=0&&x+b.x+b.w<=before.w&&y+b.y+b.h<=before.h)
  const preview=decode(pngBytes(go('scene.stage.preview',{scene}))),saved=go('scene.stage.save',{scene,name:'Willow Market · oak '+state}).assetId
  assert.deepEqual(e.store.render(get(saved)).data,preview.data)
  const mask=bitmap(before.w,before.h);blit(mask,originalRaster,draft.props[index].x-draft.props[index].anchor[0],draft.props[index].y-draft.props[index].anchor[1]);blit(mask,familyImages[state],x,y)
  let outside=0,changed=0
  for(let p=0;p<preview.data.length;p+=4)if(preview.data.readUInt32BE(p)!==before.data.readUInt32BE(p)){changed++;if(!mask.data[p+3])outside++}
  assert.equal(outside,0);assert.ok(changed>0)
  blit(allScenes,preview,((k+1)%3)*before.w,Math.floor((k+1)/3)*before.h)
  put(state+'-scene.png',png(preview));stateSceneIds.push(saved)
  const reports={}
  for(const target of ['godot','phaser']){
    const zip=pngBytes(go('scene.stage.export',{assetId:saved,target})),files=unzipSync(zip),prefix=target==='phaser'?'assets/':'',baseline=baselineExports[target]
    for(const n of ['atlas.png','tileset.json','map.json'])assert.deepEqual(files[prefix+n],baseline[prefix+n])
    const manifest=JSON.parse(Buffer.from(files[prefix+'scene.json'])),previous=JSON.parse(Buffer.from(baseline[prefix+'scene.json']))
    assert.deepEqual(manifest.blocked,previous.blocked);assert.deepEqual(manifest.spawn,previous.spawn);assert.equal(manifest.terrainSha256,previous.terrainSha256)
    assert.deepEqual(manifest.props.filter((_,i)=>i!==index),previous.props.filter((_,i)=>i!==index))
    const p=manifest.props[index],frame=decode(Buffer.from(files[prefix+p.image]));assert.deepEqual(frame.data,familyImages[state].data)
    assert.deepEqual(p.anchor,anchor);assert.deepEqual(p.collision,collision)
    reports[target]={exactPNG:true,terrainExact:true,otherPropsExact:true,anchor:p.anchor,collision:p.collision}
    if(['summer','broken'].includes(state))put(state+'-'+target+'.zip',zip)
  }
  report.scenes[state]={assetId:saved,changedNativePixels:changed,outsideTargetMask:outside,nativeSceneHash:sha(preview.data),engineExports:reports}
 }
 put('scene-state-grid-native.png',png(allScenes))
 // Preserve all prior assets/metadata, style, terrain, prior scene and source.
 assert.deepEqual(current().style,profile)
 for(const [id,oldAsset] of Object.entries(old.assets)){assert.deepEqual(get(id),oldAsset);assert.equal(sha(e.store.render(get(id)).data),oldHashes[id])}
 assert.equal(sha(e.store.render(get(draft.mapId)).data),sha(map.data));assert.equal(sha(readFileSync(sourcePath)),sha(sourceBytes))
 const archive=pngBytes(go('project.export_file',{assetIds:[family.source.id,...Object.values(family.states).map(a=>a.id),...stateSceneIds]}));put('editable-tree-states.spriteforge',archive)
 const restoredId=call('project.import_file',{data:archive.toString('base64')}).id,rp=e.store.load(restoredId).p
 for(const a of [...Object.values(family.states),family.source]){
    const orig=get(a.id),reopened=rp.assets[a.id];assert.deepEqual(e.store.render(orig).data,e.store.render(reopened).data)
    for(const layer of orig.layers){assert.deepEqual(e.store.render(orig,0,layer.id).data,e.store.render(reopened,0,layer.id).data)}
 }
 for(const id of stateSceneIds)assert.deepEqual(e.store.render(get(id)).data,e.store.render(rp.assets[id]).data)
 report.portableExact=true;report.sourceUnchanged=true;report.terrainExact=true;report.sceneSize=[before.w,before.h];report.nativeEngineRuntime='not executed by source replay'
 put('proof.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2))
}finally{e.store.db.close()}
