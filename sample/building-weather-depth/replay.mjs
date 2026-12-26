import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {studio} from '../../sdk.js'
import {bitmap,blit,png,decode,resize,bounds} from '../../core/raster.js'
import {layers,palette,sourceId} from './recipe.mjs'
const out=resolve(process.argv[2]??'sample/building-weather-depth/proof');mkdirSync(out,{recursive:true})
const sourcePath=new URL('../asset-production-pro/pilot2/willow-market.spriteforge',import.meta.url),source=readFileSync(sourcePath)
const sha=b=>createHash('sha256').update(b).digest('hex'),bytes=r=>Buffer.from(r.data,'base64'),put=(n,b)=>writeFileSync(join(out,n),b)
const sdk=studio({database:':memory:'})
const projectId=(await sdk.call('project.import_file',{data:source.toString('base64')})).result.id
const go=async(t,args={})=>(await sdk.call(t,{projectId,...args})).result
const preview=async(assetId,layerId)=>bytes(await go('render.preview',{assetId,...(layerId?{layerId}:{})}))
const inspect=async(assetId)=>(await go('asset.inspect',{assetId})).asset
const paletteSet=new Set(Object.values(palette))
try {
 const original=await inspect(sourceId),dry=await preview(sourceId),dryNative=decode(dry)
 const sourceLayers=await Promise.all(original.layers.map(async l=>({name:l.name,metadata:l,data:await preview(sourceId,l.id)})))
 const styleBefore=await go('style_profile.export')
 const snowId=(await go('asset.duplicate',{assetId:sourceId,name:'Hearthstone workshop · first snow'})).assetId
 assert.deepEqual(await preview(snowId),dry,'initial duplicate is exact original native dry')
 await go('asset.update',{assetId:snowId,patch:{description:'Original Hearthstone geometry, separately authored native roof/ledge/foundation snow state. No inferred hidden surfaces or global recolor.',tags:[...new Set([...original.tags,'winter','native-weather-state'])]}})
 const weather=[]
 for(const [i,p]of layers.entries()){
  const layerId=(await go('layer.create',{assetId:snowId,name:p.name})).layerId
  await go('layer.update',{assetId:snowId,layerId,patch:{index:p.index}})
  for(let n=0;n<p.strokes.length;n+=50)await go('workflow.batch',{steps:p.strokes.slice(n,n+50).map(s=>({tool:'draw.stroke',args:{assetId:snowId,layerId,...s}}))})
  const data=await preview(snowId,layerId),im=decode(data)
  let opaque=0,colors=new Set
  for(let k=0;k<im.data.length;k+=4){assert.ok([0,255].includes(im.data[k+3]),'native weather pixels are not blurred');if(im.data[k+3]){opaque++;colors.add('#'+im.data.subarray(k,k+3).toString('hex'))}}
  assert.ok(opaque>0&&[...colors].every(c=>paletteSet.has(c)))
  weather.push({name:p.name,layerId,opaque,colors:[...colors],hash:sha(data),strokes:p.strokes.length,image:im})
  put('snow-layer-'+i+'.png',data)
 }
 const after=await inspect(snowId),snow=await preview(snowId),snowNative=decode(snow)
 assert.equal(after.layers.length,original.layers.length+layers.length)
 for(const key of ['width','height','anchor','pivot','pixelScale','tileSize','worldScale','perspective','collision'])
  assert.deepEqual(after[key],original[key],key+' geometry/scale')
 for(const l of sourceLayers){
  const restored=after.layers.find(v=>v.name===l.name);assert.ok(restored)
  for(const key of ['x','y','opacity','visible','blend'])assert.equal(restored[key],l.metadata[key],l.name+' '+key)
  assert.deepEqual(await preview(snowId,restored.id),l.data,l.name+' original isolated pixels unchanged')
 }
 assert.deepEqual(await inspect(sourceId),original);assert.deepEqual(await preview(sourceId),dry)
 assert.deepEqual(await go('style_profile.export'),styleBefore)
 // Distinguish natural snow overhang from an accidental painting on vertical
 // walls. Roof snow is restricted to actual visible roof except explicit 1px
 // ridge accumulation. Other surfaces have manually declared safe loci.
 const roof=decode(sourceLayers.find(l=>l.name==='Warm shingled roof').data)
 const roofSnow=weather[1].image,chimney=decode(sourceLayers.find(l=>l.name==='Chimney and workshop details').data)
 const outside=[],union=new Set
 let changed=0,roofOccupied=0
 for(let k=0;k<96*96;k++){
  const x=k%96,y=k/96|0
  if(roof.data[k*4+3])roofOccupied++
  if(roofSnow.data[k*4+3]&&!roof.data[k*4+3])outside.push([x,y])
  if(weather[2].image.data[k*4+3])assert.ok(roofSnow.data[k*4+3],'lee shade only on authored snow '+x+','+y)
  if(weather.some(w=>w.image.data[k*4+3]))union.add(k)
  if(!dryNative.data.subarray(k*4,k*4+4).equals(snowNative.data.subarray(k*4,k*4+4))){
   changed++;assert.ok(union.has(k),'composite changed outside explicitly authored weather')
  }
  // Preserve entire visible door and glazing interior, vertical chimney side.
  const protectedPoint=x>=33&&x<=52&&y>=53&&y<=80 ||
   x>=21&&x<=30&&y>=52&&y<=62 ||
   x>=71&&x<=78&&y>=50&&y<=56 ||
   x>=36&&x<=44&&y>=32&&y<=38 ||
   x>=64&&x<=79&&y>=13&&y<=28&&chimney.data[k*4+3]>0
  if(protectedPoint)assert.deepEqual(snowNative.data.subarray(k*4,k*4+4),dryNative.data.subarray(k*4,k*4+4),'protected façade '+x+','+y)
  if(x>=31&&x<=53&&y>=80&&y<=90)assert.equal(weather[0].image.data[k*4+3],0,'snow does not block approach')
 }
 assert.ok(outside.length>0&&outside.every(([x,y])=>x>=59&&x<=63&&y>=3&&y<=5),'only tiny declared ridge lip outside source roof: '+JSON.stringify(outside))
 assert.ok(changed>0)
 put('dry.png',dry);put('snow.png',snow)
 const board=bitmap(192,96);for(let k=0;k<board.data.length;k+=4)board.data.set([115,135,116,255],k)
 blit(board,dryNative,0,0);blit(board,snowNative,96,0)
 put('dry-snow-1x.png',png(board));put('dry-snow-4x.png',png(resize(board,board.w*4,board.h*4)))
 // Remove all weather through the existing layer visibility interface and
 // verify a single atomic Undo reinstates the exact winter state.
 await go('workflow.batch',{steps:weather.map(l=>({tool:'layer.update',args:{assetId:snowId,layerId:l.layerId,patch:{visible:false}}}))})
 assert.deepEqual(await preview(snowId),dry,'hide all weather layers exactly restores dry house')
 await go('history.undo')
 assert.deepEqual(await preview(snowId),snow,'one undo restores snow')
 const portable=bytes(await go('project.export_file',{assetIds:[sourceId,snowId]}))
 put('hearthstone-weather.spriteforge',portable)
 const restored=(await sdk.call('project.import_file',{data:portable.toString('base64')})).result.id
 const re=(t,args={})=>sdk.call(t,{projectId:restored,...args}).then(r=>r.result)
 for(const [id,native]of [[sourceId,dry],[snowId,snow]]){
  assert.deepEqual(bytes(await re('render.preview',{assetId:id})),native)
  const a=(await re('asset.inspect',{assetId:id})).asset
  for(const l of a.layers){const before=await preview(id,l.id),r=bytes(await re('render.preview',{assetId:id,layerId:l.id}));assert.deepEqual(r,before)}
 }
 assert.deepEqual(readFileSync(sourcePath),source)
 put('proof.json',JSON.stringify({sourceSha:sha(source),sourceId,snowId,sourceOriginalUntouched:true,originalLayersExact:sourceLayers.length,weatherLayers:weather.map(({image,...l})=>l),dryHash:sha(dry),snowHash:sha(snow),geometry:{width:original.width,height:original.height,pivot:original.pivot,anchor:original.anchor,collision:original.collision,pixelScale:original.pixelScale,tileSize:original.tileSize},dryBounds:bounds(dryNative),snowBounds:bounds(snowNative),roofSnowPixels:weather[1].opaque,sourceRoofPixels:roofOccupied,ridgeOverhang:outside,changedPixels:changed,unchangedDoorGlassChimney:true,openDoorApproach:true,hideAndOneUndoExact:true,portableReopenExact:true,portableLayerExact:original.layers.length+after.layers.length},null,2)+'\n')
 console.log('PASS native weather layer proof, original six layers, hide/undo and portable all layers exact')
}finally{sdk.close()}
