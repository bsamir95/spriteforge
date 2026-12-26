import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {Engine} from '../../core/index.js'
import {decode,png,resize,bounds} from '../../core/raster.js'
import {unzipSync} from 'fflate'
const root='sample/pro-reference-to-game-h',out=process.argv[2]??join(root,'reviewed')
fs.mkdirSync(out,{recursive:true})
const e=new Engine(':memory:'),sha=b=>createHash('sha256').update(b).digest('hex')
const call=(t,a={})=>{const r=e.call(t,a);assert.ok(r.ok,t+': '+r.error?.message);return r}
const source=fs.readFileSync(join(root,'prepared/reference-to-game-h.spriteforge'))
// User/artist-visible lasso coordinates; these are explicitly scoped visible regions,
// not semantic ownership masks, hidden surfaces or a generalized label model.
const cases=[
 {key:'winnower',anchor:[32,59],parts:[['Visible hopper',[ [8,9],[24,4],[37,4],[45,8],[41,13],[33,16],[27,21],[16,22],[12,17] ]],['Visible wheel face',[ [44,17],[53,19],[58,25],[59,32],[56,38],[51,41],[43,36],[40,28] ]]],collision:{x:12,y:48,width:42,height:9}},
 {key:'smokehouse',anchor:[48,94],parts:[['Visible chimney',[[61,2],[76,2],[75,22],[70,25],[62,22]]],['Visible door panel',[[16,53],[36,53],[37,84],[17,86]]],['Visible sloping roof surface',[[25,13],[60,10],[60,24],[70,27],[76,23],[83,31],[70,43],[50,50],[40,37],[28,21]]]],collision:{x:10,y:76,width:76,height:14}},
 {key:'pear-trellis',anchor:[40,77],parts:[['Upper visible fruit and foliage',[[44,8],[62,3],[69,6],[67,16],[60,21],[49,23],[44,18]]],['Left visible foliage branch',[[5,18],[17,11],[31,15],[33,21],[28,30],[17,35],[7,33],[2,27]]]],collision:{x:31,y:68,width:16,height:8}}
]
try {
 const pid=call('project.import_file',{data:source.toString('base64')}).result.id,go=(t,a={})=>call(t,{projectId:pid,...a}),p=()=>e.store.load(pid).p,v=()=>e.store.row(pid).version
 const report=[]
 for(const {key,anchor,parts,collision} of cases){
  const a=Object.values(p().assets).find(x=>x.name===key+' H prepared'),id=a.id,layerId=a.layers[0].id,before=e.store.render(a),original=structuredClone(a)
  const captures=[]
  for(const [name,points] of parts){
   go('selection.polygon',{assetId:id,points})
   const capture=go('reference_component.capture_selection',{assetId:id,layerId,expectedVersion:v()}).result
   captures.push({name,mask:capture.data,sourceFingerprint:capture.sourceFingerprint,meta:{pixels:capture.pixels,bounds:capture.bounds}})
  }
  go('selection.create_mask',{assetId:id,mode:'clear'})
  const {version:_v,modified:_m,...afterSelect}=p().assets[id],{version:_ov,modified:_om,...beforeSelect}=original
  assert.deepEqual(afterSelect,beforeSelect);const selectedSource=structuredClone(p().assets[id])
  const args={assetId:id,layerId,parts:captures.map(({meta,...x})=>x),expectedVersion:v()}
  const review=go('reference_component.multi_preview',args)
  fs.writeFileSync(join(out,key+'-review.png'),Buffer.from(review.result.data,'base64'))
  const save=go('reference_component.multi_apply',{...args,fingerprint:review.result.fingerprint}).result,copy=save.assetId,b=p().assets[copy]
  assert.deepEqual(e.store.render(b).data,before.data);assert.deepEqual(p().assets[id],selectedSource)
  // Do not claim a game-ready inferred collider. Explicit ground rectangle is an author review draft.
  const pivot=[anchor[0]/b.width,anchor[1]/b.height]
  go('asset.update',{assetId:copy,patch:{name:key+' H visible parts',anchor:pivot,pivot,collision,pixelScale:1,tileSize:32,worldScale:32,category:'Props',status:'Under Review',description:'Explicit visible lasso partitions; geometry and scale are author-reviewed drafts, not auto-inferred.'}})
  const now=p().assets[copy],exported=go('export.reusable_asset',{assetId:copy}).result,files=unzipSync(Buffer.from(exported.data,'base64')),meta=JSON.parse(Buffer.from(files['asset.json']))
  assert.deepEqual(meta.pivot,anchor);assert.equal(meta.alpha.partial,0);assert.equal(meta.palette.outsidePalettePixels,0);assert.deepEqual(decode(Buffer.from(files['asset.png'])).data,before.data)
  fs.writeFileSync(join(out,key+'.sfasset.zip'),Buffer.from(exported.data,'base64'))
  report.push({key,sourceId:id,copyId:copy,sourceUnchanged:true,rgba:sha(before.data),selected:save.selectedPixels,residual:save.residualPixels,parts:captures.map(({name,meta})=>({name,...meta})),layers:now.layers.length,anchor,collision,exportMeta:{paletteOutside:meta.palette.outsidePalettePixels,partial:meta.alpha.partial},semanticOwnership:false,hiddenGeometry:false})
 }
 const archive=Buffer.from(go('project.export_file').result.data,'base64')
 fs.writeFileSync(join(out,'H-visible-parts.spriteforge'),archive)
 const copyPid=call('project.import_file',{data:archive.toString('base64')}).result.id,restored=e.store.load(copyPid).p
 let exactLayers=0
 for(const a of Object.values(p().assets)){
  assert.deepEqual(e.store.render(restored.assets[a.id]).data,e.store.render(a).data)
  for(const l of a.layers){assert.deepEqual(e.store.render(restored.assets[a.id],0,l.id).data,e.store.render(a,0,l.id).data);exactLayers++}
 }
 fs.writeFileSync(join(out,'proof.json'),JSON.stringify({report,portableExact:Object.keys(p().assets).length,exactLayers},null,2)+'\n')
 console.log(JSON.stringify({report,exactLayers},null,2))
}finally{e.store.db.close()}
