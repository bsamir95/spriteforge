import {studio} from '../../sdk.js'
import {decode} from '../../core/raster.js'
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const fixtures=new URL('../../sample/guided-shape-reconstruction/arch/',import.meta.url)
const output=resolve(process.argv[2]||'guided-shape-output');mkdirSync(output,{recursive:true})
const dir=pathToFileURL(output+'/')
const get=n=>{for(const source of [dir,fixtures]){const u=new URL(n,source);if(existsSync(u))return readFileSync(u)}throw Error('Missing evidence: '+n)}
const put=(n,b)=>writeFileSync(new URL(n,dir),b)
const m=JSON.parse(get('frozen-shape-source.json')),mask=decode(get('arch-target-mask.png')),groundTruth=decode(get('arch-intact.png'))
const app=studio({database:':memory:'}),call=(t,a={})=>app.call(t,a)
try{
 const imp=await call('image.import',{name:'Controlled damaged DCSS arch',png:get('arch-damaged.png').toString('base64'),provenance:m.sourceURL,license:m.license}),a=imp.result.asset
 const source=(await call('render.preview',{assetId:a.id})).result.data,damaged=decode(Buffer.from(source,'base64'))
 const d=await call('asset.duplicate',{assetId:a.id,name:'Reviewed translated contour repair'}),id=d.result.assetId
 const layer=d.result.asset.layers[0].id
 let first=true
 // Save explicit non-target as named protection; includes transparency and asymmetric lintel.
 for(const [x,y,x1,y1] of m.damageRectsXYXYExclusive){
  await call('selection.create_mask',{assetId:id,mode:'rectangle',combine:first?'replace':'add',x,y,width:x1-x,height:y1-y});first=false
 }
 await call('selection.create_mask',{assetId:id,mode:'invert'})
 const pr=await call('protected_regions.save',{assetId:id,name:'Do not alter outside repair target'})
 await call('selection.create_mask',{assetId:id,mode:'clear'})
 const v=(await call('workspace.inspect')).version
 const build=offset=>[...m.damageRectsXYXYExclusive.map(([x,y,x1,y1],i)=>({tool:'selection.create_mask',args:{assetId:id,mode:'rectangle',combine:i?'add':'replace',x:x-m.donorTransform.translateX,y,width:x1-x,height:y1-y}})),
 {tool:'selection.transform',args:{assetId:id,layerId:layer,mode:'copy',x:offset,y:0}},
 {tool:'selection.create_mask',args:{assetId:id,mode:'clear'}}]
 function metrics(data){
  const after=decode(Buffer.from(data,'base64'));let changed=0,changedOutside=0,alphaMismatch=0,visibleRGBAMismatch=0,rawMismatch=0,restoredOpaque=0,hiddenOnly=0
  for(let i=0;i<after.data.length;i+=4){
   const p=after.data.subarray(i,i+4),before=damaged.data.subarray(i,i+4),truth=groundTruth.data.subarray(i,i+4)
   if(!p.equals(before)){changed++;if(!mask.data[i+3])changedOutside++;if(!before[3]&&p[3])restoredOpaque++}
   if(p[3]!==truth[3])alphaMismatch++
   if(!p.equals(truth)){rawMismatch++;if(p[3]||truth[3])visibleRGBAMismatch++;else hiddenOnly++}
  }
  return {changed,changedOutside,alphaMismatch,visibleRGBAMismatch,rawMismatch,hiddenOnly,restoredOpaque}
 }
 const wrong=await call('workflow.preview',{steps:build(22),expectedVersion:v}),wrongM=metrics(wrong.result.data)
 put('arch-existing-wrong-offset.png',Buffer.from(wrong.result.data,'base64'))
 assert.ok(wrongM.changedOutside>0);assert.equal((await call('render.preview',{assetId:id})).result.data,source)
 const steps=build(23),p=await call('workflow.preview',{steps,expectedVersion:v}),correct=metrics(p.result.data)
 assert.equal(correct.changedOutside,0);assert.equal(correct.restoredOpaque,70);assert.equal(correct.visibleRGBAMismatch,0);assert.equal(correct.alphaMismatch,0)
 assert.ok(p.result.reviewToken,p.result.validation.errors.join(';'))
 assert.equal((await call('render.preview',{assetId:id})).result.data,source)
 const done=await call('workflow.batch',{steps,reviewToken:p.result.reviewToken,expectedVersion:v})
 const final=(await call('render.preview',{assetId:id})).result.data
 assert.equal(final,p.result.data);assert.equal((await call('render.preview',{assetId:a.id})).result.data,source)
 put('arch-existing-repaired.png',Buffer.from(final,'base64'))
 const zip=(await call('editable_asset.export',{assetId:id})).result.data;assert.equal((await call('editable_asset.preview',{data:zip})).result.data,final);put('arch-existing-repaired.sfasset.zip',Buffer.from(zip,'base64'))
 await call('history.undo');assert.equal((await call('render.preview',{assetId:id})).result.data,source)
 put('arch-existing-metrics.json',JSON.stringify({correct,wrongOffset:{offset:22,...wrongM,previewAllowed:true,committed:false,reviewTokenIssued:!!wrong.result.reviewToken},sourceExact:true,previewReadOnly:true,undoExact:true,archiveExact:true,guardName:'Do not alter outside repair target',guardPixels:pr.result.regions[0].pixels,workflowQA:p.result.validation,steps},null,2))
 console.log('correct',correct,'wrong',wrongM,'wrong review token',!!wrong.result.reviewToken,'guard',pr.result.regions)
}finally{app.close()}
