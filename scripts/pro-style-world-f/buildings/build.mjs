import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {studio} from '../../../sdk.js'
import {bitmap,decode,png,resize,blit,hex} from '../../../core/raster.js'
import {digest} from '../../../core/store.js'
import {recipes} from './recipes.mjs'
const out=resolve(process.argv[2]??'sample/pro-style-world-f/buildings')
mkdirSync(out,{recursive:true})
const profilePath='sample/pro-style-world-f/style-profile.json',profile=JSON.parse(readFileSync(profilePath)).style
const app=studio({database:':memory:'}),save=(name,data)=>writeFileSync(join(out,name),data)
const decoded=d=>decode(Buffer.from(d,'base64')),sha=b=>digest(b.data)
const report=[]
try{
 const projectId=(await app.call('project.create',{name:'Misli Meşə · native woodland structures'})).result.id
 const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
 const read=async(id,layerId)=>decoded((await go('render.preview',{assetId:id,...(layerId?{layerId}:{})})).data)
 await go('style.update',{patch:profile})
 const actual=(await go('style.get')).style
 for(const k of Object.keys(profile)) assert.deepEqual(actual[k],profile[k],k)
 for(const r of recipes){
  const a=await go('asset.create',{name:r.name,category:'Buildings',width:r.width,height:r.height})
  const layers=[],body=bitmap(r.width,r.height)
  for(const [i,l] of r.layers.entries()){
   const id=i===0?a.asset.layers[0].id:(await go('layer.create',{assetId:a.assetId,name:l.key})).layerId
   await go('layer.update',{assetId:a.assetId,layerId:id,patch:{name:l.key,opacity:l.opacity}})
   for(let s=0;s<l.strokes.length;s+=100)await go('workflow.batch',{steps:l.strokes.slice(s,s+100).map(stroke=>({tool:'draw.stroke',args:{assetId:a.assetId,layerId:id,...stroke}}))})
   const im=await read(a.assetId,id)
   const allowedColors=[...new Set(l.strokes.map(s=>s.color))].sort()
   for(let j=0;j<im.data.length;j+=4)if(im.data[j+3])assert.ok(allowedColors.includes(hex(im.data.subarray(j,j+4))),l.key+' has unauthored color')
   layers.push({id,name:l.key,sha256:sha(im),strokes:l.strokes.length,allowedColors})
   if(i>=2)blit(body,im)
  }
  const anchor=[r.anchor[0]/r.width,r.anchor[1]/r.height]
  await go('asset.update',{assetId:a.assetId,patch:{anchor,pivot:anchor,collision:r.collision,tileSize:32,worldScale:32,pixelScale:1,perspective:profile.perspective,description:'Original native woodland construction, separately editable masonry, roof, joinery and authored ground shadow.',tags:[r.id,'pro-style-world-f']}})
  const b=await read(a.assetId),palette=new Set();let partial=0,visible=0
  for(let i=0;i<b.data.length;i+=4)if(b.data[i+3]){
   const c=hex(b.data.subarray(i,i+4)); assert.ok(profile.palette.includes(c),'not style palette: '+c);palette.add(c);visible++
   if(b.data[i+3]!==255){assert.equal(body.data[i+3],0);partial++}
   else if(body.data[i+3])assert.equal(b.data.readUInt32BE(i),body.data.readUInt32BE(i))
  }
  assert.ok(partial>0)
  const arch=await go('editable_asset.export',{assetId:a.assetId});save(r.id+'.sfasset.zip',Buffer.from(arch.data,'base64'))
  assert.deepEqual(decoded((await go('editable_asset.preview',{data:arch.data})).data),b)
  save(r.id+'.png',png(b))
  report.push({slug:r.id,assetId:a.assetId,width:r.width,height:r.height,anchor:r.anchor,collision:r.collision,worldFootprint:{dx:r.collision.x-r.anchor[0],dy:r.collision.y-r.anchor[1],width:r.collision.width,height:r.collision.height},door:r.door,rgbaSha256:sha(b),layers,visible,partialShadowPixels:partial,palette:[...palette].sort()})
 }
 const archive=await go('project.export_file',{assetIds:report.map(r=>r.assetId)})
 const bytes=Buffer.from(archive.data,'base64');save('misli-woodland-buildings.spriteforge',bytes)
 const reopened=(await go('project.import_file',{data:archive.data})).id
 for(const r of report){
  const get=async(layerId)=>decoded((await app.call('render.preview',{projectId:reopened,assetId:r.assetId,...layerId?{layerId}:{}})).result.data)
  assert.equal(sha(await get()),r.rgbaSha256)
  for(const l of r.layers)assert.equal(sha(await get(l.id)),l.sha256)
  const a=(await app.call('asset.inspect',{projectId:reopened,assetId:r.assetId})).result.asset
  assert.deepEqual(a.anchor,[r.anchor[0]/r.width,r.anchor[1]/r.height]);assert.deepEqual(a.collision,r.collision)
 }
 const board=bitmap(430,150)
 for(let i=0;i<board.data.length;i+=4)board.data.set([103,128,74,255],i)
 for(const [i,r] of report.entries())blit(board,decode(readFileSync(join(out,r.slug+'.png'))),[64,220,360][i]-r.anchor[0],130-r.anchor[1])
 const person=decode(readFileSync('sample/human-native-visual-master/proof/compact-down.png'))
 // A neutral comparator silhouette uses existing native human dimensions;
 // never raster-scale a character to shrink the door discrepancy.
 blit(board,person,108,105);blit(board,person,276,105);blit(board,person,390,105)
 save('board-native.png',png(board));save('board-2x.png',png(resize(board,860,300)))
 save('manifest.json',JSON.stringify({scope:'Original native authored structures; fixed artistic shadow, not dynamic light; comparator character prior profile (scale only).',profilePath,profileSha256:digest(readFileSync(profilePath)),profile,artifactSha256:digest(bytes),report,reopenExact:true},null,2)+'\n')
 console.log(JSON.stringify(report.map(r=>({slug:r.slug,size:[r.width,r.height],layers:r.layers.length,strokes:r.layers.reduce((n,l)=>n+l.strokes,0),colors:r.palette.length,visible:r.visible,partialShadowPixels:r.partialShadowPixels,rgbaSha256:r.rgbaSha256}))))
}finally{await app.close()}
