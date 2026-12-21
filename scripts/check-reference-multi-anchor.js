import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { basename, join, resolve } from 'node:path'
import { studio } from '../sdk.js'
import { decode } from '../core/raster.js'

const fixtures=resolve('scripts/fixtures/reference-multi-anchor')
const out=process.argv[2]&&resolve(process.argv[2])
if(out) mkdirSync(out,{recursive:true})
const fixture=JSON.parse(readFileSync(join(fixtures,'fixture.json')))
assert.equal(fixture.frozenBeforeAnyProposal,true)
const file=name=>{assert.equal(name,basename(name));return readFileSync(join(fixtures,name))}
const store=(name,bytes)=>{if(out)writeFileSync(join(out,name),bytes)}
const measure=(mask,truth,forbidden)=>{
  let selected=0,target=0,truePositive=0,forbiddenSelected=0
  for(let p=3;p<truth.data.length;p+=4){
    const m=!!mask.data[p],g=!!truth.data[p],f=!!forbidden.data[p]
    if(g)target++
    if(m){selected++;truePositive+=+g;forbiddenSelected+=+f}
  }
  return {target,selected,truePositive,falsePositive:selected-truePositive,missed:target-truePositive,forbiddenSelected,
    precision:selected?truePositive/selected:0,recall:target?truePositive/target:0}
}
const sdk=studio({database:':memory:'})
const v=(tool,args={})=>sdk.call(tool,args)
const report=[]
try{
  for(const c of fixture.cases){
    const source=file(c.source), expected=decode(file(c.target)), forbidden=decode(file(c.forbidden))
    const {result:{assetId,asset}}=await v('image.import',{name:c.id,png:source.toString('base64')})
    const [a,b]=c.positive
    const args={assetId,layerId:asset.layers[0].id,x:a[0],y:a[1],exclude:c.exclude}
    const both={...args,additionalAnchors:[b]}
    const inspect=()=>v('workspace.inspect')
    const art=async()=>(await v('render.preview',{assetId})).result.data
    const before=(await inspect()).version, original=await art()
    const score=(r,label)=>{
      if(r.result.status!=='candidate')return {reason:r.result.reason,failedAnchor:r.result.failedAnchor??null}
      const data=Buffer.from(r.result.mask,'base64'), mask=decode(data)
      assert.deepEqual([mask.w,mask.h],[expected.w,expected.h])
      store(c.id+'-'+label+'-mask.png',data)
      store(c.id+'-'+label+'-overlay.png',Buffer.from(r.result.data,'base64'))
      return measure(mask,expected,forbidden)
    }
    const primary=await v('reference_part.preview',args)
    const secondary=await v('reference_part.preview',{...args,x:b[0],y:b[1]})
    const multi=await v('reference_part.preview',both)
    assert.equal((await inspect()).version,before,'preview must not write')
    const row={id:c.id,primary:score(primary,'one'),secondary:score(secondary,'second'),multi:score(multi,'multi')}
    const hostile=await v('reference_part.preview',{...args,additionalAnchors:[c.exclude]})
    assert.equal(hostile.result.status,'abstain','rejected anchor must not be selectable')
    assert.equal((await inspect()).version,before)
    assert.equal(hostile.result.failedAnchor.index,1)
    row.rejectedMark={reason:hostile.result.reason}
    if(multi.result.status==='candidate'){
      assert.equal(multi.result.candidate.evidence,'none','must not claim recognition')
      assert.equal(multi.result.candidate.material,'unknown')
      assert.equal(row.multi.forbiddenSelected,0,'do not accept forbidden pixels in these named proof cases')
      const left=decode(Buffer.from(primary.result.mask,'base64'))
      const right=decode(Buffer.from(secondary.result.mask,'base64'))
      const combined=decode(Buffer.from(multi.result.mask,'base64'))
      for(let idx=3;idx<combined.data.length;idx+=4){
        assert.equal(combined.data[idx], left.data[idx]|right.data[idx],'combined mask must be exact')
      }
      assert.ok(row.multi.truePositive>Math.max(row.primary.truePositive,row.secondary.truePositive))

      const pinned=await v('reference_part.select',{...both,fingerprint:multi.result.fingerprint,expectedVersion:multi.version})
      assert.equal(pinned.version,before+1,'single commit')
      assert.equal((await v('render.preview',{assetId,selection:true})).result.data,multi.result.mask)
      await v('history.undo')
      assert.equal((await v('asset.inspect',{assetId})).result.asset.hasSelection,false)
      row.oneUndo=true
    }else assert.equal((await v('asset.inspect',{assetId})).result.asset.hasSelection,false)
    assert.equal(await art(),original,'art must remain byte-identical')
    store(c.id+'-source.png',source)
    store(c.id+'-target.png',file(c.target))
    report.push(row)
  }
  console.log(JSON.stringify(report,null,2))
  store('metrics.json',Buffer.from(JSON.stringify(report,null,2)+'\n'))
}finally{sdk.close()}
