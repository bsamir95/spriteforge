import {studio} from '../../sdk.js'
import {decode,png,resize,bitmap,blit} from '../../core/raster.js'
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const dir=new URL('./',import.meta.url),put=(n,b)=>writeFileSync(new URL(n,dir),b),app=studio({database:':memory:'}),call=app.call.bind(app),meta=[]
try{
 await call('style.update',{patch:{locked:false}})
 for(const q of [
  {name:'misc-box-right',path:'../reference-multiface/external/misc_box-canonical.png',source:[[19,13],[25,7],[19,27]],output:{width:6,height:14},review:'Visible side slab, conservative excludes final black vertical pixel edge. Dithered side shading, verify details.'},
  {name:'misc-box-top',path:'../reference-multiface/external/misc_box-canonical.png',source:[[5,13],[19,13],[11,7]],output:{width:14,height:6},review:'Top visible planar surface only, excludes black outer rim and other faces.'},
  {name:'altar-upper-face',path:'altar-generic.png',source:[[11,5],[21,5],[11,14]],output:{width:10,height:9},review:'Interior of frontal grey slab only; no candle, gold or lower stepped geometry. Axis-aligned control.'}
 ]){
  const a=(await call('image.import',{name:q.name,png:readFileSync(new URL(q.path,dir)).toString('base64')})).result.asset,before=(await call('render.preview',{assetId:a.id})).result.data
  const arg={assetId:a.id,layerId:a.layers[0].id,planar:true,source:q.source,output:q.output,expectedVersion:(await call('workspace.inspect')).version,name:q.name+' rectified'}
  try{const p=(await call('reference_rectify.preview',arg)).result;assert.equal((await call('workspace.inspect')).version,arg.expectedVersion);const s=await call('reference_rectify.apply',{...arg,approved:true,fingerprint:p.fingerprint});assert.equal(before,(await call('render.preview',{assetId:a.id})).result.data);assert.equal((await call('render.preview',{assetId:s.result.assetId})).result.data,p.after)
   for(const key of ['after','sourceMask','lostMask'])put(q.name+'-'+key+'.png',Buffer.from(p[key],'base64'))
   const src=decode(Buffer.from(before,'base64')),after=decode(Buffer.from(p.after,'base64')),mask=decode(Buffer.from(p.sourceMask,'base64'));for(let i=0;i<src.data.length;i+=4)if(mask.data[i+3]){src.data[i]=Math.round(src.data[i]*.4+61*.6);src.data[i+1]=Math.round(src.data[i+1]*.4+225*.6);src.data[i+2]=Math.round(src.data[i+2]*.4+192*.6)}
   const board=bitmap(src.w+after.w+8,Math.max(src.h,after.h));blit(board,src,0,0);blit(board,after,src.w+8,0);put(q.name+'-review-1x.png',png(board));put(q.name+'-review-4x.png',png(resize(board,board.w*4,board.h*4)));meta.push({...q,metrics:p.metrics,sourceUnchanged:true})
  }catch(e){meta.push({...q,error:e.message})}
 }
 put('rectify-proof.json',JSON.stringify(meta,null,2));console.log(meta.map(q=>({name:q.name,m:q.metrics,e:q.error})))
}finally{app.close()}
