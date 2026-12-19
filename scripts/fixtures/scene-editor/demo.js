import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { studio } from '../../../sdk.js'
import { bitmap, bounds, decode, png, region, set } from '../../../core/raster.js'

const rect=(image,x,y,w,h,c)=>{for(let v=y;v<y+h;v++)for(let u=x;u<x+w;u++)set(image,u,v,c)}
const rgba=(r,g,b)=>[r,g,b,255]

export async function makeSceneDemo(app,projectId) {
  const call=async (tool,args={})=>(await app.call(tool,{...args,...(projectId?{projectId}:{})})).result
  const grid=[
    '00000000000000000000',
    '00000000000000000000',
    '00000000000000000000',
    '00000000000000000000',
    '00000000000000000000',
    '11111111111111111111',
    '11111111111111111111',
    '00000000000001110000',
    '00000000000001110000',
    '00000000000001110000',
    '00000000000000000000',
    '00000000000000000000',
  ]
  const {assetId:mapId}=await call('tileset.save',{name:'Crossroads terrain',materialPair:'grass-stone',seed:271,grid})
  const treeAsset=await call('generator.create_tree',{name:'Crossroads oak source',width:56,height:64,seed:2})
  const treePng=await call('render.preview',{assetId:treeAsset.assetId})
  const tree=decode(Buffer.from(treePng.data,'base64'))
  const crop=bounds(tree)
  const fence=bitmap(56,20)
  for(const y of [5,12]){
    rect(fence,1,y,54,5,rgba(66,51,41))
    rect(fence,1,y,53,2,rgba(135,97,60))
    rect(fence,2,y+1,52,1,rgba(171,129,77))
  }
  for(const x of [3,25,47]){
    rect(fence,x,1,6,19,rgba(72,51,40))
    rect(fence,x+1,2,4,15,rgba(153,109,67))
    rect(fence,x+1,2,1,15,rgba(180,135,79))
    rect(fence,x+1,6,1,1,rgba(69,50,39))
  }
  const rock=bitmap(22,16)
  for(let y=1;y<16;y++)for(let x=1;x<21;x++){
    if((x-11)**2/94+(y-9)**2/45>1) continue
    const top=x+y<17,edge=y>=12||x>=19||x<=3
    set(rock,x,y,edge?rgba(82,80,67):top?rgba(176,167,139):rgba(135,129,105))
    if(!edge && (x+y*3)%19===0) set(rock,x,y,rgba(157,157,111))
  }
  const add=async (name,im)=>(await call('image.import',{name,png:png(im).toString('base64'),category:'Decor'})).assetId
  const treeId=await add('Crossroads oak',region(tree,crop.x,crop.y,crop.w,crop.h))
  const rockId=await add('Crossroads rock',rock)
  const fenceId=await add('Crossroads fence',fence)
  const scene={mapId,spawn:[1,5],blocked:[[15,4],[15,5]],props:[
    {assetId:treeId,x:224,y:144,collision:{width:14,height:12}},
    {assetId:rockId,x:128,y:224,collision:{width:14,height:10}},
    {assetId:fenceId,x:352,y:224,collision:{width:54,height:8}},
  ]}
  return {call,scene}
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const app=studio({database:':memory:'})
  try{
    const {call,scene}=await makeSceneDemo(app)
    const save=await call('scene.stage.save',{scene,name:'Crossroads scene'})
    const preview=await call('scene.stage.preview',{assetId:save.assetId})
    const exported=await call('scene.stage.export',{assetId:save.assetId})
    const out=process.argv[2] || 'output/scene-editor'
    await mkdir(out,{recursive:true})
    await writeFile(join(out,'crossroads-godot.zip'),Buffer.from(exported.data,'base64'))
    await writeFile(join(out,'crossroads-preview.png'),Buffer.from(preview.data,'base64'))
    console.log('Crossroads: saved scene reopened; 3 props and 2 blocked cells; wrote Godot ZIP and terrain preview.')
  } finally {await app.close()}
}
