import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {studio} from '../../sdk.js'
import {PNG} from 'pngjs'
const path='sample/native-region-volume-pro/contour-geometry',app=studio({database:':memory:'})
const source=readFileSync('sample/blank-asset-benchmark/botany/dead.sfasset.zip')
const alpha=b=>PNG.sync.read(b)
const sha=b=>createHash('sha256').update(b).digest('hex')
try{
 const data=source.toString('base64'),pv=await app.call('editable_asset.preview',{data})
 const assetId=(await app.call('editable_asset.restore',{data,expectedVersion:pv.version,fingerprint:pv.result.fingerprint})).result.assetId
 const a=(await app.call('asset.inspect',{assetId})).result.asset,l=a.layers.find(l=>l.name==='Light-side clusters and bark details')
 await app.call('selection.create_mask',{assetId,mode:'rectangle',x:46,y:13,width:1,height:3})
 const req={assetId,layerId:l.id,axis:'x',seam:46,amount:1,anchor:'center'},p=await app.call('component_reshape.preview',req)
 const copy=(await app.call('component_reshape.apply',{...req,expectedVersion:p.version,fingerprint:p.result.fingerprint})).result.assetId
 const exported=(await app.call('editable_asset.export',{assetId:copy})).result
 const before=Buffer.from(p.result.before,'base64'),after=Buffer.from(p.result.after,'base64')
 assert.equal((await app.call('render.preview',{assetId:copy})).result.data,p.result.after)
 const b=alpha(before),c=alpha(after)
 const changes=[]
 for(let y=0;y<b.height;y++)for(let x=0;x<b.width;x++){
  const n=(y*b.width+x)*4,old=b.data.subarray(n,n+4),next=c.data.subarray(n,n+4)
  if(old.compare(next)!==0)changes.push([x,y])
 }
 assert.equal(changes.length,6)
 mkdirSync(path,{recursive:true});writeFileSync(path+'/before.png',before);writeFileSync(path+'/after.png',after)
 writeFileSync(path+'/variant.sfasset.zip',Buffer.from(exported.data,'base64'))
 for(const scale of [1,4]){
  const w=(b.width*2+12)*scale,h=b.height*scale,board=new PNG({width:w,height:h})
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
   const u=Math.floor(x/scale),v=Math.floor(y/scale),im=u<b.width?b:u>=b.width+12?c:null,s=u>=b.width+12?u-b.width-12:u
   const n=(v*b.width+s)*4,i=(y*w+x)*4
   if(im&&im.data[n+3]===255)board.data.set(im.data.subarray(n,n+4),i)
   else board.data.set((u+v)%2?[31,38,45,255]:[33,40,47,255],i)
  }
  writeFileSync(path+'/before-after-'+scale+'x.png',PNG.sync.write(board))
 }
 writeFileSync(path+'/proof.json',JSON.stringify({source:'sample/blank-asset-benchmark/botany/dead.sfasset.zip',sourceSha256:sha(source),beforeSha256:sha(before),afterSha256:sha(after),width:b.width,height:b.height,selected:{x:46,y:13,w:1,h:3},metrics:p.result.metrics,changes,scope:'Explicitly selected local stripe thickening, not independent artistic improvement or semantic inference'},null,2)+'\n')
}finally{app.close()}
