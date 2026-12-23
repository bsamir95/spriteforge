import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {decode,region} from '../../../core/raster.js'
import assert from 'node:assert/strict'
const out=process.argv[2],dir=new URL('.',import.meta.url),read=n=>readFileSync(new URL(n,dir))
const materials=JSON.parse(read('material-owners.json')),component=JSON.parse(read('component-mapping.json')),report={}
for(const id of ['provider-i','provider-j','provider-k']){
 const truth=JSON.parse(read(id+'.json')),mat=materials[id],target=component[id]
 report[id]={}
 for(const phase of ['suggest','revise']){
  let result
  try{result=JSON.parse(readFileSync(join(out,id+'-'+phase+'-result.json')))}catch{report[id][phase]={accepted:false};continue}
  const sheet=decode(readFileSync(join(out,id+'-'+phase+'-review.png'))),cells=result.layout.cells.filter(c=>c.kind==='part'),parts=result.proposal.parts
  const assigned=Array(56*56).fill(null),componentMasks={},scores=[]
  const materialPred=Array(56*56).fill('unknown')
  for(const [j,c] of cells.entries()){
   const part=parts[j],r=region(sheet,c.x,c.y,c.width,c.height),owners={}
   // Two proposed K names intentionally share the frozen spindle owner; grade their union only.
   const group=id==='provider-k'&&['Threaded press screw','Upper press handle'].includes(part.name)?'Screw + handle (union)':part.name
   const mask=componentMasks[group]??=Array(56*56).fill(false)
   for(let i=0;i<56*56;i++)if(r.data[i*4+3]){
    assert.equal(assigned[i],null);assigned[i]=part.name;mask[i]=true;materialPred[i]=part.materialHint
    owners[truth.owner[i]]=(owners[truth.owner[i]]||0)+1
   }
   const selected=Object.values(owners).reduce((a,b)=>a+b,0)
   const known=part.materialHint!=='unknown'
   const correct=known?Object.entries(owners).reduce((n,[l,c])=>n+(mat[l]===part.materialHint?c:0),0):null
   scores.push({name:part.name,hint:part.materialHint,selected,materialCorrect:correct,materialWrong:known?selected-correct:null,owners})
  }
  let mtp=0,mfp=0,unknown=0,guardSpill=0,materialTruth=0
  const confusion={}
  for(let i=0;i<56*56;i++){
   const l=truth.owner[i];if(!l)continue;const actual=mat[l],pred=materialPred[i]
   if(actual==='guard'){if(assigned[i])guardSpill++;continue}
   materialTruth++
   ;(confusion[actual]??={})[pred]=(confusion[actual][pred]||0)+1
   if(pred==='unknown')unknown++;else if(pred===actual)mtp++;else mfp++
  }
  const cparts=[]
  for(const [name,mask] of Object.entries(componentMasks)){
   const labels=name==='Screw + handle (union)'?['spindle']:target[name]
   assert.ok(labels,'Missing precommitted component mapping '+name)
   let tp=0,fp=0,fn=0
   for(let i=0;i<mask.length;i++){
    const want=labels.includes(truth.owner[i])
    if(mask[i]&&want)tp++;else if(mask[i])fp++;else if(want)fn++
   }
   cparts.push({name,labels,tp,fp,fn})
  }
  const c=cparts.reduce((r,s)=>({tp:r.tp+s.tp,fp:r.fp+s.fp,fn:r.fn+s.fn}),{tp:0,fp:0,fn:0})
  report[id][phase]={accepted:true,scores,componentGroups:cparts,component:{...c,precision:c.tp/(c.tp+c.fp),recall:c.tp/(c.tp+c.fn),f1:2*c.tp/(2*c.tp+c.fp+c.fn)},
   material:{tp:mtp,fp:mfp,unknown,truth:materialTruth,precision:mtp+mfp?mtp/(mtp+mfp):null,recall:mtp/materialTruth,f1:2*mtp/(2*mtp+mfp+(materialTruth-mtp)),guardSpill,confusion},
   selected:result.selectedPixels,residual:result.residualPixels,protectedClipped:result.omittedProtectedPixels,unknownHints:parts.filter(p=>p.materialHint==='unknown').length}
 }
}
writeFileSync(join(out,'blind-material-component-scores.json'),JSON.stringify(report,null,2))
console.log(JSON.stringify(Object.fromEntries(Object.entries(report).map(([id,row])=>[id,Object.fromEntries(Object.entries(row).map(([ph,r])=>[ph,{material:r.material,component:r.component,selected:r.selected,residual:r.residual,protectedClipped:r.protectedClipped}]))])),null,2))
