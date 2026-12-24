// Research-only benchmark of the EXISTING Reference Studio seeded segmentation.
// Simulated click positions come from held-out ground truth: this is a separate
// interactive task, NOT autonomous classification. Only clicks are exposed to
// the segmenter; score the remaining known pixels. No new production tools.
import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {join,dirname} from 'node:path'
import {seededSegmentation} from '../../core/seeded-segmentation.js'
import {Engine} from '../../core/index.js'
import {png,decode,region} from '../../core/raster.js'
const [root,out]=process.argv.slice(2);assert.ok(root&&out)
const dataset=JSON.parse(await readFile(join(root,'dataset.json')))
assert.equal(dataset.version,3)
const labels=[...dataset.classes,'out-of-scope'],classes=dataset.classes.length,unknown=254
const reject=255
function neighbors(i,w,h){
 const x=i%w,y=Math.floor(i/w),r=[]
 if(x>0)r.push(i-1);if(x<w-1)r.push(i+1);if(y>0)r.push(i-w);if(y<h-1)r.push(i+w);return r
}
function twoClicks(gt,c,w,h){
 const dist=new Int32Array(gt.length).fill(-1),queue=[]
 for(let i=0;i<gt.length;i++)if(gt[i]===c&&(neighbors(i,w,h).length<4||neighbors(i,w,h).some(j=>gt[j]!==c))){dist[i]=0;queue.push(i)}
 for(let h0=0;h0<queue.length;h0++)for(const j of neighbors(queue[h0],w,h))if(gt[j]===c&&dist[j]===-1){dist[j]=dist[queue[h0]]+1;queue.push(j)}
 const pixels=Array.from(gt.keys()).filter(i=>gt[i]===c)
 // Interior click; second representative farthest spatial point with enough
 // interior support. Coordinates are simulation labels only, not full masks.
 const first=pixels.reduce((a,b)=>dist[b]>dist[a]?b:a),maxDist=dist[first]
 const second=pixels.filter(i=>i!==first&&dist[i]>=Math.floor(maxDist/2)).sort((a,b)=>{
  const f=i=>(i%w-first%w)**2+(Math.floor(i/w)-Math.floor(first/w))**2
  return f(b)-f(a)||dist[b]-dist[a]||a-b
 })[0]
 return second===undefined?[first]:[first,second]
}
function assess(gt,pred,eligible,clicks){
 const s={materialPixels:0,unsupportedPixels:0,acceptedMaterialPixels:0,correctAccepted:0,falseAcceptedUnsupported:0,unassessedAccepted:0}
 for(let i=0;i<gt.length;i++)if(eligible[i]&&!clicks.has(i)){
  const accepted=pred[i]<classes
  if(gt[i]<classes){s.materialPixels++;if(accepted){s.acceptedMaterialPixels++;if(pred[i]===gt[i])s.correctAccepted++}}
  else if(gt[i]===unknown){s.unsupportedPixels++;if(accepted)s.falseAcceptedUnsupported++}
  else if(accepted)s.unassessedAccepted++
 }
 return s
}
function summary(s){return {...s,coverage:s.acceptedMaterialPixels/Math.max(s.materialPixels,1),acceptedAccuracy:s.correctAccepted/Math.max(s.acceptedMaterialPixels+s.falseAcceptedUnsupported,1),unsupportedFalseAcceptance:s.unsupportedPixels?s.falseAcceptedUnsupported/s.unsupportedPixels:null}}
const rows=[]
for(const item of dataset.examples.filter(e=>e.split==='test')){
 const raw=JSON.parse(await readFile(join(root,item.file))),w=raw.width,h=raw.height,data=Buffer.from(raw.rgba,'base64'),gt=Buffer.from(raw.labels,'base64')
 const eligible=Uint8Array.from(gt,(_,i)=>data[4*i+3]===255?1:0)
 const relevant=[...Array(classes).keys(),unknown].filter(c=>gt.includes(c))
 if(relevant.length<2){rows.push({group:item.group,name:item.name,skipped:'Only one labelled region; existing tool requires at least two explicit parts.'});continue}
 const seeds=relevant.map(c=>twoClicks(gt,c,w,h)),clicks=new Set(seeds.flat())
 const o=seededSegmentation({w,h,data,eligible,seeds})
 const pred=Uint8Array.from(o,k=>k>=0&&relevant[k]<classes?relevant[k]:reject)
 const baseline=Uint8Array.from(eligible,(ok,i)=>{
  if(!ok)return reject
  let best=Infinity,k0=0
  for(let k=0;k<seeds.length;k++)for(const j of seeds[k]){
   const d=[0,1,2].reduce((d,ch)=>d+(data[4*i+ch]-data[4*j+ch])**2,0)
   if(d<best){best=d;k0=k}
  }
  return relevant[k0]<classes?relevant[k0]:reject
 })
 const e=new Engine(':memory:')
 try{
  const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
  const image=png({w,h,data}).toString('base64')
  const imported=call('image.import',{name:item.name,png:image}),a=imported.result.asset
  const parts=relevant.map((c,k)=>({name:c===unknown?'Manual residual / unsupported':labels[c],seeds:seeds[k].map(i=>({x:i%w,y:Math.floor(i/w)}))}))
  const req={assetId:a.id,layerId:a.layers[0].id,expectedVersion:imported.version,parts,includeContactSheet:true}
  const preview=call('reference_segmentation.preview',req),r=preview.result
  assert.equal(preview.version,imported.version,'preview must not write')
  assert.deepEqual(r.parts.map(p=>p.pixels),relevant.map((_,k)=>o.reduce((a,v)=>a+(v===k),0)))
  assert.equal(call('render.preview',{assetId:a.id}).result.data,image)
  const entry={group:item.group,name:item.name,evidenceKind:item.evidenceKind,seeds:parts,
   guided:summary(assess(gt,pred,eligible,clicks)),sameClicksNearestColor:summary(assess(gt,baseline,eligible,clicks)),
   projectQa:{previewUnchanged:true,previewStatus:r.status,canApply:r.canApply,reason:r.reason??null}}
  // This approval is confined to a new in-memory diagnostic asset, not a user
  // project or model prediction; demonstrates the existing public integration.
  if(r.canApply&&item.group==='new-kettle'){
   const saved=call('reference_segmentation.apply',{...req,fingerprint:r.fingerprint,approved:true})
   assert.equal(saved.version,preview.version+1)
   assert.equal(call('render.preview',{assetId:saved.result.assetId}).result.data,image)
   assert.equal(call('render.preview',{assetId:a.id}).result.data,image)
   const reopened=call('project.import_file',{data:call('project.export_file').result.data})
   assert.equal(call('render.preview',{projectId:reopened.result.id,assetId:saved.result.assetId}).result.data,image)
   call('history.undo');assert.equal(e.call('asset.inspect',{assetId:saved.result.assetId}).ok,false)
   assert.equal(call('render.preview',{assetId:a.id}).result.data,image)
   await writeFile(join(dirname(out),'guided-kettle-contact-sheet.png'),Buffer.from(r.contactSheet,'base64'))
   await writeFile(join(dirname(out),'guided-kettle-overlay.png'),Buffer.from(r.data,'base64'))
   entry.projectQa={...entry.projectQa,diagnosticApplyExactRgba:true,portableReopenExact:true,oneUndo:true}
  }
  rows.push(entry)
 }finally{e.store.db.close()}
}
const aggregate=method=>summary(rows.filter(r=>r[method]).reduce((s,r)=>{
 for(const k of ['materialPixels','unsupportedPixels','acceptedMaterialPixels','correctAccepted','falseAcceptedUnsupported','unassessedAccepted'])s[k]=(s[k]??0)+r[method][k]
 return s
},{}))
const report={policy:'Two simulated known-label clicks per part, including an explicit unsupported part when available. Only those clicks reach the existing production tool; remaining labelled pixels are assessed. Different task from autonomous classification; no user study.',rows,guided:aggregate('guided'),sameClicksNearestColor:aggregate('sameClicksNearestColor')}
await writeFile(out,JSON.stringify(report,null,2)+'\n')
console.log(JSON.stringify(report,null,2))
