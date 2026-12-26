// Replays fixed native user-review marks. No classifier or provider: candidate
// selection uses source coordinates, never the withheld authored truth.
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {studio} from '../sdk.js'
import {bitmap,blit,decode,png,region,resize} from '../core/raster.js'
const out=resolve(process.argv[2]??'sample/pro-reference-intelligence-g/segmentation')
const greenhouse=process.argv[3]??'sample/pro-reference-intelligence-g/prepared/greenhouse-native.png'
const sha=b=>createHash('sha256').update(b).digest('hex'),pos=(x,y)=>({x,y}),data=s=>Buffer.from(s,'base64')
const cases=[{name:'lantern',path:'sample/pro-style-world-f/props/iron-lantern-post.png',parts:[
 {name:'Iron',seeds:[pos(16,22)],allowedColors:['#aaac9c','#52575c','#232932','#7b8080','#373b40']},
 {name:'Glass',seeds:[pos(25,31)],allowedColors:['#9c543b','#cf874a','#e2b765','#f1e1bf','#7b8080','#aaac9c','#52575c']}],
 shared:[{anchor:pos(15,13),partIndex:0},{anchor:pos(14,9),partIndex:0},{anchor:pos(20,9),partIndex:0},{anchor:pos(28,28),partIndex:1},{anchor:pos(24,26),partIndex:1},{anchor:pos(25,38),partIndex:1}],exclusive:[{anchor:pos(29,28),partIndex:1}]},
 {name:'greenhouse',path:greenhouse,parts:[
 {name:'Frame hypothesis',seeds:[pos(52,9)],allowedColors:['#79563f','#514036','#9c543b','#794441','#ac6550','#ad7950','#4e3336','#b57557','#d18a65','#db9c73','#d2a36a','#302b2b','#52575c','#373b40','#232932','#7b8080']},
 {name:'Pane hypothesis',seeds:[pos(52,12)],allowedColors:['#64798a','#6a9ba0','#92a9b1','#3c7080','#6c8390','#c0d4d0','#b2d1c2','#adc3c1','#302b2b','#52575c','#373b40','#232932','#7b8080']}],
 // Experimental explicit vertical frame boundary marks only, NOT truth.
 shared:[{anchor:pos(48,38),partIndex:0},{anchor:pos(49,40),partIndex:0}],exclusive:[]}]
mkdirSync(out,{recursive:true});const app=studio({database:':memory:'}),rows=[]
try{
 for(const c of cases){
  const source=readFileSync(c.path),im=decode(source),projectId=(await app.call('project.create',{name:'Shared review '+c.name})).result.id
  const go=async(tool,args={})=>{const r=await app.call(tool,{projectId,...args});assert.ok(r.ok,JSON.stringify(r.error));return r}
  const imported=await go('image.import',{name:c.name,png:source.toString('base64')}),a=imported.result.asset
  const req={assetId:a.id,layerId:a.layers[0].id,expectedVersion:imported.version,parts:c.parts,sharedColorPolicy:'residual',includeContactSheet:true}
  const baseline=(await go('reference_segmentation.preview',req)).result
  const discovered=(await go('reference_segmentation.preview',{...req,disconnectedReview:{sharedAssignments:[]}})).result
  assert.deepEqual(discovered.counts,baseline.counts);assert.equal(discovered.contactSheet,baseline.contactSheet)
  const same=(a,b)=>a.x===b.x&&a.y===b.y,choose=(v,shared)=>{const candidate=discovered.disconnectedReview.candidates.find(k=>!!k.shared===shared&&same(k.anchor,v.anchor)&& (shared?k.partIndices.includes(v.partIndex):k.partIndex===v.partIndex));assert.ok(candidate);return candidate.id}
  const args={...req,disconnectedReview:{selectedIds:c.exclusive.map(v=>choose(v,false)),sharedAssignments:c.shared.map(v=>({id:choose(v,true),partIndex:v.partIndex}))}}
  const reviewed=(await go('reference_segmentation.preview',args)).result
  assert.equal((await go('workspace.inspect')).version,imported.version)
  assert.equal((await go('render.preview',{assetId:a.id})).result.data,source.toString('base64'))
  assert.equal(sha(readFileSync(c.path)),sha(source))
  const board=bitmap(im.w*3+8,im.h);for(const [j,p] of [im,decode(data(baseline.data)),decode(data(reviewed.data))].entries())blit(board,p,j*(im.w+4),0)
  for(const [suffix,art]of [['comparison-1x',board],['comparison-3x',resize(board,board.w*3,board.h*3)],['review-contact',decode(data(reviewed.contactSheet))]])writeFileSync(join(out,c.name+'-'+suffix+'.png'),png(art))
  const row={name:c.name,sourceSha256:sha(source),dimensions:[im.w,im.h],parts:c.parts,manualShared:c.shared,manualExclusive:c.exclusive,baseline:baseline.counts,reviewed:reviewed.counts,
    candidates:discovered.disconnectedReview.totalCandidates,omitted:discovered.disconnectedReview.omittedCandidates,selectedSharedPixels:reviewed.disconnectedReview.selectedSharedPixels,selectedPixels:reviewed.disconnectedReview.selectedPixels,readOnly:true,semanticGroundTruth:c.name==='lantern'?'Separate automated test uses original visible authored layer truth':'None; experimental visual marks, no apply or quality score'}
  if(c.name==='lantern'){
   const saved=await go('reference_segmentation.apply',{...args,approved:true,fingerprint:reviewed.fingerprint})
   assert.equal(saved.version,imported.version+1)
   assert.equal((await go('render.preview',{assetId:saved.result.assetId})).result.data,source.toString('base64'))
   const portable=data((await go('project.export_file')).result.data),reopened=(await app.call('project.import_file',{data:portable.toString('base64')})).result.id
   for(const assetId of [a.id,saved.result.assetId])assert.equal((await app.call('render.preview',{projectId:reopened,assetId})).result.data,source.toString('base64'))
   row.editableCopyOneRevisionExact=true;row.portableReopenExact=true
   // Withheld source opened only after review decisions and copy were saved.
   const authoredId=(await app.call('project.import_file',{data:readFileSync('sample/pro-style-world-f/props/village-props.spriteforge').toString('base64')})).result.id
   const layerIds=['e02350be-cd5','fed4386d-8c3','981696f7-1c5','c639191f-617','c5c01e2b-5ce']
   const authored=await Promise.all(layerIds.map(async layerId=>decode(data((await app.call('render.preview',{projectId:authoredId,assetId:'1b6e0b22-a9d',layerId})).result.data))))
   const truth=new Int8Array(im.w*im.h).fill(-1)
   for(let i=0;i<truth.length;i++){const k=authored.findLastIndex(p=>p.data[i*4+3]===255);if(k>=2)truth[i]=k===4?1:0}
   const metric=preview=>{const sheet=decode(data(preview.contactSheet));return preview.parts.map((p,k)=>{
    const cell=preview.layout.cells.find(c=>c.kind==='part'&&c.name===p.name),part=region(sheet,cell.x,cell.y,im.w,im.h)
    let tp=0,fp=0,fn=0;for(let i=0;i<truth.length;i++){const guessed=part.data[i*4+3]===255,actual=truth[i]===k;if(guessed&&actual)tp++;else if(guessed)fp++;else if(actual)fn++}
    return {tp,fp,fn,precision:tp/(tp+fp),coverage:tp/(tp+fn)}
   })}
   row.authoredTruth={before:metric(baseline),after:metric(reviewed),verification:'Measured from withheld authored visible layer ownership; no hidden geometry'}
  }
  rows.push(row)
 }
 writeFileSync(join(out,'proof.json'),JSON.stringify({scope:'manual shared island review, no semantic inference; original source untouched',rows},null,2)+'\n');console.log(JSON.stringify(rows.map(r=>({name:r.name,baseline:r.baseline.assignedPixels,review:r.reviewed.assignedPixels,shared:r.selectedSharedPixels,omitted:r.omitted}))))
}finally{app.close()}
