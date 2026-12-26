// Mechanical authored markers for exact frame ownership, not artwork scores.
import {bitmap,png,set} from '../../core/raster.js'
import {eightScenePlayerDirections} from '../../public/scene-player-clips.js'
export async function makeRunActor(call,count=4,timeScale=1){
 const directions=eightScenePlayerDirections.slice(0,count)
 const views=Object.fromEntries(directions.map((d,i)=>{
  const image=bitmap(16,16)
  for(let y=6;y<13;y++)for(let x=6;x<10;x++)set(image,x,y,[i*24+8,65,80,255])
  return [d,{kind:'png',png:png(image).toString('base64')}]
 }))
 const created=await call('character.create_direction_set',{name:count+' run directions',views,directionCount:count})
 for(const [direction,assetId] of Object.entries(created.directionSet.members)){
  await call('asset.update',{assetId,patch:{anchor:[.5,13/16]}})
  for(const [index,tag,duration,color] of [[1,'walk',100,'#654321'],[2,'walk',120,'#fedcba'],[3,'run',70,'#acbbda'],[4,'run',85,'#abccde']]){
   await call('timeline.frame',{assetId,index:index-1,action:'duplicate'})
   await call('timeline.frame',{assetId,index,action:'update',tag,duration:duration*timeScale,event:tag+'-'+index})
   await call('draw.set_pixel',{assetId,frame:index,x:10,y:12,color})
  }
  for(const [tag,order] of [['walk',[1,2]],['run',[3,4,3]]])
   await call('timeline.clip',{assetId,tag,direction,loop:true,order})
 }
 return created
}
