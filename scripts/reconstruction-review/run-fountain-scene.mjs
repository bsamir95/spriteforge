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
const archivePath=join(root,'fountain-water-ink-highlight-final.sfasset.zip'),archive=readFileSync(archivePath)
const originalSource=join(root,'..','fountain.png'),source=readFileSync(originalSource)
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
 const pre=await run('editable_asset.preview',{data:archive.toString('base64')})
 const a=await go('editable_asset.restore',{data:archive.toString('base64'),expectedVersion:pre.version,fingerprint:pre.result.fingerprint})
 const f=decode(bytes(await go('render.preview',{assetId:a.assetId})))
 assert.deepEqual(f,decode(bytes(pre.result)))
 assert.deepEqual(f,decode(readFileSync(join(root,'fountain-water-ink-highlight-preview.png'))))
 assert.equal(f.w,32);assert.equal(f.h,32)
 const collision={x:4,y:22,width:24,height:8},anchor=[16,32]
 // Explicit manual bowl footprint, not automatic reconstruction of collision.
 await go('asset.update',{assetId:a.assetId,patch:{pivot:[.5,1],anchor:[.5,1],collision,pixelScale:1,tileSize:32,worldScale:32,perspective:'Three-quarter'}})
 const current=decode(bytes(await go('render.preview',{assetId:a.assetId})));assert.deepEqual(current,f)
 const props=[scene.props[4],...scene.props.filter((_,i)=>i!==4)] // prior tree route suitable for generic runtime proof
 const common={mapId:scene.mapId,spawn:scene.spawn,blocked:scene.blocked,props,player:{assetId:actor.assetId}}
 const before=decode(bytes(await go('scene.stage.preview',{scene:common})))
 const stage={...common,props:[...props,{assetId:a.assetId,x:240,y:219,anchor,collisionFootprints:[{dx:0,dy:-6,width:24,height:8}]}]}
 const after=(await go('scene.stage.preview',{scene:stage})).data
 const final=decode(Buffer.from(after,'base64')),saved=await go('scene.stage.save',{scene:stage,name:'Willow Market · reviewed fountain placement'})
 assert.equal((await go('scene.stage.preview',{assetId:saved.assetId})).data,after)
 write('scene-native.png',Buffer.from(after,'base64'));write('scene-before.png',png(before))
 const board=bitmap(before.w+8+final.w,final.h);blit(board,before,0,0);blit(board,final,before.w+8,0);write('scene-ab-native.png',png(board));write('scene-ab-2x.png',png(resize(board,board.w*2,board.h*2)))
 for(const target of ['godot','phaser'])write(target+'.zip',bytes(await go('scene.stage.export',{assetId:saved.assetId,target})))
 const g=unzipSync(readFileSync(join(out,'godot.zip'))),p=unzipSync(readFileSync(join(out,'phaser.zip'))),m=JSON.parse(Buffer.from(g['scene.json']))
 const fountain=m.props.at(-1);assert.deepEqual(fountain.anchor,anchor);assert.deepEqual(fountain.collisionFootprints,[{dx:0,dy:-6,width:24,height:8}])
 assert.deepEqual(decode(Buffer.from(g[fountain.image])),f)
 for(const key of ['scene.json','map.json','tileset.json','atlas.png',...m.props.map(p=>p.image)])assert.deepEqual(Buffer.from(g[key]),Buffer.from(p['assets/'+key]))
 const portable=await go('project.export_file');write('fountain-scene.spriteforge',bytes(portable))
 const reopened=(await app.call('project.import_file',{data:portable.data})).result.id
 assert.equal((await app.call('scene.stage.preview',{projectId:reopened,assetId:saved.assetId})).result.data,after)
 write('fountain.sfasset.zip',bytes(await go('editable_asset.export',{assetId:a.assetId})))
 write('fountain-reusable.zip',bytes(await go('export.reusable_asset',{assetId:a.assetId})))
 assert.equal((await go('render.preview',{assetId:scene.mapId})).data,beforeGround)
 assert.deepEqual((await go('style_profile.export')).profile,style)
 assert.deepEqual(readFileSync(baselinePath),base);assert.deepEqual(readFileSync(archivePath),archive);assert.deepEqual(readFileSync(originalSource),source)
 const used=new Set();for(let i=0;i<f.data.length;i+=4)if(f.data[i+3])used.add('#'+f.data.subarray(i,i+3).toString('hex'))
 assert.ok([...used].every(c=>style.style.palette.includes(c)))
 const proof={sourceUnmodified:true,sourceSha:digest(source),archiveSha:digest(archive),baselineSha:digest(base),styleAndTerrainUnchanged:true,fountainNative:[32,32],fountainRgbaSha:digest(f.data),paletteColors:used.size,visibleBounds:bounds(f),explicitFootprint:collision,anchor,propIndex:m.props.length-1,position:[240,219],sceneNative:[final.w,final.h],tileCount:JSON.parse(Buffer.from(g['map.json'])).cells.length,propCount:m.props.length,engineAssetsExact:true,portableReopen:true,manualMetadataNotInferred:true}
 write('proof.json',JSON.stringify(proof,null,2));console.log('PASS',proof)
}finally{app.close()}
