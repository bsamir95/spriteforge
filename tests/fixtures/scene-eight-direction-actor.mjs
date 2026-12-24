// Mechanical fixture: eight distinct opaque marker sprites, not character art.
import { bitmap, png, set } from '../../core/raster.js'
import { eightScenePlayerDirections } from '../../public/scene-player-clips.js'
export async function makeEightSceneActor(call){
 const views=Object.fromEntries(eightScenePlayerDirections.map((direction,i)=>{
  const image=bitmap(16,16)
  for(let y=6;y<13;y++)for(let x=6;x<10;x++)set(image,x,y,[i*24+8,65,80,255])
  return [direction,{kind:'png',png:png(image).toString('base64')}]
 }))
 const created=await call('character.create_direction_set',{name:'Eight direction markers',views,directionCount:8})
 for(const [direction,assetId] of Object.entries(created.directionSet.members)){
  await call('asset.update',{assetId,patch:{anchor:[.5,13/16]}})
  await call('timeline.frame',{assetId,index:0,action:'duplicate'})
  await call('timeline.frame',{assetId,index:1,action:'update',tag:'walk',duration:90})
  await call('timeline.frame',{assetId,index:1,action:'duplicate'})
  await call('timeline.frame',{assetId,index:2,action:'update',tag:'walk',duration:120})
  await call('draw.set_pixel',{assetId,frame:2,x:10,y:12,color:'#bbaa99'})
  await call('timeline.clip',{assetId,tag:'walk',direction,loop:true,order:[1,2,1]})
  await call('timeline.frame',{assetId,index:2,action:'duplicate'})
  await call('timeline.frame',{assetId,index:3,action:'update',tag:'dig',duration:240,event:'dig-proof'})
  await call('draw.set_pixel',{assetId,frame:3,x:10,y:11,color:'#aa3311'})
  await call('timeline.clip',{assetId,tag:'dig',direction,loop:false})
  await call('timeline.frame',{assetId,index:3,action:'duplicate'})
  await call('timeline.frame',{assetId,index:4,action:'update',tag:'mine',duration:240,event:'mine-proof'})
  await call('draw.set_pixel',{assetId,frame:4,x:10,y:10,color:'#11aa33'})
  await call('timeline.clip',{assetId,tag:'mine',direction,loop:false})
 }
 return created
}
