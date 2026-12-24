import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {createRequire} from 'node:module'
import {studio} from '../../sdk.js'
import {bitmap,decode,png,blit,resize,bounds} from '../../core/raster.js'
const root=resolve(process.argv[2]||'multiface-scene-output');mkdirSync(root,{recursive:true});const put=(n,b)=>writeFileSync(root+'/'+n,b), bytes=x=>Buffer.from(x.data,'base64')
const {unzipSync}=createRequire(import.meta.url)('fflate')
const app=studio({database:':memory:'})
try{
 const base='sample/asset-production-pro/pilot2/willow-market.spriteforge'
 const projectId=(await app.call('project.import_file',{data:readFileSync(base).toString('base64')})).result.id
 const run=(t,o={})=>app.call(t,{...o,projectId}),go=async(t,o={})=>(await run(t,o)).result
 const old=(await go('workspace.inspect')).assets.find(a=>a.name==='Willow Market · scale-check scene')
 const scene=(await go('asset.inspect',{assetId:old.id})).asset.sceneStage
 const beforeGround=(await go('render.preview',{assetId:scene.mapId})).data
 const style=(await go('style_profile.export')).profile
 const actor=await go('generator.create_character',{name:'Native scene scale actor',archetype:'farmer',motion:'modular-study',facing:'down',actionPack:'standard',backpack:false,showScarf:false,feather:false,hood:'#526743',outfit:'#6c6755',skin:'#ceaa7f',hair:'#75533e'})
 const props=[]
 const added=[]
 const sources=[]
 for(const [name,dir,file,canvas,geometry,anchor,position,footprint] of [
 ['Timber sample','sample/reference-multiface/v2','side',{width:64,height:64},{joint:[36,23],left:[12,23],right:[46,15],height:22},[25,43],[240,219],{dx:3,dy:-3,width:25,height:8}],
 ['Stone sample','sample/reference-multiface/stone','right',{width:56,height:48},{joint:[32,24],left:[12,20],right:[44,18],height:12},[28,33],[302,187],{dx:0,dy:-3,width:24,height:8}]
 ]){
  const faces={}
  for(const key of ['front','right','top']){
   const src=readFileSync(dir+'/'+(key==='right'?file:key)+'.png'), raster=decode(src)
   const {assetId,asset}=await go('image.import',{name:name+' '+key,png:src.toString('base64')})
   sources.push([assetId,(await go('render.preview',{assetId})).data])
   faces[key]={assetId,layerId:asset.layers[0].id,sourceRect:{x:0,y:0,width:raster.w,height:raster.h}}
  }
  const req={name,planar:true,canvas,geometry,faces,expectedVersion:(await run('workspace.inspect')).version}
  const preview=await go('reference_multiface.preview',req)
  const {assetId,asset}=await go('reference_multiface.apply',{...req,approved:true,fingerprint:preview.fingerprint})
  assert.deepEqual(asset.layers.map(l=>l.name),['Front','Right','Top'])
  const raster=decode(Buffer.from(preview.after,'base64')); const [x,y]=position
  await go('asset.update',{assetId,patch:{pivot:anchor.map((n,i)=>n/[raster.w,raster.h][i]),pixelScale:1,tileSize:32,worldScale:32,perspective:'Three-quarter'}})
  assert.deepEqual(raster,decode(bytes(await go('render.preview',{assetId}))))
  props.push({assetId,x,y,anchor,collisionFootprints:[footprint]})
  added.push({name,position,anchor,footprint,raster,opaque:preview.metrics.outputOpaquePixels})
 }
 for(const [assetId,data] of sources) assert.equal((await go('render.preview',{assetId})).data,data)
 const initial=[scene.props[4],...scene.props.filter((_,i)=>i!==4)]
 console.log('base props',initial.map(p=>[p.x,p.y]),'blocked',scene.blocked,'spawn',scene.spawn)
 const common={mapId:scene.mapId,spawn:scene.spawn,blocked:scene.blocked,props:initial,player:{assetId:actor.assetId}}
 const before=decode(bytes(await go('scene.stage.preview',{scene:common})))
 const stage={...common,props:[...initial,...props]}
 const after=(await go('scene.stage.preview',{scene:stage})).data, final=decode(Buffer.from(after,'base64'))
 const saved=await go('scene.stage.save',{scene:stage,name:'Willow Market · native three-face samples'})
 assert.equal((await go('scene.stage.preview',{assetId:saved.assetId})).data,after)
 put('scene-native.png',Buffer.from(after,'base64'));put('scene-before.png',png(before))
 const board=bitmap(before.w+8+final.w,final.h);blit(board,before,0,0);blit(board,final,before.w+8,0);put('scene-ab-2x.png',png(resize(board,board.w*2,board.h*2)))
 for(const target of ['godot','phaser'])put(target+'.zip',bytes(await go('scene.stage.export',{assetId:saved.assetId,target})))
 const g=unzipSync(readFileSync(root+'/godot.zip')),p=unzipSync(readFileSync(root+'/phaser.zip')),m=JSON.parse(Buffer.from(g['scene.json']))
 for(const [i,item] of added.entries()){
  const entry=m.props.at(i-added.length)
  assert.deepEqual(entry.anchor,item.anchor)
  assert.deepEqual(entry.collisionFootprints,[item.footprint])
  assert.deepEqual(decode(Buffer.from(g[entry.image])),item.raster)
  assert.deepEqual(Buffer.from(g[entry.image]),Buffer.from(p['assets/'+entry.image]))
  item.propIndex=m.props.indexOf(entry)
 }
 const portable=await go('project.export_file');put('multiface-scene.spriteforge',bytes(portable))
 const reopened=(await app.call('project.import_file',{data:portable.data})).result.id
 assert.equal((await app.call('scene.stage.preview',{projectId:reopened,assetId:saved.assetId})).result.data,after)
 assert.equal((await go('render.preview',{assetId:scene.mapId})).data,beforeGround)
 assert.deepEqual((await go('style_profile.export')).profile,style)
 const result=added.map(({raster,...data})=>({...data,visibleBounds:bounds(raster),size:[raster.w,raster.h]}))
 put('proof.json',JSON.stringify({results:result,sourceUnchanged:true,styleAndTerrainUnchanged:true,engineAssetsExact:true,portableReopen:true,manualAnchorsAndFootprints:true},null,2))
 console.log('PASS',result)
}finally{app.close()}
