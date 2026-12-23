import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png,resize,color} from '../../../core/raster.js'
const out=resolve(process.argv[2]??'/tmp/pilot19-planter'),app=studio({database:':memory:'})
const W=(n,b)=>writeFile(join(out,n),b)
try{
 const ids=JSON.parse(await readFile(join(out,'base-ids.json'),'utf8')),projectId=(await app.call('project.import_file',{data:(await readFile(join(out,'base.spriteforge'))).toString('base64')})).result.id
 const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result,rev=async()=>(await app.call('workspace.inspect',{projectId})).version
 const {assetId,layerId,guideAssetId,guideLayerId,colors:C,ramp}=ids
 const render=async id=>Buffer.from((await go('render.preview',{assetId:id})).data,'base64')
 const before=await render(assetId),guideBefore=await render(guideAssetId)
 const m={assetId,layerIds:[layerId],colors:[C.stone],seeds:[[18,22]]}
 const mp=await go('material_masks.preview',m),save=await go('material_masks.save',{...m,name:'Carved stone panel',fingerprint:mp.fingerprint,expectedVersion:await rev()})
 await go('material_masks.activate',{assetId,maskId:save.maskId})
 const maskOriginal=decode(Buffer.from(mp.mask,'base64'))
 // Run explicit refinement: remove a few pixels through the real selection
 // brush without disturbing the underlying painted stone or named identity.
 await go('selection.paint_mask',{assetId,mode:'subtract',points:[[10,21],[10,22],[10,23]]})
 const mr=await rev(),up=await go('material_masks.update_preview',{assetId,maskId:save.maskId,expectedVersion:mr})
 assert.ok(up.removedPixels>0);assert.equal(await rev(),mr)
 await go('material_masks.update_apply',{assetId,maskId:save.maskId,expectedVersion:mr,fingerprint:up.fingerprint})
 await go('material_masks.activate',{assetId,maskId:save.maskId})
 const mask=decode(Buffer.from(up.mask,'base64'))
 const parameters={assetId,layerId,guideAssetId,guideLayerId,baseColors:[C.stone],ramp,lightSource:'manual',light:'top-left',radius:1,maxSteps:1,threshold:10}
 const rev0=await rev(),previews=[]
 for(const depth of [1,2,4,8]){
  const p=await go('material_relief.preview',{...parameters,depth});assert.equal(await rev(),rev0);assert.deepEqual(await render(assetId),before)
  previews.push({depth,p});await W('planter-depth-'+depth+'.png',Buffer.from(p.after,'base64'))
 }
 const board=bitmap(40*5,38);board.data.fill(Buffer.from(color(C.ground)))
 blit(board,decode(before),0,0);for(const [i,{p}] of previews.entries())blit(board,decode(Buffer.from(p.after,'base64')),40*(i+1),0)
 await W('relief-depth-comparison-3x.png',png(resize(board,600,114)))
 // Choose explicitly reviewed setting for saved example. Override from CLI env
 // to reproduce a different reviewed variant; default is the quiet candidate.
 const depth=Number(process.env.PILOT19_RELIEF_DEPTH??2),p=previews.find(r=>r.depth===depth).p
 assert.ok(p.metrics.changedPixels>0)
 await go('material_relief.apply',{...parameters,depth,expectedVersion:rev0,fingerprint:p.fingerprint})
 const after=await render(assetId);assert.equal(after.toString('base64'),p.after)
 const a=decode(before),b=decode(after)
 let changed=0;for(let at=0;at<a.data.length;at+=4){assert.equal(a.data[at+3],b.data[at+3]);if(a.data.readUInt32BE(at)!==b.data.readUInt32BE(at)){changed++;assert.equal(mask.data[at+3],255)}}
 assert.equal(changed,p.metrics.changedPixels);assert.deepEqual(await render(guideAssetId),guideBefore)
 await go('history.undo');assert.deepEqual(await render(assetId),before);await go('history.redo');assert.deepEqual(await render(assetId),after)
 await W('planter-after.png',after);await W('relief-mask.png',Buffer.from(p.changedMask,'base64'));await W('material-mask-refinement.png',Buffer.from(up.data,'base64'))
 const pair=bitmap(80,38);pair.data.fill(Buffer.from(color(C.ground)));blit(pair,a,0,0);blit(pair,b,40,0);await W('planter-before-after-3x.png',png(resize(pair,240,114)))
 const arc=await go('editable_asset.export',{assetId}),project=await go('project.export_file')
 await W('planter.sfasset.zip',Buffer.from(arc.data,'base64'));await W('planter-with-height-guide.spriteforge',Buffer.from(project.data,'base64'))
 const pid=(await app.call('project.import_file',{data:project.data})).result.id
 assert.equal((await app.call('render.preview',{projectId:pid,assetId})).result.data,after.toString('base64'))
 assert.equal((await app.call('render.preview',{projectId:pid,assetId:guideAssetId})).result.data,guideBefore.toString('base64'))
 await W('relief-proof.json',JSON.stringify({depth,metrics:p.metrics,maskRefinement:{maskId:save.maskId,before:save.selectedPixels,after:up.selectedPixels,removed:up.removedPixels},previewExact:true,alphaExact:true,guideExact:true,undoRedoExact:true,portableReopenExact:true,allChangeWithinUpdatedMask:true,comparisons:previews.map(r=>({depth:r.depth,metrics:r.p.metrics}))},null,2))
 console.log({depth,metrics:p.metrics,refine:{before:save.selectedPixels,after:up.selectedPixels,removed:up.removedPixels}})
}finally{app.close()}
