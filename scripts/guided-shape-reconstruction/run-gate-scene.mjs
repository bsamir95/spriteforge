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
const baselinePath=join(repo,'sample/asset-production-pro/pilot13-village-fence/modular-fences.spriteforge'),base=readFileSync(baselinePath)
const benchDir=join(repo,'sample/guided-shape-reconstruction/holdouts')
const bench=JSON.parse(readFileSync(join(benchDir,'homologous-benchmark.json')))['paired-gate-posts']
const archivePath=join(repo,bench.sourcePath.replace('.png','.sfasset.zip')),archive=readFileSync(archivePath)
const originalSource=join(repo,bench.sourcePath),source=readFileSync(originalSource)
const controlledPath=join(benchDir,'paired-gate-posts-missing.png'),controlled=readFileSync(controlledPath)
const maskPath=join(benchDir,'paired-gate-posts-target-mask.png'),maskBytes=readFileSync(maskPath)
const write=(n,b)=>writeFileSync(join(out,n),b)
try{
 const projectId=(await app.call('project.import_file',{data:base.toString('base64')})).result.id
 const run=(t,o={})=>app.call(t,{...o,projectId}),go=async(t,o={})=>(await run(t,o)).result
 const old=(await go('workspace.inspect')).assets.find(a=>a.name==='Village fence native kit')
 const scene=(await go('asset.inspect',{assetId:old.id})).asset.sceneStage
 const beforeGround=(await go('render.preview',{assetId:scene.mapId})).data
 const style=(await go('style_profile.export')).profile
 assert.equal(style.style.name,'Quiet village timber')
 const actor=await go('generator.create_character',{name:'Native scene scale actor',archetype:'farmer',motion:'modular-study',facing:'down',actionPack:'standard',backpack:false,showScarf:false,feather:false,hood:'#526743',outfit:'#6c6755',skin:'#ceaa7f',hair:'#75533e'})
 assert.equal(digest(source),bench.sourceSha256)
 const imported=await go('image.import',{name:'Controlled damaged native gate',png:controlled.toString('base64')})
 const sourceId=imported.assetId,layerId=imported.asset.layers[0].id
 const sourceBefore=(await go('render.preview',{assetId:sourceId})).data
 const maskImage=decode(maskBytes),src=decode(controlled),original=decode(source)
 assert.equal(maskImage.data.filter((v,i)=>i%4===3&&v).length,45)
 const [x,y,width,height]=bench.holeRect
 await go('selection.create_mask',{assetId:sourceId,mode:'rectangle',x,y,width,height})
 const [dx,dy,dw,dh]=bench.donorRect,[tx,ty]=bench.targetRect
 const req={assetId:sourceId,layerId,donorAssetId:sourceId,donorLayerId:layerId,sourceRect:{x:dx,y:dy,width:dw,height:dh},destination:{x:tx,y:ty},expectedVersion:(await run('workspace.inspect')).version}
 const review=await go('reference_repair.preview',req)
 assert.equal(review.status,'ready');assert.equal(review.counts.addedPixels,45);assert.equal(review.counts.contextMismatches,0)
 const a=await go('reference_repair.apply',{...req,fingerprint:review.fingerprint,approved:true})
 const f=decode(bytes(await go('render.preview',{assetId:a.assetId})))
 assert.deepEqual(f,decode(Buffer.from(review.data,'base64')))
 assert.deepEqual(f,original,'Controlled donor repair differs from native ground truth')
 assert.equal(f.w,116);assert.equal(f.h,42);assert.equal(digest(f.data),bench.sourceRGBA)
 assert.equal((await go('render.preview',{assetId:sourceId})).data,sourceBefore)
 const authored=JSON.parse(Buffer.from(unzipSync(archive)['asset.json']))
 const anchor=authored.pivot.map((n,i)=>Math.round(n*[f.w,f.h][i]))
 const collision=authored.collision
 assert.deepEqual(anchor,[58,35]);assert.deepEqual(collision,{x:10,y:33,width:96,height:4})
 await go('asset.update',{assetId:a.assetId,patch:{pivot:authored.pivot,anchor:authored.anchor,collision,pixelScale:1,tileSize:32,worldScale:style.style.worldScale,perspective:style.style.perspective}})
 const current=decode(bytes(await go('render.preview',{assetId:a.assetId})));assert.deepEqual(current,f)
 const replaced=[5,6,7,17,19,21,23],props=scene.props.filter((_,i)=>!replaced.includes(i))
 const common={mapId:scene.mapId,spawn:scene.spawn,blocked:scene.blocked,props,player:{assetId:actor.assetId}}
 const before=decode(bytes(await go('scene.stage.preview',{scene:{...common,props:scene.props}})))
 const stage={...common,props:[...props,{assetId:a.assetId,x:176,y:160,anchor,collisionFootprints:[{dx:-24,dy:0,width:48,height:4},{dx:24,dy:0,width:48,height:4}]}]}
 const compressedStage={...common,props:[...stage.props.slice(0,-1),{...stage.props.at(-1),assetId:sourceId}]}
 const compressedPreview=decode(bytes(await go('scene.stage.preview',{scene:compressedStage})))
 write('damaged-before-native.png',png(compressedPreview))
 const after=(await go('scene.stage.preview',{scene:stage})).data
 const final=decode(Buffer.from(after,'base64')),saved=await go('scene.stage.save',{scene:stage,name:'Village fence · reviewed donor repair'})
 assert.equal((await go('scene.stage.preview',{assetId:saved.assetId})).data,after)
 write('scene-native.png',Buffer.from(after,'base64'));write('scene-before.png',png(before))
 const contrastBoard=bitmap(compressedPreview.w+8+final.w,final.h);blit(contrastBoard,compressedPreview,0,0);blit(contrastBoard,final,compressedPreview.w+8,0);write('repair-scene-ab-native.png',png(contrastBoard));write('repair-scene-ab-2x.png',png(resize(contrastBoard,contrastBoard.w*2,contrastBoard.h*2)))
 const board=bitmap(before.w+8+final.w,final.h);blit(board,before,0,0);blit(board,final,before.w+8,0);write('scene-ab-native.png',png(board));write('scene-ab-2x.png',png(resize(board,board.w*2,board.h*2)))
 for(const target of ['godot','phaser'])write(target+'.zip',bytes(await go('scene.stage.export',{assetId:saved.assetId,target})))
 const g=unzipSync(readFileSync(join(out,'godot.zip'))),p=unzipSync(readFileSync(join(out,'phaser.zip'))),m=JSON.parse(Buffer.from(g['scene.json']))
 const gate=m.props.at(-1);assert.deepEqual(gate.anchor,anchor);assert.deepEqual(gate.collisionFootprints,[{dx:-24,dy:0,width:48,height:4},{dx:24,dy:0,width:48,height:4}])
 assert.deepEqual(decode(Buffer.from(g[gate.image])),f)
 for(const key of ['scene.json','map.json','tileset.json','atlas.png',...m.props.map(p=>p.image)])assert.deepEqual(Buffer.from(g[key]),Buffer.from(p['assets/'+key]))
 const portable=await go('project.export_file');write('gate-scene.spriteforge',bytes(portable))
 const reopened=(await app.call('project.import_file',{data:portable.data})).result.id
 assert.equal((await app.call('scene.stage.preview',{projectId:reopened,assetId:saved.assetId})).result.data,after)
 write('gate.sfasset.zip',bytes(await go('editable_asset.export',{assetId:a.assetId})))
 write('gate-reusable.zip',bytes(await go('export.reusable_asset',{assetId:a.assetId})))
 assert.equal((await go('render.preview',{assetId:scene.mapId})).data,beforeGround)
 assert.deepEqual((await go('style_profile.export')).profile,style)
 assert.deepEqual(readFileSync(baselinePath),base);assert.deepEqual(readFileSync(archivePath),archive);assert.deepEqual(readFileSync(originalSource),source);assert.deepEqual(readFileSync(controlledPath),controlled);assert.deepEqual(readFileSync(maskPath),maskBytes)
 const used=new Set();for(let i=0;i<f.data.length;i+=4)if(f.data[i+3])used.add('#'+f.data.subarray(i,i+3).toString('hex'))
 assert.ok([...used].every(c=>style.style.palette.includes(c)))
 const proof={sourceUnmodified:true,sourceSha:digest(source),archiveSha:digest(archive),baselineSha:digest(base),styleAndTerrainUnchanged:true,gateNative:[116,42],gateRgbaSha:digest(f.data),paletteColors:used.size,visibleBounds:bounds(f),explicitFootprint:collision,sceneCollisionExactSplit:true,replacedPropIndices:replaced,controlledSourceSha:digest(controlled),frozenMaskSha:digest(maskBytes),restorationChangedPixels:review.counts.addedPixels,restorationMatchesNative:true,anchor,propIndex:m.props.length-1,position:[176,160],sceneNative:[final.w,final.h],tileCount:JSON.parse(Buffer.from(g['map.json'])).cells.length,propCount:m.props.length,engineAssetsExact:true,portableReopen:true,manualMetadataNotInferred:true}
 write('proof.json',JSON.stringify(proof,null,2));console.log('PASS',proof)
}finally{app.close()}
