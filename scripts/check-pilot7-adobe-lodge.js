import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {studio} from '../sdk.js'
import {decode,png,resize} from '../core/raster.js'
import {palette,lodge as recipe} from './fixtures/pilot7-adobe-lodge-art.js'

const out=resolve(process.argv[2]??'sample/asset-production-pro/pilot7-desert-building')
mkdirSync(out,{recursive:true})
const s=studio({database:':memory:'})
const sha=x=>createHash('sha256').update(x).digest('hex')
try {
 const projectId=(await s.call('project.create',{name:'Sunbaked Silk Road | authored'})).result.id
 const call=async(tool,args={})=>(await s.call(tool,{projectId,...args})).result
 await call('style.update',{patch:{name:'Sunbaked Silk Road',palette:Object.values(palette),locked:true,renderer:'pixel',perspective:'Three-quarter',tileSize:32,pixelScale:1,worldScale:32,lighting:'Upper left',shadow:'Down and right',outlineColor:palette.O}})
 const asset=(await call('asset.create',{name:recipe.name,width:recipe.width,height:recipe.height,category:'Environment'})).asset
 let strokes=0
 for(const [i,layer] of recipe.layers.entries()){
  const layerId=i?(await call('layer.create',{assetId:asset.id,name:layer.name})).layerId:asset.layers[0].id
  if(!i)await call('layer.update',{assetId:asset.id,layerId,patch:{name:layer.name,opacity:.42}})
  const steps=layer.strokes.map(({color,...rest})=>({tool:'draw.stroke',args:{assetId:asset.id,layerId,color:palette[color],...rest}}))
  for(let j=0;j<steps.length;j+=32)await call('workflow.batch',{steps:steps.slice(j,j+32)})
  strokes+=steps.length
 }
 const pivot=recipe.pivot.map((v,i)=>v/[recipe.width,recipe.height][i])
 await call('asset.update',{assetId:asset.id,patch:{pivot,anchor:pivot,collision:recipe.collision,tileSize:32,pixelScale:1,worldScale:32,perspective:'Three-quarter',description:'Original native pixel artwork. Six individually editable component layers.'}})
 const art=Buffer.from((await call('render.preview',{assetId:asset.id})).data,'base64'),im=decode(art)
 const allowed=new Set(Object.values(palette).map(v=>v.toLowerCase()))
 let visible=0,partial=0,minX=im.w,minY=im.h,maxX=-1,maxY=-1
 for(let at=0;at<im.data.length;at+=4)if(im.data[at+3]){
  const x=(at/4)%im.w,y=Math.floor(at/4/im.w);visible++;partial+=im.data[at+3]===255?0:1
  assert.ok(allowed.has('#'+im.data.subarray(at,at+3).toString('hex')))
  minX=Math.min(x,minX);maxX=Math.max(x,maxX);minY=Math.min(y,minY);maxY=Math.max(y,maxY)
 }
 assert.ok(visible>1000&&minX>=2&&minY>=2&&maxX<=im.w-3&&maxY<=im.h-3)
 await call('layer.update',{assetId:asset.id,layerId:asset.layers[0].id,patch:{visible:false}})
 const without=decode(Buffer.from((await call('render.preview',{assetId:asset.id})).data,'base64'))
 for(let i=3;i<without.data.length;i+=4)assert.ok([0,255].includes(without.data[i]))
 await call('layer.update',{assetId:asset.id,layerId:asset.layers[0].id,patch:{visible:true}})
 assert.equal((await call('render.preview',{assetId:asset.id})).data,art.toString('base64'))
 const current=(await call('asset.inspect',{assetId:asset.id})).asset
 assert.deepEqual(current.pivot,pivot);assert.deepEqual(current.anchor,pivot);assert.deepEqual(current.collision,recipe.collision);assert.equal(current.layers.length,recipe.layers.length)
 const archive=await call('editable_asset.export',{assetId:asset.id})
 assert.equal((await call('editable_asset.preview',{data:archive.data})).data,art.toString('base64'))
 const reopened=(await call('project.export_file')).data
 const imported=(await s.call('project.import_file',{data:reopened})).result.id
 assert.equal((await s.call('render.preview',{projectId:imported,assetId:asset.id})).result.data,art.toString('base64'))
 writeFileSync(join(out,'adobe-lodge.png'),art);writeFileSync(join(out,'adobe-lodge-3x.png'),png(resize(im,im.w*3,im.h*3)))
 writeFileSync(join(out,'adobe-lodge-editable.zip'),Buffer.from(archive.data,'base64'))
 writeFileSync(join(out,'adobe-lodge-proof.json'),JSON.stringify({width:im.w,height:im.h,strokes,layers:current.layers.length,visible,partial,pivot:recipe.pivot,collision:recipe.collision,pngSha256:sha(art),bounds:{minX,minY,maxX,maxY},archiveSha256:sha(Buffer.from(archive.data,'base64'))},null,2))
 console.log('Native adobe lodge PASS',strokes,'strokes',current.layers.length,'layers',visible,'nontransparent pixels')
}finally{await s.close()}
