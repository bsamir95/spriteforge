// Intentional snow material role mapping for one separate editable candidate.
// Only the explicitly authored winter snow layer is eligible, no inference.
import assert from 'node:assert/strict'
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {Engine} from '../../core/index.js'
import {bitmap,blit,png,decode,resize} from '../../core/raster.js'
const treeDir=resolve(process.argv[2]??'output/native-tree-lifecycle')
const houseDir=resolve(process.argv[3]??'sample/building-weather-depth/proof')
const out=resolve(process.argv[4]??'output/tree-snow-material');mkdirSync(out,{recursive:true})
const put=(n,b)=>writeFileSync(join(out,n),b),sha=b=>createHash('sha256').update(b).digest('hex')
const source=readFileSync(join(treeDir,'editable-tree-states.spriteforge'))
const treeProof=JSON.parse(readFileSync(join(treeDir,'proof.json')))
const houseProof=JSON.parse(readFileSync(join(houseDir,'proof.json')))
const houseBytes=readFileSync(join(houseDir,'snow.png')),house=decode(houseBytes)
assert.equal(sha(houseBytes),houseProof.snowHash,'House source proof mismatch')
const houseColors=[...new Set(houseProof.weatherLayers.flatMap(l=>l.colors.map(c=>c.toLowerCase())))].sort()
const ramp=['#536b73','#65858f','#829fa8','#88a8af','#b1cbd0','#d5e3e2','#f0f1e6']
assert.deepEqual(houseColors,[...ramp].sort())
const map={'#47777c':'#536b73','#a4c7b8':'#88a8af','#d1c5b0':'#d5e3e2'}
const names={'#47777c':'ground snow contact shade','#a4c7b8':'shaded snow','#d1c5b0':'lit snow'}
const e=new Engine(':memory:'),run=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r}
const call=(tool,args={})=>run(tool,args).result
const read=pid=>e.store.load(pid).p
const bytes=r=>Buffer.from(r.data,'base64')
const rgbaSet=im=>new Set(Array.from({length:im.w*im.h},(_,i)=>im.data[i*4+3]?'#'+im.data.subarray(i*4,i*4+3).toString('hex'):null).filter(Boolean))
try{
 const originalId=call('project.import_file',{data:source.toString('base64')}).id
 const candidateId=call('project.import_file',{data:source.toString('base64')}).id
 assert.notEqual(originalId,candidateId)
 const sourceProject=structuredClone(read(originalId)),before=structuredClone(read(candidateId))
 const go=(tool,args={})=>call(tool,{projectId:candidateId,...args}),version=()=>run('workspace.inspect',{projectId:candidateId}).version
 const get=id=>read(candidateId).assets[id],winter=get(treeProof.states.winter.assetId)
 assert.ok(winter);assert.equal(sha(e.store.render(winter).data),treeProof.states.winter.rasterSha256)
 const basePalette=before.style.palette
 assert.equal(basePalette.length,28);assert.equal(new Set([...basePalette,...ramp].map(c=>c.toLowerCase())).size,35)
 assert.ok([...rgbaSet(house)].every(c=>[...basePalette,...ramp].map(p=>p.toLowerCase()).includes(c)), 'House contains color outside proposed shared project palette')
 // Candidate profile only. All source assets, old base palette roles, and
 // original project are untouched. Added colors are explicit house snow roles.
 go('style.update',{patch:{palette:[...basePalette,...ramp]}})
 assert.deepEqual(read(candidateId).style.palette,[...basePalette,...ramp])
 const sourceLayer=winter.layers.find(l=>l.name==='Season material and fracture')
 const oldSnow=e.store.render(winter,0,sourceLayer.id)
 assert.deepEqual([...rgbaSet(oldSnow)].sort(),Object.keys(map).sort(),'Refuse if non-snow RGB appears in named winter snow layer')
 const counts=Object.fromEntries(Object.keys(map).map(c=>[c,0])),runs=[]
 for(let y=0;y<oldSnow.h;y++)for(let x=0;x<oldSnow.w;){
  const k=(y*oldSnow.w+x)*4,a=oldSnow.data[k+3]
  if(!a){x++;continue}
  assert.equal(a,255);const c='#'+oldSnow.data.subarray(k,k+3).toString('hex'),ink=map[c]
  assert.ok(ink,'Refuse unknown material RGB')
  let end=x+1
  while(end<oldSnow.w&&oldSnow.data.readUInt32BE((y*oldSnow.w+end)*4)===oldSnow.data.readUInt32BE(k))end++
  if(c==='#47777c')assert.ok(y>=73,'Deep shade role must be on declared ground snow contact')
  counts[c]+=end-x;runs.push({x,y,length:end-x,color:ink});x=end
 }
 assert.deepEqual(counts,{'#47777c':45,'#a4c7b8':141,'#d1c5b0':210})
 const id=go('asset.duplicate',{assetId:winter.id,name:'Spreading oak · winter shared snow candidate'}).assetId
 const target=get(id),targetLayer=target.layers.find(l=>l.name===sourceLayer.name)
 const review=go('workflow.preview',{steps:[{tool:'draw.pixel_runs',args:{assetId:id,layerId:targetLayer.id,runs}}]})
 assert.ok(review.reviewToken)
 const result=go('workflow.batch',{steps:[{tool:'draw.pixel_runs',args:{assetId:id,layerId:targetLayer.id,runs}}],reviewToken:review.reviewToken,expectedVersion:version()})
 const after=get(id),oldImage=e.store.render(winter),newImage=e.store.render(after),newSnow=e.store.render(after,0,targetLayer.id)
 const checks={mapped:0,alphaChanges:0,outsideSnow:0}
 for(let k=0;k<oldSnow.data.length;k+=4){
  assert.equal(oldSnow.data[k+3],newSnow.data[k+3])
  if(oldSnow.data[k+3]){
   const old='#'+oldSnow.data.subarray(k,k+3).toString('hex')
   assert.equal('#'+newSnow.data.subarray(k,k+3).toString('hex'),map[old])
   checks.mapped++
  }else assert.deepEqual(newSnow.data.subarray(k,k+4),oldSnow.data.subarray(k,k+4))
  if(oldImage.data[k+3]!==newImage.data[k+3])checks.alphaChanges++
  if(oldImage.data.readUInt32BE(k)!==newImage.data.readUInt32BE(k)&&!oldSnow.data[k+3])checks.outsideSnow++
 }
 assert.deepEqual(checks,{mapped:396,alphaChanges:0,outsideSnow:0})
 const exactLayers=[]
 for(const l of winter.layers.filter(l=>l.id!==sourceLayer.id)){
   const q=after.layers.find(q=>q.name===l.name)
   assert.deepEqual(q,l);assert.deepEqual(e.store.render(after,0,q.id).data,e.store.render(winter,0,l.id).data)
   exactLayers.push(q.name)
 }
 for(const k of ['width','height','anchor','pivot','collision','pixelScale','tileSize','worldScale','perspective'])assert.deepEqual(after[k],winter[k])
 assert.deepEqual([...rgbaSet(newSnow)].sort(),Object.values(map).sort())
 // Reuse the original winter state in the exact same saved world placement.
 const winterScene=get(treeProof.scenes.winter.assetId),scene=structuredClone(winterScene.sceneStage),at=scene.props.findIndex(p=>p.assetId===winter.id)
 assert.ok(at>=0);scene.props[at].assetId=id
 const preview=decode(bytes(go('scene.stage.preview',{scene}))),oldScene=e.store.render(winterScene)
 const placement=scene.props[at],saved=go('scene.stage.save',{scene,name:'Willow Market · unified snow material candidate'}).assetId
 assert.deepEqual(e.store.render(get(saved)).data,preview.data)
 let sceneDiff=0,sceneOutside=0
 for(let y=0;y<preview.h;y++)for(let x=0;x<preview.w;x++){
   const k=(y*preview.w+x)*4
   if(preview.data.readUInt32BE(k)===oldScene.data.readUInt32BE(k))continue
   sceneDiff++
   const u=x-placement.x+placement.anchor[0],v=y-placement.y+placement.anchor[1]
   if(u<0||v<0||u>=oldSnow.w||v>=oldSnow.h||!oldSnow.data[(v*oldSnow.w+u)*4+3])sceneOutside++
 }
 assert.equal(sceneOutside,0);assert.ok(sceneDiff>0)
 for(const [key,old] of Object.entries(before.assets))assert.deepEqual(get(key),old)
 assert.deepEqual(read(originalId),sourceProject)
 assert.equal(sha(readFileSync(join(treeDir,'editable-tree-states.spriteforge'))),sha(source))
 assert.equal(sha(readFileSync(join(houseDir,'snow.png'))),houseProof.snowHash)
 // Board is two native pairs: same house and original tree above; same house
 // with candidate below. House uses its actual scene pivot [42,84].
 const board=bitmap(218,216);for(let i=0;i<board.data.length;i+=4)board.data.set([115,135,116,255],i)
 const houseAnchor=houseProof.geometry.pivot.map((p,i)=>Math.round(p*[house.w,house.h][i]))
 assert.deepEqual(houseAnchor,[42,84])
 const treeAnchor=treeProof.anchor
 for(const [index,image] of [oldImage,newImage].entries()){
  const ground=88+index*104
  blit(board,house,52-houseAnchor[0],ground-houseAnchor[1])
  blit(board,image,158-treeAnchor[0],ground-treeAnchor[1])
 }
 for(const [n,c] of ramp.entries()){
  const raw=Buffer.from(c.slice(1),'hex');for(let y=204;y<213;y++)for(let x=16+n*27;x<36+n*27;x++)board.data.set([...raw,255],(y*board.w+x)*4)
 }
 put('shared-snow-native.png',png(board));put('shared-snow-4x.png',png(resize(board,board.w*4,board.h*4)))
 put('candidate.png',png(newImage));put('candidate-snow-layer.png',png(newSnow))
 const sceneBoard=bitmap(oldScene.w*2,oldScene.h);blit(sceneBoard,oldScene,0,0);blit(sceneBoard,preview,oldScene.w,0);put('winter-scene-ab-native.png',png(sceneBoard))
 const archive=bytes(go('editable_asset.export',{assetId:id}));put('candidate.sfasset.zip',archive)
 const treeAssets=Object.values(treeProof.states).map(s=>s.assetId)
 const portable=bytes(go('project.export_file',{assetIds:[...treeAssets,id]}))
 put('candidate-tree-family.spriteforge',portable)
 const reopened=call('project.import_file',{data:portable.toString('base64')}).id,rp=read(reopened)
 assert.deepEqual(rp.style.palette,[...basePalette,...ramp])
 for(const key of [...treeAssets,id]){const a=rp.assets[key],old=get(key);assert.deepEqual(e.store.render(a).data,e.store.render(old).data);for(const l of old.layers)assert.deepEqual(e.store.render(a,0,l.id).data,e.store.render(old,0,l.id).data)}
 const report={scope:'Exact candidate-only snow material roles on one already authored winter layer; no shape or palette-wide recolor, no art score',sourceHash:sha(source),sourceProjectAndPaletteExact:true,sourceAssetsInCandidateExact:Object.keys(before.assets).length,originalTreeStatesExact:treeAssets.length,houseSourceHash:sha(houseBytes),houseRoleRamp:ramp,houseNativePaletteExact:true,basePaletteUnchanged:basePalette,extendedCandidatePalette:[...basePalette,...ramp],mapping:Object.fromEntries(Object.keys(map).map(c=>[c,{to:map[c],role:names[c],pixels:counts[c]}])),layer:sourceLayer.name,runCount:runs.length,...checks,otherLayersExact:exactLayers,anchor:after.anchor,collision:after.collision,sceneChangedPixels:sceneDiff,sceneOutsideSnowMask:sceneOutside,scenePlacementUnchanged:true,portableExact:true,sourceNativeHash:sha(oldImage.data),candidateNativeHash:sha(newImage.data),candidateSnowLayerSha256:sha(newSnow.data),houseSnowProof:houseProof.snowHash}
 put('proof.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2))
}finally{e.store.db.close()}
