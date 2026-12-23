import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {studio} from '../sdk.js'
import {decode,png,resize} from '../core/raster.js'
import {palette} from './fixtures/native-market-stall-art.js'
const input=process.argv[2],out=resolve(process.argv[3]??'output/market-course-ab')
assert.ok(input,'Supply native market project from check-native-market-stall')
mkdirSync(out,{recursive:true})
const s=studio({database:':memory:'})
try{
 const projectId=(await s.call('project.import_file',{data:readFileSync(input).toString('base64')})).result.id
 const call=async(tool,args={})=>(await s.call(tool,{projectId,...args})).result
 const authored=(await call('workspace.inspect')).assets.find(a=>a.name==='Morning Harvest Market Stall')
 assert.ok(authored)
 const original=(await call('render.preview',{assetId:authored.id})).data
 const clone=(await call('asset.duplicate',{assetId:authored.id})).asset
 const layerId=clone.layers.find(l=>l.name==='Wooden counter and side panel').id
 const assetId=clone.id
 // Deliberately flatten only the front panel IN THE DUPLICATE. This creates
 // a known plain surface, not an edit to the approved original artwork.
 await call('draw.stroke',{assetId,layerId,kind:'rectangle',filled:true,color:palette.W1,points:[[15,53],[58,63]]})
 const before=(await call('render.preview',{assetId})).data
 await call('selection.create_mask',{assetId,mode:'rectangle',x:15,y:53,width:44,height:11})
 const changed=await call('draw.material_courses',{assetId,layerId,baseColors:[palette.W1],joint:palette.W0,highlight:palette.W2,axis:'vertical',course:10,length:64,phaseX:15,phaseY:53,jointJitter:0,seed:71,light:'upper-left'})
 const after=(await call('render.preview',{assetId})).data
 const a=decode(Buffer.from(before,'base64')),b=decode(Buffer.from(after,'base64'))
 let visibleChanges=0
 for(let i=0;i<a.w*a.h;i++){
  const x=i%a.w,y=Math.floor(i/a.w),at=i*4
  if(!a.data.subarray(at,at+4).equals(b.data.subarray(at,at+4))){
   visibleChanges++;assert.ok(x>=15&&x<=58&&y>=53&&y<=63)
  }
 }
 assert.ok(visibleChanges>0);assert.equal((await call('render.preview',{assetId:authored.id})).data,original)
 await call('history.undo')
 assert.equal((await call('render.preview',{assetId})).data,before)
 for(const [name,data] of [['authored',original],['plain',before],['courses',after]]){
  const image=Buffer.from(data,'base64'),im=decode(image)
  writeFileSync(join(out,name+'.png'),image);writeFileSync(join(out,name+'-3x.png'),png(resize(im,im.w*3,im.h*3)))
 }
 console.log('Market front material course A/B native proof',JSON.stringify({visibleChanges,joints:changed.jointPixels,highlights:changed.highlightPixels,originalPreserved:true,undo:true}))
}finally{await s.close()}
