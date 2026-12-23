import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {studio} from '../sdk.js'
import {decode,png,resize} from '../core/raster.js'
import {palette} from './fixtures/native-rock-props-art.js'
const input=process.argv[2],out=resolve(process.argv[3]??'output/rock-facet-ab')
assert.ok(input,'Supply native rock project from check-native-rock-props')
mkdirSync(out,{recursive:true})
const s=studio({database:':memory:'})
const cases=[
 {key:'slate',name:'Split Slate Strata Cluster',layer:'Front leaning left slate',base:'K2',ramp:['K0','K1','K2','K3','K4'],points:[[8,41],[7,29],[8,24],[12,22],[11,18],[14,15],[19,20],[23,18],[26,26],[27,40],[22,44],[15,44]],rect:{x:7,y:15,width:21,height:30}},
 {key:'sandstone',name:'Weathered Sandstone Shelf',layer:'Broad main sandstone outcrop',base:'K3',ramp:['W0','K1','W2','K3','K4'],points:[[12,21],[15,17],[20,15],[22,11],[25,10],[31,9],[34,11],[38,10],[43,13],[47,13],[49,16],[46,20],[37,22],[24,23],[17,22]],rect:{x:12,y:9,width:38,height:15}}
]
try{
 const projectId=(await s.call('project.import_file',{data:readFileSync(input).toString('base64')})).result.id
 const call=async(tool,args={})=>(await s.call(tool,{projectId,...args})).result
 for(const c of cases){
  const authored=(await call('workspace.inspect')).assets.find(a=>a.name===c.name)
  assert.ok(authored)
  const original=(await call('render.preview',{assetId:authored.id})).data
  const clone=(await call('asset.duplicate',{assetId:authored.id})).asset,assetId=clone.id
  const layerId=clone.layers.find(l=>l.name===c.layer).id
  // Flatten a single known visible plane in a disposable duplicate, not
  // the hand-authored asset. All other layers stay in place.
  await call('draw.stroke',{assetId,layerId,kind:'polygon',filled:true,color:palette[c.base],points:c.points})
  const before=(await call('render.preview',{assetId})).data
  await call('selection.create_mask',{assetId,mode:'rectangle',...c.rect})
  const changed=await call('draw.stone_facets',{assetId,layerId,baseColors:[palette[c.base]],ramp:c.ramp.map(k=>palette[k]),scale:16,seed:45,light:'upper-left',fractures:1})
  const after=(await call('render.preview',{assetId})).data
  const a=decode(Buffer.from(before,'base64')),b=decode(Buffer.from(after,'base64'))
  let visibleChanges=0
  for(let i=0;i<a.w*a.h;i++){
   const x=i%a.w,y=Math.floor(i/a.w),at=i*4
   assert.equal(a.data[at+3],b.data[at+3])
   if(!a.data.subarray(at,at+4).equals(b.data.subarray(at,at+4))){
    visibleChanges++;assert.ok(x>=c.rect.x&&x<c.rect.x+c.rect.width&&y>=c.rect.y&&y<c.rect.y+c.rect.height)
   }
  }
  assert.ok(visibleChanges>0);assert.equal((await call('render.preview',{assetId:authored.id})).data,original)
  await call('history.undo');assert.equal((await call('render.preview',{assetId})).data,before)
  for(const [name,data] of [['authored',original],['plain',before],['facets',after]]){
   const image=Buffer.from(data,'base64'),im=decode(image)
   writeFileSync(join(out,c.key+'-'+name+'.png'),image);writeFileSync(join(out,c.key+'-'+name+'-3x.png'),png(resize(im,im.w*3,im.h*3)))
  }
  const {changedPixels,facetPixels,fracturePixels,protectedPixels,contourPixels,facets}=changed
  const evidence={visibleChanges,changedPixels,facetPixels,fracturePixels,protectedPixels,contourPixels,facets,originalPreserved:true,undo:true}
  writeFileSync(join(out,c.key+'-facet-proof.json'),JSON.stringify(evidence,null,2))
  console.log(c.key,'native facet A/B PASS',JSON.stringify(evidence))
 }
}finally{await s.close()}
