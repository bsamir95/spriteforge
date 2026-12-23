// Native scene integration; import the exact archived Pilot15 village without
// regenerating its terrain, actor, buildings, or source project.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {studio} from '../../../sdk.js'
import {decode,png,bitmap,blit,bounds} from '../../../core/raster.js'
const source=resolve(process.argv[2]??'../Pilot15-Redakte-Edilen-Kend.spriteforge'),propsDir=resolve(process.argv[3]??'/tmp/pilot19-world-props-refined'),out=resolve(process.argv[4]??'output/pilot19-gameplay-scale'),lanternDir=resolve(process.argv[5]??'/tmp/pilot19-wall-lantern')
const app=studio({database:':memory:'}),bytes=s=>Buffer.from(s,'base64'),sha=b=>createHash('sha256').update(b).digest('hex')
const proof15=JSON.parse(await readFile('sample/asset-production-pro/pilot15-constructor/proof.json','utf8'))
const oldChecks=JSON.parse(await readFile('sample/asset-production-pro/pilot15-constructor/runtime-checks.json','utf8'))
const sourceFile=await readFile(source),sourceHash=sha(sourceFile)
await mkdir(out,{recursive:true})
try{
 const projectId=(await app.call('project.import_file',{data:sourceFile.toString('base64')})).result.id
 const run=(tool,args={})=>app.call(tool,{projectId,...args}),go=async(tool,args={})=>(await run(tool,args)).result
 const assets=(await go('workspace.inspect')).assets,old=assets.find(a=>a.name==='Pilot15 native constructor village')
 assert.ok(old)
 const s=(await go('asset.inspect',{assetId:old.id})).asset.sceneStage,original=await go('scene.stage.preview',{assetId:old.id})
 assert.equal(sha(bytes(original.data)),proof15.nativeSha256,'Recovered original map differs')
 const originalZip=unzipSync(bytes((await go('scene.stage.export',{assetId:old.id,target:'godot'})).data))
 const ground=decode(Buffer.from(originalZip['terrain.png'])),path=decode(Buffer.from(originalZip['path-overlay.png']))
 const originalRaster=decode(bytes(original.data))
 const actor=decode(Buffer.from(originalZip['player-0.png']))
 const artColors=im=>new Set(Array.from({length:im.w*im.h},(_,i)=>i*4).filter(i=>im.data[i+3]).map(i=>im.data.readUIntBE(i,3)))
 const sceneColors=artColors(originalRaster)
 const style=(await go('workspace.inspect')).style
 assert.equal(style.locked,false,'Do not silently change the source palette lock')
 assert.deepEqual([style.pixelScale,style.worldScale,style.tileSize,style.perspective,style.lighting],[1,32,32,'Three-quarter','Upper left'])
 const imported={}
 async function restore(role,file,expectedPng){
   const data=(await readFile(file)).toString('base64'),p=await run('editable_asset.preview',{data}),r=await go('editable_asset.restore',{data,expectedVersion:p.version,fingerprint:p.result.fingerprint})
   const id=r.assetId,before=(await go('render.preview',{assetId:id})).data
   assert.equal(before,p.result.data)
   if(expectedPng)assert.deepEqual(decode(bytes(before)).data,decode(await readFile(expectedPng)).data)
   await go('asset.update',{assetId:id,patch:{pixelScale:1,worldScale:32,tileSize:32,perspective:'Three-quarter'}})
   assert.equal((await go('render.preview',{assetId:id})).data,before)
   const a=(await go('asset.inspect',{assetId:id})).asset
   const im=decode(bytes(before)),colors=artColors(im)
   imported[role]={asset:a,pixels:before,opaqueBounds:bounds(im),colorCount:colors.size,exactSceneColorMatches:[...colors].filter(c=>sceneColors.has(c)).length}
   return a
 }
 const cart=await restore('cart','sample/asset-production-pro/pilot18-cart/cart.preferred.sfasset.zip','sample/asset-production-pro/pilot18-cart/cart-final.png')
 const lantern=await restore('lantern',join(lanternDir,'wall-lantern.sfasset.zip'),join(lanternDir,'wall-lantern.png'))
 const crates=await restore('crates',join(propsDir,'produce-crates.sfasset.zip'),join(propsDir,'produce-crates.png'))
 assert.deepEqual([cart.width,cart.height,crates.width,crates.height],[76,60,36,32]);assert.deepEqual([lantern.width,lantern.height],[16,22])
 const contourLayer=cart.layers.find(l=>l.name==='Editable canvas roof silhouette');assert.ok(contourLayer);assert.equal((await go('native_contour.inspect',{assetId:cart.id,layerId:contourLayer.id})).editable,true)
 const nativeAnchor=a=>a.anchor.map((v,i)=>Math.round(v*[a.width,a.height][i]))
 assert.deepEqual(nativeAnchor(cart),[36,50]);assert.deepEqual(nativeAnchor(lantern),[13,4]);assert.deepEqual(nativeAnchor(crates),[18,27])
 // Existing native modular compositor creates transparent padding only:
 // wall mount position [300,165], visual source begins y161; its render depth
 // stays at the actual farmhouse foot y204 rather than being hidden behind it.
 const lampMount=nativeAnchor(lantern),mountWorld=[300,165],mountDepth=204,mountAnchor=[lampMount[0],mountDepth-mountWorld[1]+lampMount[1]],mountCanvas=[lantern.width,Math.max(lantern.height,mountAnchor[1]+2)]
 const mountRecipe={name:'Farmhouse lantern mount (native padded)',width:mountCanvas[0],height:mountCanvas[1],pivot:mountAnchor,category:'Scene mounted accessories',parts:[{sourceAssetId:lantern.id,layerIds:lantern.layers.map(l=>l.id),x:0,y:0}]}
 const mp=await run('modular_assembly.preview',{recipe:mountRecipe,expectedVersion:(await run('workspace.inspect')).version})
 const mount=await go('modular_assembly.apply',{recipe:mountRecipe,expectedVersion:mp.version,fingerprint:mp.result.fingerprint})
 const m=decode(bytes((await go('render.preview',{assetId:mount.assetId})).data)),lamp=decode(bytes(imported.lantern.pixels))
 const expected=bitmap(...mountCanvas);blit(expected,lamp,0,0);assert.deepEqual(m.data,expected.data,'No source lantern resizing or art alteration')
 const cartBox=cart.collision;assert.deepEqual(cartBox,{x:9,y:33,width:56,height:14})
 const crateBox=crates.collision;assert.deepEqual(crateBox,{x:5,y:19,width:27,height:10})
 const add=[
   {assetId:cart.id,x:310,y:338,anchor:[36,50],collisionFootprints:[{dx:1,dy:-10,width:56,height:14}]},
   {assetId:crates.id,x:265,y:353,anchor:[18,27],collisionFootprints:[{dx:0,dy:-3,width:26,height:10}]},
   {assetId:mount.assetId,x:mountWorld[0],y:mountDepth,anchor:mountAnchor},
 ]
 // Only minor non-solid demonstrations are removed; old asset IDs remain
 // present in the independent imported project and source file stays untouched.
 const remove=new Set([27,28,29])
 const removed=s.props.map((p,i)=>({p,i})).filter(({i})=>remove.has(i));assert.ok(removed.every(({p})=>!p.collision&&!p.collisionFootprints))
 const newProps=[...s.props.filter((_,i)=>!remove.has(i)),...add]
 const rects=p=>(p.collisionFootprints??(p.collision?[{dx:0,dy:0,...p.collision}]:[])).map(f=>({x:p.x+f.dx-f.width/2,y:p.y+f.dy-f.height/2,w:f.width,h:f.height}))
 const occupied=rects=>{let set=new Set();for(const r of rects)for(let y=Math.floor(r.y);y<Math.ceil(r.y+r.h);y++)for(let x=Math.floor(r.x);x<Math.ceil(r.x+r.w);x++)set.add(y*ground.w+x);return set}
 const occupiedOld=occupied(s.props.flatMap(rects)),occupiedNew=occupied(add.flatMap(rects));for(const i of occupiedNew){assert.ok(!occupiedOld.has(i),'New solid overlaps existing collision');assert.equal(path.data[i*4+3],0,'New solid blocks original authored path')}
 assert.equal(newProps.length,32)
 const scene={...s,props:newProps}
 assert.deepEqual(scene.mapId,s.mapId);assert.deepEqual(scene.pathOverlay,s.pathOverlay);assert.deepEqual(scene.spawn,s.spawn);assert.deepEqual(scene.player,s.player)
 const preview=await go('scene.stage.preview',{scene}),final=decode(bytes(preview.data))
 const saved=await go('scene.stage.save',{scene,name:'Pilot19 gameplay-scale market stop'})
 assert.equal((await go('scene.stage.preview',{assetId:saved.assetId})).data,preview.data)
 assert.equal((await go('scene.stage.preview',{assetId:old.id})).data,original.data)
 for(const [role,r]of Object.entries(imported))assert.equal((await go('render.preview',{assetId:r.asset.id})).data,r.pixels,role+' source changed')
 await writeFile(join(out,'scene-native.png'),bytes(preview.data));await writeFile(join(out,'scene-before.png'),bytes(original.data))
 const board=bitmap(final.w*2+8,final.h);blit(board,originalRaster,0,0);blit(board,final,final.w+8,0);await writeFile(join(out,'scene-ab-native.png'),png(board))
 // Export only final scene snapshot in copied project; external source is retained.
 await go('asset.delete',{assetId:old.id})
 const portable=await go('project.export_file');await writeFile(join(out,'gameplay-scale-village.spriteforge'),bytes(portable.data))
 const reopened=(await app.call('project.import_file',{data:portable.data})).result.id
 assert.equal((await app.call('scene.stage.preview',{projectId:reopened,assetId:saved.assetId})).result.data,preview.data)
 for(const mode of ['godot','phaser'])await writeFile(join(out,mode+'.zip'),bytes((await go('scene.stage.export',{assetId:saved.assetId,target:mode})).data))
 const newZip=unzipSync(await readFile(join(out,'godot.zip')))
 const unchangedFiles=Object.keys(originalZip).filter(k=>k==='terrain.png'||k==='map.json'||k==='tileset.json'||k==='atlas.png'||k==='path-overlay.png'||k.startsWith('player-'))
 for(const k of unchangedFiles)assert.deepEqual(Buffer.from(newZip[k]),Buffer.from(originalZip[k]),k+' changed')
 const runtime={...oldChecks,sceneImage:'scene-native.png',objectStops:[{label:'Canopied handcart',propIndex:newProps.length-3,colliderIndex:0,approach:[310,356],stop:[310,340]}]}
 await writeFile(join(out,'runtime-checks.json'),JSON.stringify(runtime,null,2))
 const report={nativeSceneSha256:sha(bytes(preview.data)),recoveredSceneSha256:sha(bytes(original.data)),sourceFileUnchanged:sha(await readFile(source))===sourceHash,originalSavedSceneUnchanged:true,unchangedTerrainActorFiles:unchangedFiles,portableExact:true,
  sceneSize:[final.w,final.h],tileSize:32,actorVisibleSize:[bounds(actor).w,bounds(actor).h],props:newProps.length,physicalFootprints:newProps.reduce((n,p)=>n+(p.collisionFootprints?.length??(p.collision?1:0)),0),
  removedNonSolidDecor:removed.map(({p,i})=>({index:i,name:assets.find(a=>a.id===p.assetId)?.name,x:p.x,y:p.y})),newProps:add.map((p,i)=>({...p,role:['cart','crates','mounted lantern'][i]})),nativeMountCanvas:mountCanvas,mountWorld,lanternSourceUnscaled:true,
  colorCompatibility:'Unlocked project; matching visual family, not identical palette. No automatic remapping was applied.',imported:Object.fromEntries(Object.entries(imported).map(([role,{asset,opaqueBounds,colorCount,exactSceneColorMatches}])=>[role,{native:[asset.width,asset.height],layers:asset.layers.length,opaqueBounds,colorCount,exactSceneColorMatches}])),crateCollisionNote:'Contained 26/27px width; ordinary props require integer centers, no silent claim of exact original odd rect.',noOriginalPathCollisionOverlap:true}
 assert.ok(report.sourceFileUnchanged)
 await writeFile(join(out,'proof.json'),JSON.stringify(report,null,2)+'\n');console.log(report)
}finally{app.close()}
