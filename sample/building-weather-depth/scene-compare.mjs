// Actual existing Scene Editor native preview: same map, props and coordinates,
// only weather state changes. A static native compact idle is a scale marker,
// not a request to bind gameplay or modify its animation master.
import assert from 'node:assert/strict'
import {unzipSync} from 'fflate'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {studio} from '../../sdk.js'
import {bitmap,blit,png,decode,resize} from '../../core/raster.js'
const out=resolve(process.argv[2]??'sample/building-weather-depth/proof')
const sourcePath=new URL('../asset-production-pro/pilot2/willow-market.spriteforge',import.meta.url),source=readFileSync(sourcePath)
const actorFile=new URL('../human-native-visual-master/proof/compact-down.png',import.meta.url),actor=readFileSync(actorFile)
const weatherFile=join(out,'hearthstone-weather.spriteforge'),weather=readFileSync(weatherFile),proof=JSON.parse(readFileSync(join(out,'proof.json')))
const sha=b=>createHash('sha256').update(b).digest('hex'),bytes=r=>Buffer.from(r.data,'base64'),put=(n,b)=>writeFileSync(join(out,n),b)
const app=studio({database:':memory:'})
try {
 const srcId=(await app.call('project.import_file',{data:source.toString('base64')})).result.id
 const weatherId=(await app.call('project.import_file',{data:weather.toString('base64')})).result.id
 const go=(name,args={})=>app.call(name,{projectId:srcId,...args}).then(r=>r.result)
 const fromWeather=(name,args={})=>app.call(name,{projectId:weatherId,...args}).then(r=>r.result)
 const original=await go('workspace.inspect')
 const oldScene=original.assets.find(a=>a.name==='Willow Market · scale-check scene')
 const beforeAsset=(await go('asset.inspect',{assetId:oldScene.id})).asset
 const originalScene=structuredClone(beforeAsset.sceneStage)
 const originalMap=bytes(await go('render.preview',{assetId:originalScene.mapId}))
 const originalProps=[]
 for(const p of originalScene.props)originalProps.push({id:p.assetId,hash:sha(bytes(await go('render.preview',{assetId:p.assetId})))})
 const archive=await fromWeather('editable_asset.export',{assetId:proof.snowId})
 const review=await go('editable_asset.preview',{data:archive.data})
 const version=(await app.call('workspace.inspect',{projectId:srcId})).version
 const {result:restored}=await app.call('editable_asset.restore',{projectId:srcId,data:archive.data,fingerprint:review.fingerprint,expectedVersion:version})
 const snowId=restored.assetId
 assert.equal(sha(bytes(await go('render.preview',{assetId:snowId}))),proof.snowHash)
 const dryId=proof.sourceId,oldHouse=originalScene.props.find(p=>p.assetId===dryId)
 assert.ok(oldHouse)
 const snowHouse=(await go('asset.inspect',{assetId:snowId})).asset
 const dryHouse=(await go('asset.inspect',{assetId:dryId})).asset
 for(const key of ['width','height','anchor','pivot','pixelScale','worldScale','collision','tileSize'])assert.deepEqual(snowHouse[key],dryHouse[key])
 const actorId=(await go('image.import',{name:'Compact gardener · native scale marker',category:'Characters',png:actor.toString('base64'),provenance:'Original SpriteForge native compact neutral approved as pilot; flattened static preview copy only',license:'Original project artwork'})).assetId
 await go('asset.update',{assetId:actorId,patch:{anchor:[.5,29/32],pivot:[.5,.5],pixelScale:1,worldScale:1,tileSize:16,perspective:'top-down 3/4'}})
 const actorActual=bytes(await go('render.preview',{assetId:actorId}))
 assert.deepEqual(decode(actorActual),decode(actor))
 const marker={assetId:actorId,x:108,y:134,anchor:[16,29]}
 const dryScene={...originalScene,props:[...originalScene.props,marker]}
 const wetScene={...dryScene,props:dryScene.props.map(p=>p.assetId===dryId?{...p,assetId:snowId}:p)}
 const drySaved=await go('scene.stage.save',{scene:dryScene,name:'Willow Market · native dry house scale'})
 const snowSaved=await go('scene.stage.save',{scene:wetScene,name:'Willow Market · native snow house scale'})
 const dry=bytes(await go('scene.stage.preview',{assetId:drySaved.assetId})),snow=bytes(await go('scene.stage.preview',{assetId:snowSaved.assetId}))
 const a=decode(dry),b=decode(snow),box={x:oldHouse.x-oldHouse.anchor[0],y:oldHouse.y-oldHouse.anchor[1],w:dryHouse.width,h:dryHouse.height}
 assert.equal(a.w,b.w);assert.equal(a.h,b.h)
 let changed=0
 for(let y=0;y<a.h;y++)for(let x=0;x<a.w;x++){const k=(y*a.w+x)*4;if(!a.data.subarray(k,k+4).equals(b.data.subarray(k,k+4))){changed++;assert.ok(x>=box.x&&x<box.x+box.w&&y>=box.y&&y<box.y+box.h,'scene changed outside house placement')}}
 assert.ok(changed>0)
 const dryActual=(await go('asset.inspect',{assetId:drySaved.assetId})).asset.sceneStage
 const snowActual=(await go('asset.inspect',{assetId:snowSaved.assetId})).asset.sceneStage
 assert.deepEqual(dryActual.props.map(p=>p.assetId===dryId?{...p,assetId:snowId}:p),snowActual.props)
 assert.deepEqual((await go('asset.inspect',{assetId:oldScene.id})).asset,beforeAsset)
 assert.deepEqual(bytes(await go('render.preview',{assetId:originalScene.mapId})),originalMap)
 for(const p of originalProps)assert.equal(sha(bytes(await go('render.preview',{assetId:p.id}))),p.hash)
 assert.deepEqual(readFileSync(sourcePath),source);assert.deepEqual(readFileSync(actorFile),actor);assert.deepEqual(readFileSync(weatherFile),weather)
 put('scene-dry-1x.png',dry);put('scene-snow-1x.png',snow)
 const board=bitmap(a.w*2,a.h);blit(board,a,0,0);blit(board,b,a.w,0);put('scene-dry-snow-1x.png',png(board))
 // Useful close-up at true density and nearest-neighbor enlargement, same crop.
 const crop={x:30,y:17,w:112,h:124},cropOne=(im)=>{const c=bitmap(crop.w,crop.h);for(let y=0;y<crop.h;y++)for(let x=0;x<crop.w;x++){const k=((crop.y+y)*im.w+crop.x+x)*4;c.data.set(im.data.subarray(k,k+4),(y*c.w+x)*4)}return c}
 const c=bitmap(crop.w*2,crop.h);blit(c,cropOne(a),0,0);blit(c,cropOne(b),crop.w,0);put('scene-house-context-1x.png',png(c));put('scene-house-context-3x.png',png(resize(c,c.w*3,c.h*3)))
 put('scene-proof.json',JSON.stringify({scope:'actual existing Scene Editor native preview; controlled dry/snow prop replacement, static native compact idle only scale marker, not gameplay or whole winter scene',sourceUnchanged:true,weatherUnchanged:true,actorUnchanged:true,scene:[a.w,a.h],sameTerrain:true,original12PropsSame:true,houseBox:box,changedPixelsOnlyInsideHouse:changed,actorHash:sha(actorActual),actorAnchor:marker.anchor,actorPlaced:[marker.x,marker.y],samePropCollisionAnchor:true,dryHash:sha(dry),snowHash:sha(snow)},null,2)+'\n')

 const exports=[]
 for(const state of [{name:'dry',assetId:drySaved.assetId,preview:dry},{name:'snow',assetId:snowSaved.assetId,preview:snow}]){
   const gz=bytes(await go('scene.stage.export',{assetId:state.assetId,target:'godot'})),pz=bytes(await go('scene.stage.export',{assetId:state.assetId,target:'phaser'}))
   const g=unzipSync(gz),p=unzipSync(pz),manifest=JSON.parse(Buffer.from(g['scene.json']))
   for(const file of ['scene.json','atlas.png','tileset.json','map.json'])assert.deepEqual(g[file],p['assets/'+file])
   assert.deepEqual(decode(Buffer.from(g['preview.png'])),decode(state.preview))
   assert.equal(manifest.props.length,13)
   const index=manifest.props.findIndex(v=>v.x===oldHouse.x&&v.y===oldHouse.y)
   assert.ok(index>=0)
   for(const prop of manifest.props)assert.deepEqual(g[prop.image],p['assets/'+prop.image])
   assert.deepEqual(decode(Buffer.from(g[manifest.props[index].image])),decode(readFileSync(join(out,state.name+'.png'))))
   exports.push({name:state.name,manifest,index,g,godotBytes:gz.length,phaserBytes:pz.length})
 }
 const [exDry,exSnow]=exports
 for(const file of ['terrain.png','atlas.png','map.json','tileset.json'])assert.deepEqual(exDry.g[file],exSnow.g[file])
 assert.equal(exDry.index,exSnow.index)
 const removeHouseHash=e=>({...e.manifest,props:e.manifest.props.map((v,i)=>i===e.index?Object.fromEntries(Object.entries(v).filter(([k])=>k!=='sha256')):v)})
 assert.deepEqual(removeHouseHash(exDry),removeHouseHash(exSnow))
 assert.notEqual(exDry.manifest.props[exDry.index].sha256,exSnow.manifest.props[exSnow.index].sha256)
 for(const [i,prop] of exDry.manifest.props.entries())if(i!==exDry.index)assert.deepEqual(exDry.g[prop.image],exSnow.g[prop.image])
 put('scene-export-proof.json',JSON.stringify({scope:'actual SDK Godot and Phaser exported native packages, no runtime claim',states:exports.map(e=>({state:e.name,godotZipBytes:e.godotBytes,phaserZipBytes:e.phaserBytes,house:e.manifest.props[e.index]})),sameTerrainAtlasMapTileset:true,sameManifestExceptHouseHash:true,all13PropsEngineParity:true,other12PropsUnchanged:true,nativeHousePngExact:true,godotPreviewExact:true},null,2)+'\n')
 console.log('PASS both actual SDK Godot/Phaser exports, exact 13 prop PNGs and scene/terrain metadata parity; no runtime claim')
 console.log('PASS actual Scene Editor dry/snow same map/placement, native compact 1x marker, changed pixels confined to house')
}finally{app.close()}
