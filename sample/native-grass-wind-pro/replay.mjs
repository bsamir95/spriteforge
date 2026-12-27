// Original small editable native grass designs. Existing pixel tools only.
import assert from 'node:assert/strict'
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {studio} from '../../sdk.js'
import {decode,bitmap,blit,png,resize} from '../../core/raster.js'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
const out=resolve(process.argv[2]??'output/native-grass-wind');mkdirSync(out,{recursive:true})
const write=(n,b)=>writeFileSync(join(out,n),b)
const sha=b=>createHash('sha256').update(b).digest('hex')
const bytes=r=>Buffer.from(r.data,'base64')
const base='sample/asset-production-pro/pilot10-quiet-materials/'
const input=n=>readFileSync(base+n+'.png').toString('base64')
const profile=JSON.parse(readFileSync(base+'quiet-materials.spriteforge')).project.style
import {authorGrass,forms} from './grass.mjs'
const app=studio({database:':memory:'})
const call=async(tool,args={})=>{const r=await app.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
function runs(a,b){let dif=0;for(let p=0;p<a.length;p+=4)dif+=a.readUInt32BE(p)!==b.readUInt32BE(p);return dif}
try{
 const project=(await call('project.create',{name:'Wind lane: quiet spring meadow'})).id
 const go=(tool,args={})=>call(tool,{projectId:project,...args})
 await go('style.update',{patch:{name:profile.name,primary:profile.primary,secondary:profile.secondary,atmosphere:profile.atmosphere,palette:profile.palette,locked:true,perspective:profile.perspective,tileSize:32,pixelScale:1,lighting:profile.lighting,shadow:profile.shadow,shading:profile.shading}})
 const baseTiles={foregroundPng:input('quiet-track-a'),backgroundPng:input('quiet-meadow-a'),foregroundVariantPngs:[input('quiet-track-b'),input('quiet-track-c')],backgroundVariantPngs:[input('quiet-meadow-b'),input('quiet-meadow-c')],variants:true}
 const map=await go('tileset.save',{name:'Spring meadow ground',baseTiles,grid:Array(8).fill('0000000000')})
 const {variants,...pathTiles}=baseTiles
 const path=await go('terrain.path.save',{name:'Winding meadow footpath',baseTiles:pathTiles,recipe:{width:320,height:256,seed:273,edgeStrength:2,paths:[[{x:0,y:196,width:21},{x:61,y:181,width:22},{x:108,y:133,width:23},{x:167,y:119,width:20},{x:220,y:149,width:25},{x:270,y:111,width:22},{x:319,y:48,width:21}]]}})
 const overlay={assetId:path.assetId,layerId:path.asset.layers.find(l=>l.name==='Continuous path').id}
 const terrainBefore=await go('render.preview',{assetId:map.assetId})
 const pathBefore=await go('render.preview',{assetId:path.assetId})
 const {reports,assets,rasters}=await authorGrass(go,{palette:profile.palette,write})
 const grassOnly=await go('project.export_file',{assetIds:assets.map(a=>a.id)});write('grass-only.spriteforge',bytes(grassOnly))
 const staticProps=[]
 for(const [file,x,y,collision] of [
   ['sample/blank-asset-benchmark/botany/birch.sfasset.zip',36,90,{width:8,height:8}],
   ['sample/blank-asset-benchmark/botany/summer.sfasset.zip',255,235,{width:16,height:8}],
   ['sample/python-structural-rock-pilot/candidate.sfasset.zip',218,87,{width:12,height:8}],
   ['sample/asset-production-pro/pilot12-undergrowth/woodland-fern.sfasset.zip',74,239,null]
 ]){
   const data=readFileSync(file).toString('base64'),p=await go('editable_asset.preview',{data})
   const a=(await go('asset.inspect',{assetId:(await go('editable_asset.restore',{data,fingerprint:p.fingerprint,expectedVersion:(await app.call('workspace.inspect',{projectId:project})).version})).assetId})).asset
   const anchor=a.anchor?[Math.round(a.anchor[0]*a.width),Math.round(a.anchor[1]*a.height)]:[Math.floor(a.width/2),a.height]
   staticProps.push({assetId:a.id,x,y,anchor,...(collision?{collision}:{})})
 }
 // Explicitly placed groups, not randomized noise. 3 different silhouettes and timing.
 const spots=[
   [0,24,157,30],[1,41,151,310],[2,62,149,580],
   [2,90,176,110],[0,104,184,380],[1,119,168,660],
   [1,123,91,140],[0,140,84,460],[2,155,91,700],
   [0,178,169,220],[1,200,178,510],[2,216,181,840],
   [2,251,87,65],[1,273,77,410],[0,298,120,720],
   [1,282,184,170],[0,297,178,530],[2,305,164,930]
 ]
 const grass=spots.map(([n,x,y,phaseMs])=>({assetId:assets[n].id,x,y,anchor:forms[n].anchor,animation:{tag:'breeze',phaseMs}}))
 const draft={mapId:map.assetId,pathOverlay:overlay,spawn:[4,4],blocked:[[0,0],[1,0]],props:staticProps}
 const before=await go('scene.stage.preview',{scene:draft})
 const scene={...draft,props:[...staticProps,...grass]}
 const after=await go('scene.stage.preview',{scene})
 const id=(await go('scene.stage.save',{scene,name:'Winding spring grass lane'})).assetId
 const saved=await go('scene.stage.preview',{assetId:id});assert.equal(after.data,saved.data)
 assert.equal((await go('render.preview',{assetId:map.assetId})).data,terrainBefore.data)
 assert.equal((await go('render.preview',{assetId:path.assetId})).data,pathBefore.data)
 const board=bitmap(640,256);blit(board,decode(bytes(before)),0,0);blit(board,decode(bytes(after)),320,0);write('before-after-native.png',png(board))
 write('scene-native.png',bytes(after))
 const sheet=bitmap(8*20,3*20);rasters.forEach((series,y)=>series.forEach((r,x)=>blit(sheet,r,x*20,y*20)));write('grass-poses-native.png',png(sheet));write('grass-poses-4x.png',png(resize(sheet,sheet.w*4,sheet.h*4)))
 for(const target of ['godot','phaser'])write(target+'.zip',bytes(await go('scene.stage.export',{assetId:id,target})))
 const portable=await go('project.export_file',{assetIds:[id]});write('editable.spriteforge',bytes(portable))
 const rp=(await call('project.import_file',{data:portable.data})).id
 assert.equal((await call('scene.stage.preview',{projectId:rp,assetId:id})).data,after.data)
 for(let j=0;j<assets.length;j++)for(let i=0;i<8;i++)assert.equal(sha(decode(bytes(await call('render.preview',{projectId:rp,assetId:assets[j].id,frame:i}))).data),reports[j].frameHashes[i])
 const report={native:[320,256],frames:reports,instances:grass.length,phases:grass.map(x=>x.animation.phaseMs),staticProps:staticProps.length,terrainUnchanged:true,pathUnchanged:true,portableExact:true,sceneBefore:sha(bytes(before)),sceneAfter:sha(bytes(after)),changedNativePixels:runs(decode(bytes(before)).data,decode(bytes(after)).data),palette:profile.palette}
 write('proof.json',JSON.stringify(report,null,2)+'\n');console.log(report)
}finally{app.close()}
