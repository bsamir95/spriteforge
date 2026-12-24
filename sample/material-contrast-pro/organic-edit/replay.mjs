import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {studio} from '../../../sdk.js'
import {decode,png,resize,bitmap,blit,color} from '../../../core/raster.js'
const out=new URL('./',import.meta.url),put=(n,b)=>writeFileSync(new URL(n,out),b)
const app=studio({database:':memory:'})
const call=async(tool,args={})=>{const r=await app.call(tool,args);assert.ok(r.ok,r.error?.message);return r.result}
const palette=['#342a32','#503c42','#51505b','#6b6870','#8a8580','#ada49a','#d1c5b0','#28483d','#3e6548','#58804d']
const dark='#342a32',shade='#51505b',mid='#6b6870',lit='#8a8580',high='#ada49a'
try{
 await call('style.update',{patch:{locked:true,palette}})
 const archive=readFileSync(new URL('../../nature-pro/rock.sfasset.zip',out)).toString('base64')
 const restore=async()=>{const q=await app.call('editable_asset.preview',{data:archive});assert.ok(q.ok,q.error?.message);return (await call('editable_asset.restore',{data:archive,fingerprint:q.result.fingerprint,expectedVersion:q.version})).asset}
 const source=await restore(),edit=await restore(),assetId=edit.id,sourceId=source.id
 const render=async(a=assetId,l)=> (await call('render.preview',{assetId:a,...(l?{layerId:l}:{})})).data
 const original=await render(sourceId),before=await render();assert.equal(before,original)
 const layerProof=new Map(await Promise.all(edit.layers.map(async l=>[l.id,await render(assetId,l.id)])))
 const pts=[[17,5],[22,2],[27,2],[29,3],[32,3],[33,5],[35,6],[35,9],[37,12],[34,14],[30,13],[25,11],[22,9],[17,8]]
 const contour={assetId,name:'Artist drawn fractured shoulder',contours:[{start:pts[0],segments:pts.slice(1).map(to=>({kind:'line',to})),closed:true}],fill:dark}
 const v=(await app.call('workspace.inspect')).version, p=await app.call('native_contour.preview',{...contour,expectedVersion:v})
 assert.ok(p.ok,p.error?.message);assert.equal(await render(),before)
 const result=await call('native_contour.apply',{...contour,expectedVersion:v,fingerprint:p.result.fingerprint})
 const outlineId=result.layerId;assert.equal(await render(),p.result.data)
 const afterOutline=await render();await call('history.undo');assert.equal(await render(),before);await call('history.redo');assert.equal(await render(),afterOutline)
 const facetId=(await call('layer.create',{assetId,name:'Shoulder · native facets and fracture'})).layerId
 const poly=(c,points)=>({kind:'polygon',filled:true,color:c,points}),line=(c,...points)=>({kind:'pencil',color:c,points})
 const strokes=[
   poly(mid,[[19,5],[23,3],[27,3],[29,4],[31,4],[32,6],[34,7],[34,9],[36,12],[33,13],[29,12],[25,10],[22,8],[19,7]]),
   poly(lit,[[19,5],[23,3],[27,3],[29,4],[31,4],[32,6],[30,7],[26,6],[24,7],[22,7]]),
   poly(high,[[21,5],[24,4],[27,4],[28,5],[25,5],[23,6]]),
   poly(shade,[[30,7],[32,6],[34,7],[34,9],[36,12],[33,13],[30,12],[29,10]]),
   line(shade,[24,7],[26,7],[27,8],[29,8],[30,9]),
   line(lit,[22,8],[24,8],[25,9],[27,9]),
   line(mid,[31,9],[33,10],[34,11]),
   // Soften the seam into the neighbouring native rock. Keep the outer
   // contour dark but replace its occluded inner rim with nearby tones.
   line(high,[17,7],[18,7],[19,7]),
   line(high,[17,8],[18,8],[19,8]),
   line(lit,[20,8],[21,8],[22,8]),
   line(lit,[22,9],[23,9],[24,9]),
   line(mid,[24,10],[25,10],[26,10]),
   line(mid,[25,11],[26,11],[27,11]),
   line(mid,[28,12],[29,12],[30,12]),
   line(mid,[30,13],[31,13],[32,13]),
 ]
 await call('workflow.batch',{steps:strokes.map(o=>({tool:'draw.stroke',args:{assetId,layerId:facetId,...o}}))})
 const final=await render(),a=decode(Buffer.from(before,'base64')),b=decode(Buffer.from(final,'base64'))
 const mask=decode(Buffer.from(p.result.layerData,'base64'));let changed=0,newOpaque=0,unchanged=0,outside=0,transparent=0
 for(let i=0;i<a.data.length;i+=4){
  if(a.data.readUInt32BE(i)!==b.data.readUInt32BE(i)){changed++;if(!mask.data[i+3])outside++;if(!a.data[i+3]&&b.data[i+3])newOpaque++}
  else if(a.data[i+3])unchanged++
  if(!b.data[i+3])transparent++
 }
 assert.equal(outside,0);assert.ok(newOpaque>0);assert.ok(transparent>0);assert.equal(await render(sourceId),original)
 for(const [l,data] of layerProof)assert.equal(await render(assetId,l),data)
 const check=(await call('native_contour.inspect',{assetId,layerId:outlineId}));assert.ok(check.editable)
 await call('history.undo');assert.equal(await render(),afterOutline);await call('history.redo');assert.equal(await render(),final)
 const editedArchive=await call('editable_asset.export',{assetId}),reopen=await app.call('editable_asset.preview',{data:editedArchive.data})
 const rr=await call('editable_asset.restore',{data:editedArchive.data,fingerprint:reopen.result.fingerprint,expectedVersion:reopen.version})
 assert.equal(await render(rr.assetId),final)
 assert.ok((await call('native_contour.inspect',{assetId:rr.assetId,layerId:outlineId})).editable)
 const meta=await call('asset.inspect',{assetId});for(const k of ['pivot','anchor','collision','width','height'])assert.deepEqual(meta.asset[k],source[k])
 put('before.png',Buffer.from(before,'base64'));put('after.png',Buffer.from(final,'base64'));put('contour-mask.png',Buffer.from(p.result.layerData,'base64'));put('after.sfasset.zip',Buffer.from(editedArchive.data,'base64'))
 const board=bitmap(88,34);board.data.fill(Buffer.from(color('#526a45')));blit(board,a,2,1);blit(board,b,46,1)
 put('review-1x.png',png(board));put('review-4x.png',png(resize(board,352,136)))
 put('proof.json',JSON.stringify({changed,newOpaque,unchangedOpaque:unchanged,outside,transparent,sourceUnchanged:true,originalLayersUnchanged:true,profilePalette:palette,relativeEdit:'native contour and fifteen explicit hand-authored native strokes, no inferred reconstruction',undoRedo:true,portableReopen:true,geometryMetadataUnchanged:true,assetId,outlineId},null,2)+'\n')
 console.log({changed,newOpaque,unchanged,outside})
}finally{app.close()}
