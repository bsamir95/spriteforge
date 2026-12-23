import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {studio} from '../../../sdk.js'
import {decode,png,bitmap,blit,resize,color} from '../../../core/raster.js'
const out=resolve(process.argv[2]??'/tmp/pilot17-bellows')
const app=studio({database:':memory:'})
const W=(n,b)=>writeFile(join(out,n),b)
try{
 const base=await readFile(join(out,'base.spriteforge')),ids=JSON.parse(await readFile(join(out,'base-ids.json'),'utf8'))
 const projectId=(await app.call('project.import_file',{data:base.toString('base64')})).result.id
 const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
 const revision=async()=>(await app.call('workspace.inspect',{projectId})).version
 const {id:assetId,wood,leather,iron,sourceAssetId,sourceLayerId,leatherSourceAssetId,leatherSourceLayerId,colors:C}=ids
 const maskSpecs=[
  {name:'Upper oak grain area',layerIds:[wood],colors:[C.wood,C.woodL,C.woodH,C.woodD,C.grain],seeds:[[28,14]]},
  {name:'Leather folded chamber',layerIds:[leather],colors:[C.leather,C.leatherD,C.leatherL,C.leatherH]}
 ],masks=[]
 const getPng=async()=>Buffer.from((await go('render.preview',{assetId})).data,'base64')
 const before=await getPng(),beforeImg=decode(before)
 for(const spec of maskSpecs){
  const {name,...args}=spec,r=await revision(),p=await go('material_masks.preview',{assetId,...args})
  assert.equal(await revision(),r);assert.deepEqual(await getPng(),before)
  const save=await go('material_masks.save',{assetId,...args,name,fingerprint:p.fingerprint,expectedVersion:r})
  assert.equal(save.selectedPixels,p.selectedPixels);masks.push({name,maskId:save.maskId,pixels:save.selectedPixels})
  await W(name.startsWith('Upper')?'wood-mask.png':'leather-mask.png',Buffer.from(p.data,'base64'))
  await W(name.startsWith('Upper')?'wood-mask-binary.png':'leather-mask-binary.png',Buffer.from(p.mask,'base64'))
 }
 await go('material_masks.activate',{assetId,maskId:masks[0].maskId})
 const selected=decode(await readFile(join(out,'wood-mask-binary.png')))
 const sourceBefore=(await go('render.preview',{assetId:sourceAssetId})).data
 let proof
 if(process.env.PILOT17_MASK_ONLY!=='1'){
  const recipe={assetId,layerId:wood,baseColors:[C.wood,C.woodL],sourceAssetId,sourceLayerId,sourceRect:{x:0,y:0,width:11,height:5},points:[[19,16],[27,15],[36,14]],spacing:9,rotation:0,variation:'mirror-x',seed:17,margin:1}
  const rev=await revision(),p=await go('material_brush.preview',recipe)
  assert.equal(await revision(),rev)
  assert.deepEqual(await getPng(),before)
  await go('material_brush.apply',{...recipe,fingerprint:p.fingerprint,expectedVersion:rev})
  const after=await getPng(),im=decode(after)
  assert.equal(after.toString('base64'),p.after)
  let changed=0;for(let i=0;i<im.data.length;i+=4){assert.equal(im.data[i+3],beforeImg.data[i+3]);if(im.data.readUInt32BE(i)!==beforeImg.data.readUInt32BE(i)){changed++;assert.equal(selected.data[i+3],255)}}
  assert.ok(changed>0);assert.equal((await go('render.preview',{assetId:sourceAssetId})).data,sourceBefore)
  const leatherMask=decode(await readFile(join(out,'leather-mask-binary.png')))
  await go('material_masks.activate',{assetId,maskId:masks[1].maskId})
  const lRecipe={assetId,layerId:leather,baseColors:[C.leather,C.leatherL],sourceAssetId:leatherSourceAssetId,sourceLayerId:leatherSourceLayerId,sourceRect:{x:0,y:0,width:7,height:3},points:[[18,24],[28,26],[39,27]],spacing:10,rotation:0,variation:'fixed',seed:17,margin:0}
  const lrev=await revision(),lp=await go('material_brush.preview',lRecipe)
  assert.equal(await revision(),lrev)
  assert.ok(lp.metrics.changedPixels>0)
  await go('material_brush.apply',{...lRecipe,fingerprint:lp.fingerprint,expectedVersion:lrev})
  const final=await getPng(),fImg=decode(final);assert.equal(final.toString('base64'),lp.after)
  let leatherChanged=0;for(let at=0;at<fImg.data.length;at+=4){assert.equal(fImg.data[at+3],im.data[at+3]);if(fImg.data.readUInt32BE(at)!==im.data.readUInt32BE(at)){leatherChanged++;assert.equal(leatherMask.data[at+3],255);assert.equal(selected.data[at+3],0)}}
  assert.equal(leatherChanged,lp.metrics.changedPixels)
  await W('bellows-wood-only.png',after);await W('bellows-textured.png',final)
  await W('brush-change-mask.png',Buffer.from(p.changedMask,'base64'))
  const sheet=bitmap(112,44);sheet.data.fill(Buffer.from(color(C.ground)));blit(sheet,beforeImg,0,0);blit(sheet,fImg,56,0);await W('bellows-before-after-3x.png',png(resize(sheet,336,132)))
  proof={changedWoodPixels:changed,changedLeatherPixels:leatherChanged,alphaUnchanged:true,sourceUnchanged:true,previewExact:true,allChangedWithinMask:true,recipe,leatherRecipe:lRecipe}
 }
 const arc=await go('editable_asset.export',{assetId})
 await W('bellows.sfasset.zip',Buffer.from(arc.data,'base64'))
 await W('material-studies.spriteforge',Buffer.from((await go('project.export_file')).data,'base64'))
 const restoredProject=(await app.call('project.create',{name:'Restore native material drawing'})).result.id
 const res=async(tool,args={})=>(await app.call(tool,{projectId:restoredProject,...args})).result
 const v=(await app.call('workspace.inspect',{projectId:restoredProject})).version
 const p=await res('editable_asset.preview',{data:arc.data}),a=await res('editable_asset.restore',{data:arc.data,expectedVersion:v,fingerprint:p.fingerprint})
 assert.equal((await res('render.preview',{assetId:a.assetId})).data,(await getPng()).toString('base64'))
 const restored=(await res('material_masks.list',{assetId:a.assetId})).masks
 assert.deepEqual(restored.map(({name,pixels})=>({name,pixels})),masks.map(({name,pixels})=>({name,pixels})))
 await W('material-proof.json',JSON.stringify({masks,brush:proof,archiveExact:true,restoredMasks:true},null,2))
 console.log({masks,brush:proof})
}finally{app.close()}
