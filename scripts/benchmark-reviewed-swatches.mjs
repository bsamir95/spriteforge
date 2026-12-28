// Independent native author-layer oracle, separate from submitted flat source.
import {Engine} from '../core/index.js'
import {png,decode,region} from '../core/raster.js'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
const [root,out='/tmp/sf-reviewed-swatches']=process.argv.slice(2)
assert.ok(root,'Usage: node scripts/benchmark-reviewed-swatches.mjs <wood-extension/integrated> [outputDir]')
mkdirSync(out,{recursive:true})
const m=JSON.parse(readFileSync(join(root,'manifest.json'))),e=new Engine(':memory:')
const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r}
const imported=call('project.import_file',{data:readFileSync(join(root,m.archive)).toString('base64')}).result.id
const {p}=e.store.load(imported)
const label=l=>l.name.includes('snow')?'snow':l.name.includes('Exposed')?'wood':'bark'
const palette={bark:new Set(),wood:new Set(),snow:new Set()}
function truth(row){
 const a=p.assets[row.assetId],im=e.store.render(a),owned=new Array(a.width*a.height).fill(null)
 for(const l of a.layers){
  if(!l.visible)continue
  const raw=e.store.render(a,0,l.id)
  for(let i=0;i<owned.length;i++)if(raw.data[4*i+3]===255)owned[i]=label(l)
 }
 return {a,im,owned}
}
for(const row of m.rows.filter(x=>x.species==='01-oak'&&['stump-snow-heavy','fallen-snow-heavy','branch-snow-heavy'].includes(x.state))){
 const {im,owned}=truth(row)
 for(let i=0;i<owned.length;i++)if(owned[i]&&im.data[4*i+3]===255)palette[owned[i]].add('#'+im.data.subarray(4*i,4*i+3).toString('hex'))
}
const swatches=Object.entries(palette).map(([material,values])=>({material,colors:[...values].sort()}))
writeFileSync(join(out,'frozen-oak-source-swatches.json'),JSON.stringify(swatches,null,2))
const results=[]
for(const row of m.rows.filter(x=>['02-birch','03-pine','04-willow','20-yew'].includes(x.species)&&['stump-snow-heavy','fallen-snow-heavy','branch-snow-heavy'].includes(x.state))){
 const {im,owned}=truth(row)
 assert.deepEqual(decode(readFileSync(join(root,row.file))).data,im.data)
 const src=call('image.import',{name:row.species+' '+row.state,png:png(im).toString('base64')}).result.asset
 const args={assetId:src.id,layerId:src.layers[0].id,method:'reviewed-swatches',materials:Object.keys(palette),swatches,expectedVersion:call('workspace.inspect').version}
 const proposal=call('reference_material.preview',args).result,sheet=decode(Buffer.from(proposal.data,'base64'))
 let tp=0,fp=0,unknown=0;const wrong={}
 for(const [n,g] of proposal.groups.entries()){
  const cell=proposal.layout.cells[n+2],imPart=region(sheet,cell.x,cell.y,cell.width,cell.height)
  for(let i=0;i<owned.length;i++)if(imPart.data[i*4+3]){
   assert.equal(imPart.data.readUInt32BE(i*4),im.data.readUInt32BE(i*4))
   if(owned[i]===g.material)tp++;else if(!owned[i])unknown++;else {fp++;const k=owned[i]+'→'+g.material;wrong[k]=(wrong[k]??0)+1}
  }
 }
 const n=owned.filter(Boolean).length
 assert.equal(tp+fp+unknown,proposal.counts.classifiedPixels)
 const ready=proposal.canApply
 // Only accept exact and no incorrect labels. False/unknown candidates are reviewed but never applied.
 let copy=false
 if(ready&&!fp&&!unknown){
  const r=call('reference_material.apply',{...args,fingerprint:proposal.fingerprint,approved:true})
  assert.deepEqual(decode(Buffer.from(call('render.preview',{assetId:r.result.assetId}).result.data,'base64')).data,im.data);copy=true
 }
 const key=row.species+'-'+row.state
 if(['02-birch','03-pine','04-willow','20-yew'].includes(row.species)&&row.state==='stump-snow-heavy')writeFileSync(join(out,key+'-review.png'),Buffer.from(proposal.data,'base64'))
 results.push({key,eligible:n,tp,fp,unknown,wrong,ready,copy,residual:proposal.counts.residualPixels,shared:proposal.counts.abstainedSharedPixels})
}
writeFileSync(join(out,'proof.json'),JSON.stringify({calibration:'oak only: three separately authored exposed bark/wood/snow layers; all other species held out',swatches,results},null,2))
console.log(results)
e.store.db.close()
