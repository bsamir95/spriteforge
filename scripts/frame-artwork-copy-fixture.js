export async function createFrameArtworkFixture(call, mode='base') {
  const { assetId, asset } = await call('asset.create',{name:'Artwork reuse fixture '+mode,width:16,height:16})
  const layerId=asset.layers[0].id
  await call('draw.set_pixel',{assetId,layerId,x:4,y:4,color:'#cc6633'})
  await call('draw.set_pixel',{assetId,layerId,x:5,y:4,color:'#cc6633'})
  const {layerId:otherLayer}=await call('layer.create',{assetId,name:'Decoration'})
  await call('draw.set_pixel',{assetId,layerId:otherLayer,x:10,y:10,color:'#336699'})
  for(let i=0;i<5;i++)await call('timeline.frame',{assetId,index:i,action:'insert'})
  for(let i=0;i<6;i++)await call('timeline.frame',{assetId,index:i,action:'update',duration:111+i*31,tag:'Reuse',event:'event-'+i})
  if(mode!=='base')await call('draw.set_pixel',{assetId,layerId,frame:0,x:6,y:4,color:'#f0cf70'})
  for(const i of [1,3,5])await call('draw.set_pixel',{assetId,layerId,frame:i,x:i+2,y:6,color:'#558866'})
  await call('timeline.cel',{assetId,layerId,index:1,op:'link',from:5})
  if(mode==='linked')await call('timeline.cel',{assetId,layerId,index:4,op:'link',from:0})
  for(let i=0;i<6;i++)await call('timeline.keyframe',{assetId,layerId,index:i,x:i%3,y:i%2,opacity:(10-i)/10})
  const {rig}=await call('rig.bind',{assetId,layerIds:[otherLayer],name:'Independent pose',pivot:[10,10]})
  for(let i=0;i<6;i++)await call('rig.pose',{assetId,rigId:rig.id,start:i,end:i,startAngle:6*i,endAngle:6*i})
  await call('timeline.clip',{assetId,tag:'Reuse',direction:'down',loop:true})
  return {assetId,layerId,otherLayer}
}
