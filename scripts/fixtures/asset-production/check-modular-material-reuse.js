// Recolour one genuine modular building component through existing material tools.
// This is a bounded, reviewed tone mapping; not automated material recognition.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {tmpdir} from 'node:os'
import {createHash} from 'node:crypto'
import {studio} from '../../../sdk.js'
import {decode} from '../../../core/raster.js'

const kit=resolve(process.argv[2]??'sample/asset-production-pro/pilot13-buildings'),out=resolve(process.argv[3]??'output/pilot14-material-reuse')
const config=process.argv[4]?JSON.parse(await readFile(resolve(process.argv[4]),'utf8')):{
  manifest:'module-proof.json',buildIndex:0,slug:'door-cottage',sourceColors:['#805b40','#a5754b','#c38f5c'],
  targetColors:['#435c58','#577b70','#799185'], expectedBefore:'composition-0.png',
  descriptor:{kind:'village-door',sockets:[{name:'base',point:[58,94],accepts:['village-wall']}]}
}
const manifest=JSON.parse(await readFile(join(kit,config.manifest),'utf8')),build=manifest.builds[config.buildIndex],original=build.recipe
const tmp=await mkdtemp(join(tmpdir(),'sf-modular-material-')),app=studio({database:join(tmp,'project.sqlite')})
const raster=s=>decode(Buffer.from(s,'base64')),sha=s=>createHash('sha256').update(raster(s).data).digest('hex')
try{
 await mkdir(out,{recursive:true})
 const projectId=(await app.call('project.create',{name:'Native reviewed modular material variant'})).result.id
 const run=(tool,args={})=>app.call(tool,{projectId,...args}),go=async(tool,args={})=>(await run(tool,args)).result
 const ver=async()=>(await run('workspace.inspect')).version
 await go('style.update',{patch:{palette:manifest.palette,locked:true,pixelScale:1,worldScale:32,tileSize:32}})
 const restored=new Map(),pixels=new Map()
 for(const part of original.parts){
   const mod=manifest.modules.find(m=>m.assetId===part.sourceAssetId);assert.ok(mod)
   const data=(await readFile(join(kit,mod.slug+'.sfasset.zip'))).toString('base64'),p=await run('editable_asset.preview',{data})
   const saved=await go('editable_asset.restore',{data,fingerprint:p.result.fingerprint,expectedVersion:p.version})
   restored.set(part.sourceAssetId,{id:saved.assetId,slug:mod.slug});pixels.set(saved.assetId,(await go('render.preview',{assetId:saved.assetId})).data)
 }
 const recipe={...original,parts:original.parts.map(p=>({...p,sourceAssetId:restored.get(p.sourceAssetId).id}))}
 const originalReview=await go('modular_assembly.preview',{recipe,expectedVersion:await ver()})
 assert.equal(sha(originalReview.data),sha((await readFile(join(kit,config.expectedBefore))).toString('base64')))
 const target=Array.from(restored.values()).find(v=>v.slug===config.slug);assert.ok(target)
 const association=recipe.parts.find(p=>p.sourceAssetId===target.id)
 if(config.descriptor)await go('modular_component.register',{assetId:target.id,definition:config.descriptor,expectedVersion:await ver()})
 const a=(await go('asset.inspect',{assetId:target.id})).asset
 await go('selection.create_mask',{assetId:target.id,mode:'rectangle',x:0,y:0,width:a.width,height:a.height})
 const ramp={assetId:target.id,layerId:association.layerIds[0],sourceColors:config.sourceColors,
   recipe:{format:'spriteforge-material-ramp',version:1,name:'Muted coherent material',tones:config.targetColors}}
 const swatches=await go('material_ramp.source_swatches',{assetId:ramp.assetId,layerId:ramp.layerId})
 assert.ok(config.sourceColors.every(c=>swatches.swatches.some(r=>r.color===c)))
 const v=await ver(),p=await go('material_ramp.preview',ramp);assert.equal(await ver(),v)
 assert.ok(p.metrics.changedPixels>0&&p.metrics.tones.every(t=>t.changed>0))
 await assert.rejects(go('material_ramp.preview',{...ramp,recipe:{...ramp.recipe,tones:['#010102','#435c58','#799185']}}),/locked/)
 assert.equal(await ver(),v)
 const applied=await run('material_ramp.apply',{...ramp,fingerprint:p.fingerprint,expectedVersion:v})
 assert.equal(applied.version,v+1)
 const variantId=applied.result.assetId;assert.notEqual(variantId,target.id)
 const variant=(await go('asset.inspect',{assetId:variantId})).asset
 assert.deepEqual(variant.modularComponent,a.modularComponent)
 assert.equal((await go('render.preview',{assetId:variantId})).data,p.after)
 assert.equal(p.before,pixels.get(target.id))
 const before=raster(p.before),after=raster(p.after)
 const changes=new Map(config.sourceColors.map((c,i)=>[c,config.targetColors[i]]))
 let changed=0
 for(let i=0;i<before.data.length;i+=4){
   assert.equal(before.data[i+3],after.data[i+3])
   const c='#'+before.data.subarray(i,i+3).toString('hex')
   if(!before.data.subarray(i,i+4).equals(after.data.subarray(i,i+4))){
      assert.equal(before.data[i+3],255)
      assert.equal('#'+after.data.subarray(i,i+3).toString('hex'),changes.get(c));changed++
   }
 }
 assert.equal(changed,p.metrics.changedPixels)
 const composedRecipe={...recipe,name:recipe.name+' · material variant',parts:recipe.parts.map(p=>p.sourceAssetId===target.id?{...p,sourceAssetId:variantId}:p)}
 const final=await go('modular_assembly.preview',{recipe:composedRecipe,expectedVersion:await ver()})
 const fa=raster(final.data),fb=raster(originalReview.data)
 let composedChanged=0
 for(let i=0;i<fa.data.length;i+=4){
   assert.equal(fa.data[i+3],fb.data[i+3])
   if(!fa.data.subarray(i,i+4).equals(fb.data.subarray(i,i+4))){
     assert.ok(!before.data.subarray(i,i+4).equals(after.data.subarray(i,i+4)),'Only changed native component pixels can change the assembled building')
     composedChanged++
   }
 }
 assert.ok(composedChanged>0)
 const committed=await run('modular_assembly.apply',{recipe:composedRecipe,expectedVersion:await ver(),fingerprint:final.fingerprint})
 assert.equal((await go('render.preview',{assetId:committed.result.assetId})).data,final.data)
 for(const [id,data]of pixels)assert.equal((await go('render.preview',{assetId:id})).data,data)
 const archive=await go('editable_asset.export',{assetId:variantId}),rest=await run('editable_asset.preview',{data:archive.data})
 const roundtrip=await go('editable_asset.restore',{data:archive.data,expectedVersion:rest.version,fingerprint:rest.result.fingerprint})
 assert.equal((await go('render.preview',{assetId:roundtrip.assetId})).data,p.after)
 assert.deepEqual((await go('asset.inspect',{assetId:roundtrip.assetId})).asset.modularComponent,variant.modularComponent)
 const file=await go('project.export_file'), imported=(await app.call('project.import_file',{data:file.data})).result.id
 const importedVersion=(await app.call('workspace.inspect',{projectId:imported})).version
 const replay=(await app.call('modular_assembly.preview',{projectId:imported,recipe:composedRecipe,expectedVersion:importedVersion})).result
 assert.equal(replay.data,final.data)
 await writeFile(join(out,'material-before.png'),Buffer.from(originalReview.data,'base64'))
 await writeFile(join(out,'material-after.png'),Buffer.from(final.data,'base64'))
 await writeFile(join(out,'material-variant.spriteforge'),Buffer.from(file.data,'base64'))
 const report={component:config.slug,base:sha(originalReview.data),variant:sha(final.data),changedComponentPixels:changed,
   changedAssemblyPixels:composedChanged,paletteLocked:true,alphaPreserved:true,sourceAndOtherModulePixelsPreserved:true,
   nativeArchiveAndTypedDescriptorPreserved:true,portableRecipeReplayPixelExact:true,materialApplyRevisionDelta:1}
 await writeFile(join(out,'material-proof.json'),JSON.stringify(report,null,2)+'\n');console.log(report)
} finally{app.close();await rm(tmp,{recursive:true,force:true})}
