// Hand-authored material masks on two existing native editable assets. All edits
// are actual SpriteForge draw.pixel_runs on independent transparent overlay layers.
// Pixel masks constrain strokes to existing opaque material planes. No external art.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve,dirname,join} from 'node:path'
import {fileURLToPath} from 'node:url'
import {PNG} from 'pngjs'
import {studio} from '../../sdk.js'
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..')
const source=join(root,'sample/scene-editable-closure-pro/evidence/field-selected.spriteforge')
const sha=b=>createHash('sha256').update(b).digest('hex')
const poly=(color,allowed,points)=>({color,allowed,points})
const teal=['47777c','70a2a0'], linen=['d9a36a','eac58a','f1d79a','b18b52','b47b52']
const timber=['694936','896047','b47b52','d9a36a']
const stone=['51505b','6b6870','8a8580','ada49a','d1c5b0']
export const PROP_RECIPES=[
 {slug:'stall',id:'6465a6a2-1ae',name:'Harvest stall · weathered canvas and joinery',overlays:[
  {target:'Striped cloth canopy',name:'Canvas · tension folds and stitched hem',shapes:[
   // Irregular drape shadows cross the roof slope at different lengths.
   // The upper-left side stays lit, with each darker fold ending at the seam.
   poly('#47777C',teal,[[21,12],[24,12],[21,16],[18,20],[17,23],[15,24],[17,20],[19,16]]),
   poly('#31535A',teal,[[17,23],[19,22],[16,25],[13,25]]),
   poly('#D9A36A',linen,[[36,11],[39,11],[36,15],[32,21],[30,24],[27,25],[29,20],[33,15]]),
   poly('#B18B52',linen,[[33,20],[34,21],[31,25],[29,25]]),
   poly('#47777C',teal,[[41,15],[45,15],[43,17],[40,19],[39,23],[37,25],[35,25],[37,21],[39,18]]),
   poly('#31535A',teal,[[39,22],[41,22],[38,25],[36,25]]),
   poly('#D9A36A',linen,[[56,12],[59,12],[56,16],[53,20],[50,23],[48,25],[46,25],[49,21],[51,17],[54,15]]),
   poly('#B18B52',linen,[[49,22],[52,20],[51,23],[49,25],[47,25]]),
   poly('#70A2A0',teal,[[63,10],[66,10],[63,14],[61,18],[58,20],[60,17],[61,13]]),
   poly('#47777C',teal,[[62,19],[63,19],[62,22],[60,25],[58,25]]),
   // Broad bent-cloth cast fold just above the front seam; break at each
   // actual stripe boundary while keeping the stripe colors identical.
   poly('#47777C',['70a2a0'],[[11,23],[17,21],[23,22],[27,23],[33,22],[38,21],[45,22],[51,23],[57,22],[62,21],[64,24],[52,24],[46,25],[37,24],[30,25],[23,24],[16,25],[11,25]]),
   poly('#D9A36A',['eac58a','f1d79a'],[[11,23],[17,21],[23,22],[27,23],[33,22],[38,21],[45,22],[51,23],[57,22],[62,21],[64,24],[52,24],[46,25],[37,24],[30,25],[23,24],[16,25],[11,25]]),
   // Canvas hanging skirt: three distinct creases, asymmetrical fabric corners.
   poly('#31535A',teal,[[17,29],[18,29],[18,32],[16,32]]),
   poly('#EAC58A',linen,[[22,27],[24,27],[25,29],[24,31],[22,30]]),
   poly('#B18B52',linen,[[25,29],[26,29],[26,31],[25,32],[24,31]]),
   poly('#70A2A0',teal,[[33,28],[34,28],[34,30],[33,31]]),
   poly('#31535A',teal,[[39,28],[40,28],[40,31],[38,32],[38,31]]),
   poly('#EAC58A',linen,[[45,27],[46,27],[46,30],[44,31],[44,29]]),
   poly('#B18B52',linen,[[51,30],[52,29],[52,32],[50,32]]),
   poly('#31535A',teal,[[60,30],[62,29],[62,32],[60,32]]),
   poly('#EAC58A',linen,[[65,28],[66,27],[67,27],[67,30],[66,31],[65,30]]),
  ]},
  {target:'Wooden counter and side panel',name:'Timber · fitted plank depth and grain',shapes:[
   // Quiet bevels and diagonal joints; sparse grain only on real wood.
   poly('#D9A36A',timber,[[15,54],[17,54],[17,55],[16,55],[16,59],[15,60]]),
   poly('#896047',timber,[[19,58],[20,57],[21,58],[20,60],[19,61],[19,59]]),
   poly('#694936',timber,[[28,56],[28,57],[28,59]]),
   poly('#B47B52',timber,[[33,54],[33,55],[33,57]]),
   poly('#896047',timber,[[38,58],[38,59],[38,60],[37,61]]),
   poly('#694936',timber,[[45,58],[46,57],[47,58],[46,61],[45,60]]),
   poly('#B47B52',timber,[[48,54],[50,54],[49,55],[49,58],[48,59]]),
   poly('#694936',timber,[[70,54],[70,56],[69,59],[69,61],[68,62],[68,59]]),
   poly('#B47B52',timber,[[65,52],[65,54],[64,56]]),
   poly('#896047',timber,[[17,65],[29,65],[27,66],[17,66]]),
   poly('#896047',timber,[[40,65],[46,65],[45,66],[39,66]]),
  ]},
 ]},
 {slug:'well',id:'d90ae8e5-e98',name:'Brookside well · hand-set stone and water depth',overlays:[
  {target:'Curved stone foundation',name:'Masonry · irregular curved courses',shapes:[
   // Each seam is offset to the neighboring stone; the right face is
   // weighted to the cool shadow side, not a rectangular brick grid.
   poly('#6B6870',stone,[[9,40],[12,39],[15,39],[17,40],[17,41],[14,41],[12,40],[10,41]]),
   poly('#51505B',stone,[[17,40],[18,40],[19,42],[19,44],[18,45],[18,42]]),
   poly('#8A8580',stone,[[19,39],[22,39],[25,40],[25,41],[21,40],[19,41]]),
   poly('#51505B',stone,[[27,39],[28,40],[28,43],[27,44],[27,41]]),
   poly('#6B6870',stone,[[29,40],[32,39],[34,39],[35,40],[34,41],[31,41],[29,42]]),
   poly('#51505B',stone,[[36,39],[36,43],[35,44],[34,44],[35,42],[35,40]]),
   poly('#51505B',stone,[[12,44],[15,43],[18,44],[21,44],[23,45],[26,45],[23,46],[20,46],[17,45],[14,45]]),
   poly('#51505B',stone,[[21,45],[22,45],[22,48],[21,49],[20,48],[21,47]]),
   poly('#ADA49A',stone,[[12,42],[14,42],[15,43],[13,43]]),
   poly('#ADA49A',stone,[[20,42],[22,42],[24,43],[21,43],[20,44]]),
   poly('#8A8580',stone,[[29,43],[32,42],[34,43],[32,44],[29,45]]),
   poly('#51505B',stone,[[27,46],[30,45],[34,45],[36,44],[36,45],[33,46],[29,47]]),
   poly('#8A8580',stone,[[24,47],[26,47],[27,48],[25,48],[24,49]]),
   poly('#6B6870',stone,[[28,48],[29,47],[30,48],[29,49]]),
   poly('#ADA49A',stone,[[15,46],[16,46],[18,47],[16,47]]),
   poly('#6B6870',stone,[[38,41],[40,40],[41,40],[40,42],[38,43]]),
  ]},
  {target:'Recessed circular rim and water',name:'Water · recessed cool reflection',shapes:[
   // Restrained cool reflect on the exposed upper-left edge, shaded far rim.
   poly('#31535A',['47777c','70a2a0'],[[14,32],[15,31],[17,31],[16,32],[15,33]]),
   poly('#70A2A0',['47777c','70a2a0'],[[17,32],[20,32],[23,33],[21,33],[18,33]]),
   poly('#31535A',['47777c','70a2a0'],[[28,34],[34,34],[33,35],[29,35]]),
   poly('#31535A',['47777c','70a2a0'],[[16,34],[18,35],[24,35],[23,34],[20,34]]),
   poly('#70A2A0',['47777c'],[[22,34],[24,34],[26,34],[25,35],[23,35]]),
   poly('#A4C7B8',['47777c','70a2a0'],[[19,33],[20,33]]),
   poly('#ADA49A',stone,[[15,28],[16,27],[19,27],[18,28],[16,29],[15,29]]),
   poly('#8A8580',stone,[[24,27],[25,27],[25,28],[24,28]]),
   poly('#6B6870',stone,[[32,27],[34,27],[35,28],[33,28]]),
  ]},
 ]}
]
function inside(x,y,p){
 // Even-odd pixel center rule, with boundary inclusion for narrow strokes.
 let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){
  let [ax,ay]=p[j],[bx,by]=p[i];const dx=bx-ax,dy=by-ay
  if((x-ax)*dy===(y-ay)*dx&&x>=Math.min(ax,bx)&&x<=Math.max(ax,bx)&&y>=Math.min(ay,by)&&y<=Math.max(ay,by))return true
  if((ay>y)!==(by>y)&&x<(bx-ax)*(y-ay)/(by-ay)+ax)c=!c
 }return c
}
function buildRuns(layer,shapes){
 const paints=new Map()
 for(const s of shapes){
  for(let y=0;y<layer.height;y++)for(let x=0;x<layer.width;x++){
   const i=(y*layer.width+x)*4,old=layer.data.subarray(i,i+3).toString('hex')
   if(layer.data[i+3]!==255||!s.allowed.includes(old)||!inside(x,y,s.points))continue
   paints.set(y*layer.width+x,s.color)
  }
 }
 const runs=[]
 for(let y=0;y<layer.height;y++)for(let x=0;x<layer.width;){
  const k=y*layer.width+x,c=paints.get(k)
  if(!c||c.slice(1).toLowerCase()===layer.data.subarray(k*4,k*4+3).toString('hex')){x++;continue}
  let start=x
  while(x<layer.width&&paints.get(y*layer.width+x)===c&&c.slice(1).toLowerCase()!==layer.data.subarray((y*layer.width+x)*4,(y*layer.width+x)*4+3).toString('hex'))x++
  runs.push({x:start,y,length:x-start,color:c})
 }
 return runs
}
const rgba=data=>PNG.sync.read(Buffer.from(data,'base64'))
export async function createPropDrafts(app,p,recipes=PROP_RECIPES){
 const call=(t,args={})=>app.call(t,{projectId:p,...args});const go=async(t,args={})=>(await call(t,args)).result
 const results=[]
 for(const r of recipes){
  const {asset:original}=await go('asset.inspect',{assetId:r.id})
  const before=(await go('render.preview',{assetId:r.id})).data
  const {asset:copy}=await go('asset.duplicate',{assetId:r.id,name:r.name})
  const ids=[]
  for(const o of r.overlays){
   const {asset:a}=await go('asset.inspect',{assetId:copy.id})
   const index=a.layers.findIndex(l=>l.name===o.target);assert.ok(index>=0)
   const target=a.layers[index],layer=rgba((await go('render.preview',{assetId:copy.id,layerId:target.id})).data)
   const runs=buildRuns(layer,o.shapes);assert.ok(runs.length>0,o.target)
   const {layerId}=await go('layer.create',{assetId:copy.id,name:o.name})
   await go('layer.update',{assetId:copy.id,layerId,patch:{index:index+1}})
   const changed=await call('draw.pixel_runs',{assetId:copy.id,layerId,runs,expectedVersion:(await call('workspace.inspect')).version})
   assert.ok(changed.ok);assert.equal(changed.result.changedPixels,runs.reduce((n,x)=>n+x.length,0))
   ids.push({layerId,name:o.name,target:o.target,runs,changedPixels:changed.result.changedPixels})
  }
  const after=(await go('render.preview',{assetId:copy.id})).data
  assert.equal((await go('render.preview',{assetId:r.id})).data,before)
  const [b,n]=[rgba(before),rgba(after)];let diff=0
  for(let i=0;i<b.data.length;i+=4){assert.equal(n.data[i+3],b.data[i+3]);if(!b.data.subarray(i,i+4).equals(n.data.subarray(i,i+4)))diff++}
  assert.ok(diff>0)
  const {asset:final}=await go('asset.inspect',{assetId:copy.id})
  for(const k of ['width','height','anchor','pivot','collision','tileSize','pixelScale','worldScale','perspective'])assert.deepEqual(final[k],original[k])
  // Existing native layer images are byte-exact (including all occluding props).
  for(const l of original.layers){assert.equal((await go('render.preview',{assetId:r.id,layerId:l.id})).data,(await go('render.preview',{assetId:copy.id,layerId:l.id})).data)}
  results.push({r,before,after,original,final,ids,diff})
 }
 return results
}
function board(before,after,scale=1){
 const a=rgba(before),b=rgba(after),w=a.width+16,h=a.height+16
 const out=new PNG({width:w*2*scale,height:h*scale}),bg=[67,102,80]
 for(let y=0;y<out.height;y++)for(let x=0;x<out.width;x++){
  let u=Math.floor(x/scale),v=Math.floor(y/scale),i=(y*out.width+x)*4,src=u<w?a:b,sx=u%w-8,sy=v-8,rgb=bg
  if(sx>=0&&sx<src.width&&sy>=0&&sy<src.height){let j=(sy*src.width+sx)*4,al=src.data[j+3]/255;rgb=bg.map((c,k)=>Math.round(c*(1-al)+src.data[j+k]*al))}
  out.data.set([...rgb,255],i)
 }
 return PNG.sync.write(out)
}
export async function proveProps(out){
 mkdirSync(out,{recursive:true});const save=(n,b)=>writeFileSync(join(out,n),b)
 const app=studio({database:':memory:'})
 try{
  const sourceBytes=readFileSync(source);assert.equal(sha(sourceBytes),'6084db2822753a81910c0da1bac10afa4cf2853dda644ea1931aaef77db738a7')
  const p=(await app.call('project.import_file',{data:sourceBytes.toString('base64')})).result.id
  const invoke=async(t,args={})=>(await app.call(t,{projectId:p,...args})).result
  const drafts=await createPropDrafts(app,p),report={schemaVersion:1,sourceProjectSha256:sha(sourceBytes),sourcePreserved:true,artisticReview:'pending independent review',props:[]}
  for(const d of drafts){
   const {r,before,after,final,original,ids,diff}=d
   save(r.slug+'-before.png',Buffer.from(before,'base64'));save(r.slug+'.png',Buffer.from(after,'base64'))
   save(r.slug+'-compare-1x.png',board(before,after));save(r.slug+'-compare-4x.png',board(before,after,4))
   const exportData=(await invoke('editable_asset.export',{assetId:final.id})).data;save(r.slug+'-candidate.sfasset.zip',Buffer.from(exportData,'base64'))
   const review=await app.call('editable_asset.preview',{data:exportData});assert.equal(review.result.data,after)
   const dest=(await app.call('project.create',{name:'Isolated restored '+r.slug})).result.id
   await app.call('style.update',{projectId:dest,patch:{tileSize:original.tileSize,pixelScale:original.pixelScale,worldScale:original.worldScale,perspective:original.perspective}})
   const restored=await app.call('editable_asset.restore',{projectId:dest,data:exportData,fingerprint:review.result.fingerprint,expectedVersion:(await app.call('workspace.inspect',{projectId:dest})).version})
   assert.ok(restored.ok,restored.error?.message)
   const ar=restored.result.assetId,go=async(t,args={})=>(await app.call(t,{projectId:dest,...args})).result
   assert.equal((await go('render.preview',{assetId:ar})).data,after)
   const restoredSpec=(await go('asset.inspect',{assetId:ar})).asset
   for(const k of ['anchor','pivot','collision','tileSize','pixelScale','worldScale','perspective'])assert.deepEqual(restoredSpec[k],original[k])
   for(const overlay of ids){const l=restoredSpec.layers.find(l=>l.name===overlay.name);assert.ok(l);await go('layer.update',{assetId:ar,layerId:l.id,patch:{visible:false}})}
   assert.equal((await go('render.preview',{assetId:ar})).data,before)
   for(const _ of ids)await go('history.undo')
   assert.equal((await go('render.preview',{assetId:ar})).data,after)
   const pf=await go('project.export_file');const reopen=(await app.call('project.import_file',{data:pf.data})).result.id
   assert.equal((await app.call('render.preview',{projectId:reopen,assetId:ar})).result.data,after)
   save(r.slug+'-recipe.json',JSON.stringify({recipe:r,overlays:ids.map(({name,target,runs,changedPixels})=>({name,target,runs,changedPixels}))},null,2)+'\n')
   report.props.push({name:r.name,sourceId:r.id,slug:r.slug,beforeSha256:sha(Buffer.from(before,'base64')),afterSha256:sha(Buffer.from(after,'base64')),width:final.width,height:final.height,pivot:final.pivot,anchor:final.anchor,collision:final.collision,layers:final.layers.map(l=>l.name),changedPixels:diff,alphaExact:true,originalLayersExact:true,archiveRestoreExact:true,visibilityRevertsSource:true,undoExact:true,portableExact:true,overlays:ids.map(({name,target,changedPixels})=>({name,target,changedPixels}))})
  }
  save('report.json',JSON.stringify(report,null,2)+'\n');return report
 }finally{app.close()}
}
if(process.argv[1]&&fileURLToPath(import.meta.url)===resolve(process.argv[1]))console.log(JSON.stringify(await proveProps(resolve(process.argv[2]||join(root,'sample/native-quality/props')))))
