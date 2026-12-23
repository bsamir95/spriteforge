import {studio} from '../../sdk.js'
import {decode} from '../../core/raster.js'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const fixtures=new URL('../../sample/reconstruction-holdouts/',import.meta.url)
const reviewed=new URL('reviewed/',fixtures)
const output=resolve(process.argv[2]||'reconstruction-review-output');mkdirSync(output,{recursive:true})
const dir=pathToFileURL(output+'/')
const get=n=>{if(n==='frozen-sources.json')return readFileSync(new URL('sources.json',fixtures));for(const source of [dir,fixtures,reviewed]){const u=new URL(n,source);if(existsSync(u))return readFileSync(u)}throw Error('Missing evidence: '+n)}
const put=(n,b)=>writeFileSync(new URL(n,dir),b)
const manifest=JSON.parse(get('frozen-sources.json'))[0],orig=decode(get('fountain.png')),mask=decode(get('fountain-stone-mask.png'))
const palette=['#342a32','#503c42','#694936','#896047','#b47b52','#d9a36a','#eac58a','#51505b','#6b6870','#8a8580','#ada49a','#d1c5b0','#28483d','#3e6548','#58804d','#79a15a','#a9bc72','#633e49','#94534d','#bd7459','#de9b70','#31535a','#47777c','#70a2a0','#a4c7b8','#b18b52','#e0b969','#f1d79a']
const ramp=['#51505b','#6b6870','#8a8580','#ada49a']
const swatches=[...new Set(Array.from({length:orig.w*orig.h},(_,i)=>mask.data[i*4+3]?'#'+orig.data.subarray(i*4,i*4+3).toString('hex'):null).filter(Boolean))]
const app=studio({database:':memory:'}),call=(t,a={})=>app.call(t,a)
function measures(im){
 const {w,h}=im,has=(x,y)=>x>=0&&y>=0&&x<w&&y<h&&mask.data[(y*w+x)*4+3]>0
 const rgb=(x,y)=>im.data.readUIntBE((y*w+x)*4,3)
 let isolated4=0,isolated8=0,edges=0,transitions=0,strictCheckerboards=0
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(has(x,y)){
 const c=rgb(x,y),d4=[[1,0],[-1,0],[0,1],[0,-1]],d8=[...d4,[1,1],[1,-1],[-1,1],[-1,-1]]
 if(!d4.some(([dx,dy])=>has(x+dx,y+dy)&&rgb(x+dx,y+dy)===c))isolated4++
 if(!d8.some(([dx,dy])=>has(x+dx,y+dy)&&rgb(x+dx,y+dy)===c))isolated8++
 for(const [dx,dy] of [[1,0],[0,1]])if(has(x+dx,y+dy)){edges++;if(rgb(x+dx,y+dy)!==c)transitions++}
 if(has(x+1,y)&&has(x,y+1)&&has(x+1,y+1)&&rgb(x+1,y+1)===c&&rgb(x+1,y)===rgb(x,y+1)&&rgb(x+1,y)!==c)strictCheckerboards++
 }
 return {isolated4,isolated8,edges,transitions,transitionFraction:transitions/edges,strictCheckerboards}
}
try{
 const r=await call('image.import',{name:'Reference fountain',png:get('fountain.png').toString('base64'),provenance:manifest.sourceURL,license:manifest.license}),a=r.result.asset
 const base=(await call('render.preview',{assetId:a.id})).result.data
 await call('style.update',{patch:{palette,materials:{stone:ramp},locked:true}})
 await call('selection.create_mask',{assetId:a.id,mode:'rectangle',x:0,y:0,width:a.width,height:a.height})
 const q=await call('selection.keep_colors_preview',{assetId:a.id,layerId:a.layers[0].id,colors:swatches})
 assert.equal(q.result.matched,318);assert.deepEqual(decode(Buffer.from(q.result.data,'base64')).data,mask.data)
 const sel=await call('selection.keep_colors',{assetId:a.id,layerId:a.layers[0].id,colors:swatches})
 const splitArgs={assetId:a.id,layerId:a.layers[0].id,name:'Reviewed masonry',expectedVersion:sel.version}
 const prev=await call('reference_component.preview',splitArgs),p=prev.result
 assert.equal(p.metrics.selectedPixels,318)
 const sep=await call('reference_component.apply',{...splitArgs,fingerprint:p.fingerprint}),copy=sep.result.assetId
 assert.equal((await call('render.preview',{assetId:copy})).result.data,base)
 const args={assetId:copy,parts:[{layerId:sep.result.layerId,projectMaterial:'stone'}],expectedVersion:sep.version}
 const style=await call('reference_style.adapt_preview',args),m=style.result
 const after=decode(Buffer.from(m.after,'base64'))
 let changed=0
 for(let i=0;i<after.data.length;i+=4){
 assert.equal(after.data[i+3],orig.data[i+3])
 if(!orig.data.subarray(i,i+4).equals(after.data.subarray(i,i+4))){assert.ok(mask.data[i+3]);changed++}
 }
 assert.equal(changed,m.changedPixels)
 assert.equal((await call('render.preview',{assetId:a.id})).result.data,base)
 assert.equal((await call('render.preview',{assetId:copy})).result.data,base)
 put('fountain-four-tone.png',Buffer.from(m.after,'base64'))
 put('fountain-four-tone-change-mask.png',Buffer.from(m.changedMask,'base64'))
 const zip=(await call('editable_asset.export',{assetId:copy})).result.data;put('fountain-role-reviewed.sfasset.zip',Buffer.from(zip,'base64'));assert.equal((await call('editable_asset.preview',{data:zip})).result.data,base)
 const {before,after:_,changedMask,...meta}=m
 const evidence={swatches,selectedPixels:318,protectedOpaque:345,sourceExact:true,roleMaskExact:true,alphaExact:true,changedOutside:0,originalTexture:measures(orig),fourToneTexture:measures(after),meta}
 put('fountain-baseline-metrics.json',JSON.stringify(evidence,null,2));console.log(JSON.stringify(evidence,null,2))
}finally{app.close()}
