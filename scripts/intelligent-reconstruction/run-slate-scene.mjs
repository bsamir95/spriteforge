import assert from 'node:assert/strict'
import { readFileSync,writeFileSync,mkdirSync } from 'node:fs'
import { resolve,join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createRequire } from 'node:module'
const [repo,root,out]=process.argv.slice(2).map(v=>resolve(v));mkdirSync(out,{recursive:true})
const {studio}=await import(pathToFileURL(join(repo,'sdk.js')))
const {decode,bitmap,blit,png,resize,bounds}=await import(pathToFileURL(join(repo,'core/raster.js')))
const {digest}=await import(pathToFileURL(join(repo,'core/store.js')))
const {unzipSync}=createRequire(join(repo,'package.json'))('fflate')
const app=studio({database:':memory:'}),bytes=r=>Buffer.from(r.data,'base64')
const baselinePath=join(repo,'sample/asset-production-pro/pilot2/willow-market.spriteforge'),base=readFileSync(baselinePath)
const archivePath=join(repo,'sample/asset-production-pro/pilot3/slate.sfasset.zip'),archive=readFileSync(archivePath)
const originalSource=join(repo,'sample/asset-production-pro/pilot3/slate.png'),source=readFileSync(originalSource)
const controlledPath=join(repo,'sample/intelligent-reconstruction/independent/slate-compressed.png'),controlled=readFileSync(controlledPath)
const maskPath=join(repo,'sample/intelligent-reconstruction/independent/slate-stone-role-mask.png'),maskBytes=readFileSync(maskPath)
const write=(n,b)=>writeFileSync(join(out,n),b)
try{
 const projectId=(await app.call('project.import_file',{data:base.toString('base64')})).result.id
 const run=(t,o={})=>app.call(t,{...o,projectId}),go=async(t,o={})=>(await run(t,o)).result
 const old=(await go('workspace.inspect')).assets.find(a=>a.name==='Willow Market · scale-check scene')
 const scene=(await go('asset.inspect',{assetId:old.id})).asset.sceneStage
 const beforeGround=(await go('render.preview',{assetId:scene.mapId})).data
 const style=(await go('style_profile.export')).profile
 assert.equal(style.style.name,'Willow Market study')
 const actor=await go('generator.create_character',{name:'Native scene scale actor',archetype:'farmer',motion:'modular-study',facing:'down',actionPack:'standard',backpack:false,showScarf:false,feather:false,hood:'#526743',outfit:'#6c6755',skin:'#ceaa7f',hair:'#75533e'})
 const targets=['#51505b','#6b6870','#8a8580','#ada49a','#d1c5b0'],baseRamp=[targets[0],targets[1],targets[2],targets[4]]
 await go('style.update',{patch:{materials:{...style.style.materials,stone:baseRamp}}})
 const imported=await go('image.import',{name:'Controlled compressed native slate',png:controlled.toString('base64')})
 const sourceId=imported.assetId,layerId=imported.asset.layers[0].id
 const sourceBefore=(await go('render.preview',{assetId:sourceId})).data
 const maskImage=decode(maskBytes),src=decode(controlled),original=decode(source),mask=new Uint8Array(src.w*src.h)
 for(let i=0;i<mask.length;i++)mask[i]=maskImage.data[i*4+3]===255?1:0
 assert.equal(mask.reduce((a,b)=>a+b,0),1113)
 let first=true
 for(let y=0;y<src.h;y++)for(let x=0;x<src.w;){
  if(!mask[y*src.w+x]){x++;continue}
  const start=x;while(x<src.w&&mask[y*src.w+x])x++
  await go('selection.create_mask',{assetId:sourceId,mode:'rectangle',combine:first?'replace':'add',x:start,y,width:x-start,height:1});first=false
 }
 const v=(await run('workspace.inspect')).version
 const req={assetId:sourceId,layerId,name:'Reviewed stone role',expectedVersion:v}
 const preview=await go('reference_component.preview',req)
 const split=await go('reference_component.apply',{...req,fingerprint:preview.fingerprint})
 const version=(await run('workspace.inspect')).version
 const adapt={assetId:split.assetId,parts:[{layerId:split.layerId,projectMaterial:'stone',mode:'restore-ordered-contrast',contrastPalette:targets}],expectedVersion:version}
 const review=await go('reference_style.adapt_preview',adapt)
 assert.equal(review.changedPixels,1113)
 const a=await go('reference_style.adapt_apply',{...adapt,fingerprint:review.fingerprint,approved:true})
 const f=decode(bytes(await go('render.preview',{assetId:a.assetId})))
 assert.deepEqual(f,decode(Buffer.from(review.after,'base64')))
 assert.deepEqual(f,original,'Controlled recovery differs from native ground truth')
 assert.equal(f.w,56);assert.equal(f.h,52)
 assert.equal((await go('render.preview',{assetId:sourceId})).data,sourceBefore)
 // Clear the temporary role-ramp setup; actual final scene uses original style.
 const prof=await run('style_profile.preview',{profile:style})
 await go('style_profile.apply',{profile:prof.result.profile,fingerprint:prof.result.fingerprint,expectedVersion:prof.version})
 const authored=JSON.parse(Buffer.from(unzipSync(archive)['asset.json']))
 const anchor=authored.pivot.map((n,i)=>Math.round(n*[f.w,f.h][i]))
 const collision=authored.collision
 assert.deepEqual(anchor,[28,44]);assert.deepEqual(collision,{x:9,y:35,width:39,height:10})
 // Asset metadata exact. Scene contract rejects half-pixel center on
 // ordinary props, so choose contained integer subset x10..48 (38px).
 await go('asset.update',{assetId:a.assetId,patch:{pivot:authored.pivot,anchor:authored.anchor,collision,pixelScale:1,tileSize:32,worldScale:32,perspective:'Three-quarter'}})
 const current=decode(bytes(await go('render.preview',{assetId:a.assetId})));assert.deepEqual(current,f)
 const props=[scene.props[4],...scene.props.filter((_,i)=>i!==4)] // prior tree route suitable for generic runtime proof
 const common={mapId:scene.mapId,spawn:scene.spawn,blocked:scene.blocked,props,player:{assetId:actor.assetId}}
 const before=decode(bytes(await go('scene.stage.preview',{scene:common})))
 const stage={...common,props:[...props,{assetId:a.assetId,x:240,y:219,anchor,collisionFootprints:[{dx:1,dy:-4,width:38,height:10}]}]}
 const compressedStage={...common,props:[...stage.props.slice(0,-1),{...stage.props.at(-1),assetId:sourceId}]}
 const compressedPreview=decode(bytes(await go('scene.stage.preview',{scene:compressedStage})))
 write('controlled-before-native.png',png(compressedPreview))
 const after=(await go('scene.stage.preview',{scene:stage})).data
 const final=decode(Buffer.from(after,'base64')),saved=await go('scene.stage.save',{scene:stage,name:'Willow Market · recovered slate placement'})
 assert.equal((await go('scene.stage.preview',{assetId:saved.assetId})).data,after)
 write('scene-native.png',Buffer.from(after,'base64'));write('scene-before.png',png(before))
 const contrastBoard=bitmap(compressedPreview.w+8+final.w,final.h);blit(contrastBoard,compressedPreview,0,0);blit(contrastBoard,final,compressedPreview.w+8,0);write('contrast-scene-ab-native.png',png(contrastBoard));write('contrast-scene-ab-2x.png',png(resize(contrastBoard,contrastBoard.w*2,contrastBoard.h*2)))
 const board=bitmap(before.w+8+final.w,final.h);blit(board,before,0,0);blit(board,final,before.w+8,0);write('scene-ab-native.png',png(board));write('scene-ab-2x.png',png(resize(board,board.w*2,board.h*2)))
 for(const target of ['godot','phaser'])write(target+'.zip',bytes(await go('scene.stage.export',{assetId:saved.assetId,target})))
 const g=unzipSync(readFileSync(join(out,'godot.zip'))),p=unzipSync(readFileSync(join(out,'phaser.zip'))),m=JSON.parse(Buffer.from(g['scene.json']))
 const slate=m.props.at(-1);assert.deepEqual(slate.anchor,anchor);assert.deepEqual(slate.collisionFootprints,[{dx:1,dy:-4,width:38,height:10}])
 assert.deepEqual(decode(Buffer.from(g[slate.image])),f)
 for(const key of ['scene.json','map.json','tileset.json','atlas.png',...m.props.map(p=>p.image)])assert.deepEqual(Buffer.from(g[key]),Buffer.from(p['assets/'+key]))
 const portable=await go('project.export_file');write('slate-scene.spriteforge',bytes(portable))
 const reopened=(await app.call('project.import_file',{data:portable.data})).result.id
 assert.equal((await app.call('scene.stage.preview',{projectId:reopened,assetId:saved.assetId})).result.data,after)
 write('slate.sfasset.zip',bytes(await go('editable_asset.export',{assetId:a.assetId})))
 write('slate-reusable.zip',bytes(await go('export.reusable_asset',{assetId:a.assetId})))
 assert.equal((await go('render.preview',{assetId:scene.mapId})).data,beforeGround)
 assert.deepEqual((await go('style_profile.export')).profile,style)
 assert.deepEqual(readFileSync(baselinePath),base);assert.deepEqual(readFileSync(archivePath),archive);assert.deepEqual(readFileSync(originalSource),source);assert.deepEqual(readFileSync(controlledPath),controlled);assert.deepEqual(readFileSync(maskPath),maskBytes)
 const used=new Set();for(let i=0;i<f.data.length;i+=4)if(f.data[i+3])used.add('#'+f.data.subarray(i,i+3).toString('hex'))
 assert.ok([...used].every(c=>style.style.palette.includes(c)))
 const proof={sourceUnmodified:true,sourceSha:digest(source),archiveSha:digest(archive),baselineSha:digest(base),styleAndTerrainUnchanged:true,slateNative:[56,52],slateRgbaSha:digest(f.data),paletteColors:used.size,visibleBounds:bounds(f),explicitFootprint:collision,sceneContainedFootprint:{x:10,y:35,width:38,height:10},controlledSourceSha:digest(controlled),frozenMaskSha:digest(maskBytes),restorationChangedPixels:review.changedPixels,restorationMatchesNative:true,anchor,propIndex:m.props.length-1,position:[240,219],sceneNative:[final.w,final.h],tileCount:JSON.parse(Buffer.from(g['map.json'])).cells.length,propCount:m.props.length,engineAssetsExact:true,portableReopen:true,manualMetadataNotInferred:true}
 write('proof.json',JSON.stringify(proof,null,2));console.log('PASS',proof)
}finally{app.close()}
