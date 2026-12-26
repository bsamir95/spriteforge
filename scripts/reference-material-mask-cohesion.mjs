// Reviewed material adaptation of two real reference-derived static rasters.
// No automatic semantic masks, hidden geometry, global palette or source edits.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {Engine} from '../core/index.js'
import {bitmap,blit,decode,png,resize} from '../core/raster.js'
import {oklab,rgbNumber} from '../core/adaptive-palette.js'
import {protectedRasterMask} from '../core/protected-regions.js'
const [contextFile='sample/pro-reference-environment-fit/environment-context.spriteforge',out='sample/pro-reference-material-mask-cohesion']=process.argv.slice(2)
const root='sample/pro-reference-environment-fit',e=new Engine(':memory:'),sourceBytes=readFileSync(contextFile)
const sha=b=>createHash('sha256').update(b).digest('hex'),data=r=>Buffer.from(r.data,'base64')
const call=(t,args={})=>{const r=e.call(t,args);assert.ok(r.ok,t+': '+r.error?.message);return r}
const target=(p,t,args={})=>call(t,{projectId:p,...args})
const get=p=>e.store.load(p).p
const save=(n,b)=>writeFileSync(join(out,n),b)
const allColors=img=>[...new Set(Array.from({length:img.w*img.h},(_,i)=>i*4).filter(i=>img.data[i+3]===255).map(i=>'#'+img.data.subarray(i,i+3).toString('hex')))]
const choose=(...hex)=>hex.map(x=>'#'+x)
const order=colors=>[...colors].sort((a,b)=>oklab(rgbNumber(a))[0]-oklab(rgbNumber(b))[0])
mkdirSync(out,{recursive:true})
// Manually reviewed role swatches on the exact 64-color oak source. Dark
// ambiguous tones explicitly remain unmapped; not a learned classifier.
const leafColors=choose('4d5f41','4b5c40','506242','47583e','5f6e47','5a6a45','42523d','566643','3b4b3a','2d382f','6a794b','2e3b31','3e4e3a','384737','67764a','627349','44553e','303e33','959d60','334134','364436','8b945a','73804e','6f7d4d','91995e','788450','7f8954','848f57','a1a669','9ca265','67734f','505d4f','748461','869267','818c64','637056','65765d')
const barkColors=choose('4d3e36','534239','59463d','463a33','9a7056','664e42','61493e','8f6850','6c5042','3f3831','765646','705244','3a332f','795949','7e5c49','86604c','87634f','a3785b','aa7d5c','b08361','615249','67554a','504743')
const detailStone=order(choose('342a32','51505b','6b6870','8a8580','ada49a','d1c5b0'))
const detailWood=order(choose('342a32','503c42','694936','896047','b47b52','d9a36a','eac58a'))
const detailLeaf=order(choose('28483d','3e6548','58804d','79a15a','a9bc72'))
try{
 const originalId=call('project.import_file',{data:sourceBytes.toString('base64')}).result.id
 const original=get(originalId),originalSnapshot=structuredClone(original)
 // The second project is the explicit candidate review; the source archive and
 // its project remain untouched. Existing 28 palette colors are not modified.
 const p=call('project.import_file',{data:sourceBytes.toString('base64'),name:'Scoped material review · Willow candidate'}).result.id
 const style=structuredClone(original.style)
 const ramps={...style.materials,stone:[detailStone[0],detailStone[1],detailStone[3],detailStone.at(-1)],wood:[detailWood[0],detailWood[2],detailWood[4],detailWood.at(-1)],bark:[detailWood[0],detailWood[2],detailWood[4],detailWood.at(-2)],leaves:[detailLeaf[0],detailLeaf[1],detailLeaf[2],detailLeaf.at(-1)]}
 const go=(t,args={})=>target(p,t,args)
 go('style.update',{patch:{materials:ramps,locked:true}})
 assert.deepEqual(get(p).style.palette,style.palette)
 const report={scope:'Two original GPT ImageGen native 64-color reference drafts; manually scoped materials, not reconstruction or whole style conversion',candidateMaterialRamps:ramps,originalPalette:style.palette,assets:[]}
 const resultIds={},sourceIds={},changeMasks={}
 for(const key of ['forge','oak']){
  const srcPath=join(root,key+'-64color.png'),sourcePNG=readFileSync(srcPath),img=decode(sourcePNG)
  const old=Object.values(original.assets).find(a=>a.name===(key==='forge'?'Reference forge':'Reference Spreading oak'))
  assert.ok(old)
  const {asset}=go('image.import',{name:key+' · reviewed 64-color reference',png:sourcePNG.toString('base64'),provenance:JSON.stringify({source:'GPT generated, local native 64-color staging',sourceSha256:sha(sourcePNG)})}).result
  const assetId=asset.id,layerId=asset.layers[0].id
  go('asset.update',{assetId,patch:{anchor:old.anchor,pivot:old.pivot,pixelScale:1,tileSize:32,worldScale:32,perspective:old.perspective}})
  const inks=allColors(img),maskRows=[]
  const polygon=(points,combine='replace')=>go('selection.polygon',{assetId,points,combine})
  const rect=(x,y,width,height)=>go('selection.create_mask',{assetId,mode:'rectangle',x,y,width,height})
  const role=(name,colors,material,detailPalette,scope)=>{
   if(scope)scope()
   const args={assetId,layerIds:[layerId],colors,combine:scope?'intersect':'replace',ownership:'topmost'}
   const reviewed=go('material_masks.preview',args)
   const saved=go('material_masks.save',{...args,name,fingerprint:reviewed.result.fingerprint,expectedVersion:reviewed.version}).result
   save(key+'-'+material+'-mask.png',Buffer.from(reviewed.result.mask,'base64'))
   const mask=decode(Buffer.from(reviewed.result.mask,'base64'))
   maskRows.push({id:saved.maskId,name,material,mask,pixels:reviewed.result.selectedPixels})
   return {layerId,materialMaskId:saved.maskId,projectMaterial:material,mode:'absolute-lightness',detailPalette}
  }
  let parts,protectedNames=[]
  if(key==='forge'){
   // Native source screenshot reviewed: roof planes only, not chimney stone,
   // sky, timber/gable or fireplace. Two polygon selections deliberately join
   // the visible roof surfaces. Conservative edges left untouched.
   parts=[
    role('Roof slate surfaces',inks,'stone',detailStone,()=>{
     polygon([[35,19],[88,19],[92,23],[72,48],[23,48],[31,32]])
     polygon([[78,39],[97,38],[123,48],[123,51],[107,57],[77,47]],'add')
    }),
    role('Door timber',inks,'wood',detailWood,()=>rect(38,62,12,19))
   ]
   for(const [name,box] of [['Cool glass accent',[57,61,12,12]],['Warm forge glow',[13,63,14,12]],['Slate edge reference',[54,25,2,2]]]){
    rect(...box);go('protected_regions.save',{assetId,name});protectedNames.push(name)
   }
  }else{
   parts=[role('Reviewed foliage swatches',leafColors,'leaves',detailLeaf),role('Reviewed bark swatches',barkColors,'bark',detailWood)]
   rect(36,66,3,3);go('protected_regions.save',{assetId,name:'Root contact detail'});protectedNames=['Root contact detail']
  }
  go('selection.create_mask',{assetId,mode:'clear'})
  const source=structuredClone(get(p).assets[assetId]),protection=protectedRasterMask(e.store,source)
  const args={assetId,parts,expectedVersion:e.store.row(p).version},review=go('reference_style.adapt_preview',args).result
  assert.ok(review.canApply)
  const before=decode(Buffer.from(review.before,'base64')),after=decode(Buffer.from(review.after,'base64')),changed=decode(Buffer.from(review.changedMask,'base64'))
  assert.deepEqual(before.data,img.data)
  let protectedVisible=0,unmappedVisible=0,changedCount=0
  for(let i=0;i<img.data.length;i+=4){
   const differs=img.data.readUInt32BE(i)!==after.data.readUInt32BE(i),scope=maskRows.find(r=>r.mask.data[i+3])
   assert.equal(img.data[i+3],after.data[i+3]);assert.equal(!!changed.data[i+3],differs)
   if(img.data[i+3]&&protection.data[i+3]){protectedVisible++;assert.ok(!differs)}
   if(img.data[i+3]&&!scope){unmappedVisible++;assert.ok(!differs)}
   if(differs){assert.ok(scope&&!protection.data[i+3]);changedCount++}
  }
  assert.equal(changedCount,review.changedPixels)
  const {assetId:copyId}=go('reference_style.adapt_apply',{...args,fingerprint:review.fingerprint,approved:true,name:key+' · scoped material candidate'}).result
  assert.equal(e.store.row(p).version,args.expectedVersion+1)
  const copy=get(p).assets[copyId]
  assert.equal(copy.layers.length,1);assert.deepEqual(copy.materialMasks,source.materialMasks)
  assert.deepEqual(copy.protectedRegions,source.protectedRegions);assert.deepEqual(get(p).assets[assetId],source)
  assert.deepEqual(e.store.render(copy).data,after.data)
  save(key+'-before.png',png(before));save(key+'-after.png',png(after));save(key+'-changed.png',png(changed))
  const board=bitmap(img.w*2,img.h);blit(board,before,0,0);blit(board,after,img.w,0);save(key+'-comparison-native.png',png(board));save(key+'-comparison-4x.png',png(resize(board,board.w*4,board.h*4)))
  resultIds[key]=copyId;sourceIds[key]=assetId;changeMasks[key]=changed
  report.assets.push({key,source:srcPath,sourceAssetId:assetId,copyId,sourceSha256:sha(sourcePNG),native:[img.w,img.h],changedPixels:changedCount,protectedVisible,unmappedVisible,protectedNames,parts:review.parts,collapsedEdges:review.collapsedEdges.count,reversedEdges:review.reversedEdges.count,warnings:review.warnings,paletteConforming:review.paletteConforming,outsideProjectPalettePixels:review.outsideProjectPalettePixels,maskPixelCounts:maskRows.map(({id,name,pixels})=>({id,name,pixels})),sourceUnchanged:true})
 }
 const oldScene=Object.values(original.assets).find(a=>a.name==='Reference environment · all-seven')
 const originalScene=structuredClone(oldScene.sceneStage),baselineContext=structuredClone(originalScene),context=structuredClone(originalScene)
 for(const [i,prop] of context.props.entries()){
  const name=original.assets[prop.assetId].name,key=name==='Reference forge'?'forge':name==='Reference Spreading oak'?'oak':null
  if(key){prop.assetId=resultIds[key];baselineContext.props[i].assetId=sourceIds[key]}
 }
 // Compare equivalent 64-color source placements against the scoped result,
 // rather than crediting unrelated differences from the older shared32 art.
 const nativeBefore=decode(data(go('scene.stage.preview',{scene:baselineContext}).result)),nativeAfter=decode(data(go('scene.stage.preview',{scene:context}).result))
 assert.deepEqual([nativeBefore.w,nativeBefore.h],[384,320]);assert.deepEqual([nativeAfter.w,nativeAfter.h],[384,320])
 let sceneChanged=0
 for(let i=0;i<nativeBefore.data.length;i+=4){
  if(nativeBefore.data.readUInt32BE(i)===nativeAfter.data.readUInt32BE(i))continue
  const x=(i/4)%nativeBefore.w,y=Math.floor(i/4/nativeBefore.w)
  assert.ok(context.props.some(prop=>{
   const key=Object.keys(resultIds).find(k=>resultIds[k]===prop.assetId)
   if(!key)return false
   const m=changeMasks[key],lx=x-prop.x+prop.anchor[0],ly=y-prop.y+prop.anchor[1]
   return lx>=0&&ly>=0&&lx<m.w&&ly<m.h&&m.data[(ly*m.w+lx)*4+3]===255
  }),'Scene changed outside explicit material pixel mask')
  sceneChanged++
 }
 const sceneId=go('scene.stage.save',{scene:context,name:'Willow · scoped two-material reference candidates'}).result.assetId
 assert.deepEqual(e.store.render(get(p).assets[sceneId]).data,nativeAfter.data)
 const sceneBoard=bitmap(768,320);blit(sceneBoard,nativeBefore,0,0);blit(sceneBoard,nativeAfter,384,0)
 save('scene-before-after-native.png',png(sceneBoard));save('scene-after-native.png',png(nativeAfter))
 const portable=go('project.export_file',{assetIds:[sceneId,...Object.values(resultIds)]}).result.data
 save('editable-context.spriteforge',Buffer.from(portable,'base64'))
 const restored=call('project.import_file',{data:portable}).result.id
 for(const id of [sceneId,...Object.values(resultIds)])assert.deepEqual(e.store.render(get(restored).assets[id]).data,e.store.render(get(p).assets[id]).data)
 assert.deepEqual(get(originalId),originalSnapshot);assert.equal(sha(readFileSync(contextFile)),sha(sourceBytes));assert.deepEqual(get(p).style.palette,style.palette)
 report.scene={id:sceneId,changedPixels:sceneChanged,baseline:"same exact native 64-color source placements, not prior shared32 recoloring",outsideReviewedChangedMask:0,sourceSceneUnchanged:true,native:[384,320],portableExact:3}
 report.originalStyleAndSourceUnchanged=true
 save('proof.json',Buffer.from(JSON.stringify(report,null,2)+'\n'));console.log(JSON.stringify(report,null,2))
}finally{e.store.db.close()}
