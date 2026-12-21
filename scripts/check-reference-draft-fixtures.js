import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {dirname,join} from 'node:path'
import {decode} from '../core/raster.js'
import {studio} from '../sdk.js'

const defaults='scripts/fixtures/reference-part-efficiency/fixture.json'
const fixture=process.argv[2]??defaults, out=process.argv[3]
const dataset=JSON.parse(await readFile(fixture,'utf8'))
const path=name=>join(dirname(fixture),name)
const defaultsPan=[
  {mode:'add',points:[[7,20],[12,15],[26,13],[34,15],[37,18],[40,15],[44,15],[45,20],[40,24],
    [36,24],[34,28],[34,31],[12,31],[9,27],[7,24]]},
  {mode:'subtract',points:[[15,18],[21,17],[30,17],[33,19],[32,21],[28,23],[19,24],[14,22],[13,21]]},
]
const targets=dataset.cases.filter(x=>x.corrections||x.id==='BronzePan')
const readPNG=b64=>decode(Buffer.from(b64,'base64'))
const measure=(image,gold,forbidden)=>{
  assert.deepEqual([image.w,image.h],[gold.w,gold.h])
  let tp=0,fp=0,fn=0,outside=0
  for(let i=3;i<image.data.length;i+=4){
    if(image.data[i]){
      if(gold.data[i])tp++;else fp++
      if(forbidden.data[i])outside++
    }else if(gold.data[i])fn++
  }
  const precision=tp/(tp+fp||1),recall=tp/(tp+fn||1)
  return {tp,fp,fn,forbidden:outside,precision,recall,pass:precision>=.95&&recall>=.95&&!outside}
}
const client=studio({database:':memory:'})
const rows=[]
try{
  if(out)await mkdir(out,{recursive:true})
  for(const row of targets){
    const {id:projectId}=(await client.call('project.create',{name:'Draft trial '+row.id})).result
    const run=(tool,args={})=>client.call(tool,{projectId,...args})
    const source=await readFile(path(row.source))
    const [gold,forbidden]=await Promise.all([row.target,row.forbidden].map(async name=>decode(await readFile(path(name)))))
    const {assetId,asset}=(await run('image.import',{name:row.id,png:source.toString('base64')})).result
    const args={assetId,layerId:asset.layers[0].id,...row.guide}, corrections=row.corrections??defaultsPan
    const likeness=(await run('render.preview',{assetId})).result.data
    const first=await run('reference_part.preview',args)
    const reviewed=await run('reference_part.preview',{...args,corrections})
    assert.equal(first.version,reviewed.version)
    assert.equal((await run('workspace.inspect')).version,reviewed.version)
    const report={id:row.id,operations:corrections.length,vertices:corrections.reduce((n,x)=>n+x.points.length,0),
      initial:first.result.status==='candidate'?measure(readPNG(first.result.mask),gold,forbidden):{reason:first.result.reason}}
    if(reviewed.result.status==='candidate'){
      report.final=measure(readPNG(reviewed.result.mask),gold,forbidden)
      report.refinement=reviewed.result.refinement
      const saved=await run('reference_part.select',{...args,corrections,expectedVersion:reviewed.version,fingerprint:reviewed.result.fingerprint})
      report.commitWrites=saved.version-reviewed.version
      assert.equal(report.commitWrites,1)
      assert.equal((await run('render.preview',{assetId,selection:true})).result.data,reviewed.result.mask)
      assert.equal((await run('render.preview',{assetId})).result.data,likeness)
      await run('history.undo')
      assert.equal((await run('workspace.inspect')).result.assets.find(x=>x.id===assetId).hasSelection,false)
      if(out)await writeFile(join(out,row.id+'-draft-mask.png'),Buffer.from(reviewed.result.mask,'base64'))
    }else report.final={reason:reviewed.result.reason}
    rows.push(report)
  }
  const result={method:'Fixed reviewed shapes; same 95/95/0 threshold; no timing or operator speed measured.',rows}
  if(out)await writeFile(join(out,'draft-fixture-metrics.json'),JSON.stringify(result,null,2)+'\n')
  console.log(JSON.stringify(result,null,2))
}finally{client.close()}
