import assert from 'node:assert/strict'
import {writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {studio} from '../sdk.js'
import {decode,png,resize} from '../core/raster.js'
import {palette,market as recipe} from './fixtures/native-market-stall-art.js'
const out=resolve(process.argv[2]??'output/native-market-stall')
mkdirSync(out,{recursive:true})
const s=studio({database:':memory:'})
try{
 const projectId=(await s.call('project.create',{name:'Native market stall | authored'})).result.id
 const call=async(tool,args={})=>(await s.call(tool,{projectId,...args})).result
 await call('style.update',{patch:{name:'Cozy architecture',palette:Object.values(palette),locked:true,renderer:'pixel',perspective:'Three-quarter',tileSize:32,pixelScale:1,worldScale:32,lighting:'Upper left',shadow:'Down and right',outlineColor:palette.O}})
 const a=(await call('asset.create',{name:recipe.name,width:recipe.width,height:recipe.height,category:'Environment'})).asset
 let strokes=0
 for(const [i,layer] of recipe.layers.entries()){
  const layerId=i?(await call('layer.create',{assetId:a.id,name:layer.name})).layerId:a.layers[0].id
  if(!i)await call('layer.update',{assetId:a.id,layerId,patch:{name:layer.name,opacity:.42}})
  const steps=layer.strokes.map(({color,...rest})=>({tool:'draw.stroke',args:{assetId:a.id,layerId,color:palette[color],...rest}}))
  for(let j=0;j<steps.length;j+=32)await call('workflow.batch',{steps:steps.slice(j,j+32)})
  strokes+=steps.length
 }
 const pivot=recipe.pivot.map((v,i)=>v/[recipe.width,recipe.height][i])
 await call('asset.update',{assetId:a.id,patch:{pivot,collision:recipe.collision,tileSize:32,pixelScale:1,worldScale:32,perspective:'Three-quarter',description:'Original native authored market stall. Editable parts, not a procedural generator claim.'}})
 const image=Buffer.from((await call('render.preview',{assetId:a.id})).data,'base64'),im=decode(image),allowed=new Set(Object.values(palette).map(v=>v.toLowerCase()))
 let visible=0,minX=im.w,minY=im.h,maxX=-1,maxY=-1
 for(let at=0;at<im.data.length;at+=4)if(im.data[at+3]){
  const n=at/4,x=n%im.w,y=Math.floor(n/im.w);visible++
  assert.ok(allowed.has('#'+im.data.subarray(at,at+3).toString('hex')))
  minX=Math.min(x,minX);minY=Math.min(y,minY);maxX=Math.max(x,maxX);maxY=Math.max(y,maxY)
 }
 assert.ok(visible>1000&&minX>=2&&minY>=2&&maxX<=im.w-3&&maxY<=im.h-3)
 await call('layer.update',{assetId:a.id,layerId:a.layers[0].id,patch:{visible:false}})
 const withoutShadow=decode(Buffer.from((await call('render.preview',{assetId:a.id})).data,'base64'))
 for(let i=3;i<withoutShadow.data.length;i+=4)assert.ok([0,255].includes(withoutShadow.data[i]))
 await call('layer.update',{assetId:a.id,layerId:a.layers[0].id,patch:{visible:true}})
 assert.equal((await call('render.preview',{assetId:a.id})).data,image.toString('base64'))
 const inspected=(await call('asset.inspect',{assetId:a.id})).asset
 assert.deepEqual(inspected.pivot,pivot);assert.deepEqual(inspected.collision,recipe.collision);assert.equal(inspected.layers.length,recipe.layers.length)
 const archive=await call('editable_asset.export',{assetId:a.id})
 assert.equal((await call('editable_asset.preview',{data:archive.data})).data,image.toString('base64'))
 const project=Buffer.from((await call('project.export_file')).data,'base64')
 const reopened=(await s.call('project.import_file',{data:project.toString('base64')})).result.id
 assert.equal((await s.call('render.preview',{projectId:reopened,assetId:a.id})).result.data,image.toString('base64'))
 writeFileSync(join(out,'market.png'),image);writeFileSync(join(out,'market-3x.png'),png(resize(im,im.w*3,im.h*3)))
 writeFileSync(join(out,'market-editable.zip'),Buffer.from(archive.data,'base64'));writeFileSync(join(out,'Native-Market.spriteforge'),project)
 writeFileSync(join(out,'market-proof.json'),JSON.stringify({strokes,layers:recipe.layers.length,pivot:recipe.pivot,collision:recipe.collision,bounds:{minX,minY,maxX,maxY},visible,archiveSha256:archive.archiveSha256},null,2))
 console.log('Native market stall PASS',strokes,'strokes',recipe.layers.length,'layers',visible,'nontransparent pixels',minX,minY,maxX,maxY)
}finally{await s.close()}
