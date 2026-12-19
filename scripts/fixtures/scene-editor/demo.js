import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { studio } from '../../../sdk.js'
import { png } from '../../../core/raster.js'
import { crossroadsProps } from './crossroads-props.js'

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
  const { oak, rock, fence } = crossroadsProps()
  const add=async (name,im)=>(await call('image.import',{name,png:png(im).toString('base64'),category:'Decor'})).assetId
  const treeId=await add('Crossroads oak',oak)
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
