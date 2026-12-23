import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {studio} from '../sdk.js'
import {decode,png,resize} from '../core/raster.js'
import {palette,stall,pots} from './fixtures/native-desert-market-art.js'
const out=resolve(process.argv[2]??'sample/asset-production-pro/pilot7-market')
mkdirSync(out,{recursive:true})
const s=studio({database:':memory:'})
try{
 const projectId=(await s.call('project.create',{name:'Silk Road pottery and merchant | authored'})).result.id
 const call=async(tool,args={})=>(await s.call(tool,{projectId,...args})).result
 await call('style.update',{patch:{name:'Sun-baked Silk Road courtyard',palette:Object.values(palette),locked:true,renderer:'pixel',perspective:'Three-quarter',tileSize:32,pixelScale:1,worldScale:32,lighting:'Upper left',shadow:'Down and right',outlineColor:palette.O}})
 const targetId=(await s.call('project.create',{name:'Editable restore target | Silk Road'})).result.id
 const target=async(tool,args={})=>s.call(tool,{projectId:targetId,...args})
 await target('style.update',{patch:{name:'Sun-baked Silk Road courtyard',palette:Object.values(palette),locked:true,renderer:'pixel',perspective:'Three-quarter',tileSize:32,pixelScale:1,worldScale:32,lighting:'Upper left',shadow:'Down and right',outlineColor:palette.O}})
 const verified=[]
 for(const recipe of [stall,pots]){
  const asset=(await call('asset.create',{name:recipe.name,width:recipe.width,height:recipe.height,category:'Environment'})).asset
  let strokes=0
  for(const [i,layer] of recipe.layers.entries()){
   const layerId=i?(await call('layer.create',{assetId:asset.id,name:layer.name})).layerId:asset.layers[0].id
   if(!i)await call('layer.update',{assetId:asset.id,layerId,patch:{name:layer.name,opacity:.42}})
   const steps=layer.strokes.map(({color,...rest})=>({tool:'draw.stroke',args:{assetId:asset.id,layerId,color:palette[color],...rest}}))
   for(let j=0;j<steps.length;j+=32)await call('workflow.batch',{steps:steps.slice(j,j+32)})
   strokes+=steps.length
  }
  await call('asset.update',{assetId:asset.id,patch:{pivot:[recipe.pivot[0]/recipe.width,recipe.pivot[1]/recipe.height],anchor:[recipe.pivot[0]/recipe.width,recipe.pivot[1]/recipe.height],collision:recipe.collision,tileSize:32,pixelScale:1,worldScale:32,perspective:'Three-quarter',description:'Original native authored pixel recipe. Editable layers; not an automatic generator.'}})
  const art=Buffer.from((await call('render.preview',{assetId:asset.id})).data,'base64'),im=decode(art)
  const allowed=new Set(Object.values(palette).map(v=>v.toLowerCase()))
  let visible=0
  for(let at=0;at<im.data.length;at+=4){if(im.data[at+3]){visible++;assert.ok(allowed.has('#'+im.data.subarray(at,at+3).toString('hex')))}}
  assert.ok(visible>500)
  let minX=im.w,minY=im.h,maxX=-1,maxY=-1
  for(let i=0;i<im.w*im.h;i++)if(im.data[i*4+3]){const x=i%im.w,y=Math.floor(i/im.w);minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y)}
  assert.ok(minX>=2&&minY>=2&&maxX<=im.w-3&&maxY<=im.h-2)
  // Partial alpha is only the deliberately separate ground shadow.
  await call('layer.update',{assetId:asset.id,layerId:asset.layers[0].id,patch:{visible:false}})
  const withoutShadow=decode(Buffer.from((await call('render.preview',{assetId:asset.id})).data,'base64'))
  for(let i=3;i<withoutShadow.data.length;i+=4)assert.ok([0,255].includes(withoutShadow.data[i]))
  await call('layer.update',{assetId:asset.id,layerId:asset.layers[0].id,patch:{visible:true}})
  assert.equal((await call('render.preview',{assetId:asset.id})).data,art.toString('base64'))
  const current=(await call('asset.inspect',{assetId:asset.id})).asset
  assert.equal(current.layers.length,recipe.layers.length)
  assert.deepEqual(current.pivot,[recipe.pivot[0]/recipe.width,recipe.pivot[1]/recipe.height]);assert.deepEqual(current.collision,recipe.collision);assert.deepEqual(current.anchor,current.pivot)
  writeFileSync(join(out,recipe.key+'-proof.json'),JSON.stringify({layers:recipe.layers.length,strokes,pivot:recipe.pivot,collision:recipe.collision,bounds:{minX,minY,maxX,maxY},visible},null,2))
  const editable=await call('editable_asset.export',{assetId:asset.id})
  assert.equal((await call('editable_asset.preview',{data:editable.data})).data,art.toString('base64'))
  const preview=await target('editable_asset.preview',{data:editable.data});
  const restored=await target('editable_asset.restore',{data:editable.data,fingerprint:preview.result.fingerprint,expectedVersion:preview.version});
  assert.equal((await target('render.preview',{assetId:restored.result.assetId})).result.data,art.toString('base64'))
  const restoredAsset=(await target('asset.inspect',{assetId:restored.result.assetId})).result.asset
  assert.deepEqual(restoredAsset.layers.map(l=>l.name),current.layers.map(l=>l.name));assert.deepEqual(restoredAsset.pivot,current.pivot);assert.deepEqual(restoredAsset.anchor,current.anchor);assert.deepEqual(restoredAsset.collision,current.collision)
  writeFileSync(join(out,recipe.key+'-editable.zip'),Buffer.from(editable.data,'base64'))
  writeFileSync(join(out,recipe.key+'.png'),art)
  writeFileSync(join(out,recipe.key+'-3x.png'),png(resize(im,im.w*3,im.h*3)))
  verified.push({assetId:asset.id,key:recipe.key,visible,strokes,layers:current.layers.length,art:art.toString('base64')})
 }
 const project=Buffer.from((await call('project.export_file')).data,'base64')
 writeFileSync(join(out,'Silk-Road-Market.spriteforge'),project)
 const imported=(await s.call('project.import_file',{data:project.toString('base64')})).result.id
 for(const v of verified){
  assert.equal((await s.call('render.preview',{projectId:imported,assetId:v.assetId})).result.data,v.art)
  console.log(v.key,'native authored project round-trip PASS',v.strokes,'strokes',v.layers,'layers',v.visible,'nontransparent pixels')
 }
}finally{await s.close()}
