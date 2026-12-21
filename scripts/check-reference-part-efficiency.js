import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, isAbsolute, join, relative, resolve, sep } from 'node:path'
import { performance } from 'node:perf_hooks'
import { fileURLToPath } from 'node:url'
import { studio } from '../sdk.js'
import { bitmap, decode, png } from '../core/raster.js'
import { digest } from '../core/store.js'

const fixtureFile=process.argv[2]??fileURLToPath(new URL('./fixtures/reference-part-efficiency/fixture.json',import.meta.url))
assert.ok(fixtureFile,'Usage: node scripts/check-reference-part-efficiency.js [fixture.json] [proof-dir]')
const fixturePath=resolve(fixtureFile), root=dirname(fixturePath), out=process.argv[3]?resolve(process.argv[3]):null
const fixtures=JSON.parse(readFileSync(fixturePath,'utf8'))
assert.ok(Array.isArray(fixtures.cases)&&fixtures.cases.length>=2&&fixtures.cases.length<=12,'Expected 2–12 preregistered cases')
assert.equal(new Set(fixtures.cases.map(c=>c.id)).size,fixtures.cases.length,'Duplicate case ID')
if(out)mkdirSync(out,{recursive:true})
const write=(file,data)=>{if(out)writeFileSync(join(out,file),data)}
const print=(name,value)=>write(name,JSON.stringify(value,null,2)+'\n')
const load=(name)=>{
  assert.equal(typeof name,'string')
  const path=resolve(root,name), rel=relative(root,path)
  assert.ok(!isAbsolute(name)&&rel!=='..'&&!rel.startsWith('..'+sep)&&!isAbsolute(rel),'PNG must be in the fixture folder')
  return readFileSync(path)
}
const selected=image=>Uint8Array.from(image.data.filter((_,i)=>i%4===3),a=>a>0?1:0)
const maskPNG=(pixels,w,h)=>{
  const image=bitmap(w,h)
  for(let i=0;i<pixels.length;i++)if(pixels[i])image.data.writeUInt32BE(0xffffffff,i*4)
  return png(image)
}
const statusOK=m=>m.tp*100>=95*m.selected&&m.tp*100>=95*m.target&&m.forbidden===0&&m.target>0&&m.selected>0
function measure(mask,target,forbidden){
  let tp=0,fp=0,fn=0,bad=0
  assert.equal(mask.length,target.length)
  for(let i=0;i<mask.length;i++){
    if(mask[i]&&target[i])tp++
    if(mask[i]&&!target[i])fp++
    if(!mask[i]&&target[i])fn++
    if(mask[i]&&forbidden[i])bad++
  }
  const m={tp,fp,fn,forbidden:bad,target:tp+fn,selected:tp+fp,
    precision:tp+fp?tp/(tp+fp):0,recall:tp+fn?tp/(tp+fn):0}
  return {...m,accept:statusOK(m),exact:fp===0&&fn===0}
}

// Compare the same oracle-assisted heuristic: only consecutive wrong pixels,
// choose one maximal axis-aligned straight run, never touch a correct pixel.
function bestStroke(mask,target,forbidden,w,h,mode,needForbidden=false){
  const error=mode==='add'?i=>!mask[i]&&target[i]:i=>mask[i]&&!target[i]
  let best
  for(const axis of ['x','y']){
    const outer=axis==='x'?h:w,inner=axis==='x'?w:h
    const idx=(j,i)=>axis==='x'?j*w+i:i*w+j
    const xy=(j,i)=>axis==='x'?[i,j]:[j,i]
    for(let j=0;j<outer;j++){
      let start=-1,forbiddenPixels=0
      for(let i=0;i<=inner;i++){
        if(i<inner&&error(idx(j,i))){
          if(start<0)start=i
          forbiddenPixels+=forbidden[idx(j,i)]
          continue
        }
        if(start<0)continue
        const length=i-start
        if((!needForbidden||forbiddenPixels>0)&&(!best||length>best.length||
          (length===best.length&&forbiddenPixels>best.forbiddenPixels))){
          best={mode,axis,length,forbiddenPixels,points:[xy(j,start),...(length>1?[xy(j,i-1)]:[])],
            cells:Array.from({length},(_,k)=>idx(j,start+k))}
        }
        start=-1;forbiddenPixels=0
      }
    }
  }
  return best
}
function nextStroke(mask,target,forbidden,w,h,metrics){
  if(metrics.forbidden>0)return bestStroke(mask,target,forbidden,w,h,'subtract',true)
  if(!metrics.accept){
    // Subtract to bring precision into range, unless a planned addition would
    // improve recall and also bring precision into range. Do not optimize per route.
    const addition=bestStroke(mask,target,forbidden,w,h,'add')
    const recallMissing=metrics.tp*100<95*metrics.target
    if(recallMissing&&addition&&(metrics.tp+addition.length)*100>=95*(metrics.selected+addition.length))return addition
    if(metrics.fp&&metrics.tp*100<95*metrics.selected)return bestStroke(mask,target,forbidden,w,h,'subtract')
    if(addition)return addition
  }
  const add=bestStroke(mask,target,forbidden,w,h,'add'),subtract=bestStroke(mask,target,forbidden,w,h,'subtract')
  return subtract&&(!add||subtract.length>=add.length)?subtract:add
}
const median=xs=>{
  if(!xs.length)return null
  const sorted=xs.slice().sort((a,b)=>a-b),i=Math.floor(sorted.length/2)
  return sorted.length%2?sorted[i]:(sorted[i-1]+sorted[i])/2
}
function validateCase(c){
  assert.match(c.id,/^[a-zA-Z0-9_-]{1,40}$/)
  const sources={source:load(c.source),target:load(c.target),forbidden:load(c.forbidden)}
  const art=decode(sources.source,256),targetImage=decode(sources.target,256),forbiddenImage=decode(sources.forbidden,256)
  const bounds=[art.w,art.h]
  for(const b of [targetImage,forbiddenImage])assert.deepEqual([b.w,b.h],bounds,c.id+' mask dimensions')
  const target=selected(targetImage),forbidden=selected(forbiddenImage)
  assert.ok(target.some(Boolean)&&forbidden.some(Boolean),c.id+' needs nonempty truth and forbidden masks')
  for(let i=0;i<target.length;i++){
    assert.ok(!target[i]||!forbidden[i],c.id+' truth overlaps forbidden')
    if(target[i]) assert.equal(art.data[i*4+3],255,c.id+' target eligibility is not fully opaque')
  }
  const validPoint=([x,y])=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<art.w&&y>=0&&y<art.h
  assert.ok(c.lasso.length>=3&&c.lasso.every(validPoint),c.id+' lasso vertices')
  const guide=c.guide
  assert.ok(validPoint([guide.x,guide.y])&&validPoint(guide.exclude),c.id+' guide points')
  assert.ok(target[guide.y*art.w+guide.x]&&forbidden[guide.exclude[1]*art.w+guide.exclude[0]],
    c.id+' guides must mark inside target and inside designated forbidden')
  assert.ok(guide.boundary.length>=2&&guide.boundary.length<=32&&guide.boundary.every(validPoint),c.id+' trace')
  return {sources,art,target,forbidden}
}

const temp=mkdtempSync(join(tmpdir(),'spriteforge-part-efficiency-')),database=join(temp,'proof.sqlite')
const sdk=studio({database})
const report={scope:'Two native selection workflows; frozen fixture truth and geometry; oracle-assisted repair, not human timing or optimal effort.',
  dataset:fixtures.name??'Preregistered selection fixture',frozenBeforeAnySelectionApi:fixtures.frozenBeforeAnySelectionApi??null,fixtureSha256:digest(readFileSync(fixturePath)),
  acceptance:{precision:0.95,recall:0.95,maxForbidden:0,alsoReportExact:true},cases:[]}
try{
  for(const [number,c] of fixtures.cases.entries()){
    const {sources,art,target,forbidden}=validateCase(c)
    const {w,h}=art
    const row={id:c.id,width:w,height:h,truth:measure(target,target,forbidden).target,
      forbiddenPixels:forbidden.reduce((a,b)=>a+b,0),
      inputs:{lasso:c.lasso,guide:c.guide,protected:c.protected??[]},
      sourceSha256:digest(sources.source),targetSha256:digest(sources.target),forbiddenSha256:digest(sources.forbidden),routes:{}}
    for(const [kind,bytes] of Object.entries(sources))write(c.id+'-'+kind+'.png',bytes)
    // Position order alternates to reduce warm-process bias. Time figures are
    // individual local SDK tool call wall times, not total duration or UX.
    for(const route of number%2?['guided','lasso']:['lasso','guided']){
      const {result:{id:projectId}}=await sdk.call('project.create',{name:'Proof '+c.id+' '+route})
      const call=(tool,args={})=>sdk.call(tool,{projectId,...args})
      const {result:{assetId,asset}}=await call('image.import',{name:c.id,png:sources.source.toString('base64')})
      const layerId=asset.layers[0].id
      for(const [i,p] of (c.protected??[]).entries()){
        await call('selection.create_mask',{assetId,mode:'rectangle',...p})
        await call('protected_regions.save',{assetId,name:'Preregistered protection '+(i+1)})
      }
      if(c.protected?.length)await call('selection.create_mask',{assetId,mode:'clear'})
      const original=(await call('render.preview',{assetId})).result.data
      const trace=[],elapsed={}
      const timing=()=>Object.fromEntries(Object.entries(elapsed).map(([tool,samples])=>
        [tool,{count:samples.length,medianSdkWallMs:median(samples)}]))
      const run=async(tool,args)=>{
        const start=performance.now(),result=await call(tool,args),ms=performance.now()-start
        trace.push({tool,args:Object.fromEntries(Object.entries(args).filter(([k])=>!['assetId','layerId','fingerprint','expectedVersion'].includes(k)))})
        ;(elapsed[tool]??=[]).push(ms)
        return result
      }
      const readMask=async()=>selected(decode(Buffer.from((await call('render.preview',{assetId,selection:true})).result.data,'base64'),256))
      const info=()=>({previewReads:trace.filter(x=>x.tool==='reference_part.preview').length,
        selectionWrites:trace.filter(x=>x.tool!=='reference_part.preview').length,
        subtractWrites:trace.filter(x=>x.tool==='selection.paint_mask'&&x.args.mode==='subtract').length,
        addWrites:trace.filter(x=>x.tool==='selection.paint_mask'&&x.args.mode==='add').length})
      const sha=mask=>digest(Buffer.from(mask))
      let abstain
      if(route==='lasso')await run('selection.polygon',{assetId,points:c.lasso})
      else{
        const opts={assetId,layerId,...c.guide}
        const preview=await run('reference_part.preview',opts)
        if(preview.result.status==='candidate'){
          await run('reference_part.select',{...opts,fingerprint:preview.result.fingerprint,expectedVersion:preview.version})
          assert.deepEqual(await readMask(),selected(decode(Buffer.from(preview.result.mask,'base64'),256)),c.id+' saved guide mask')
        }else{
          abstain=preview.result.reason
          assert.equal((await call('asset.inspect',{assetId})).result.asset.hasSelection,false)
        }
      }
      const geometry=route==='lasso'?{vertices:c.lasso.length,positions:c.lasso.length}
        :{positiveAnchors:1,negativeAnchors:1,boundaryVertices:c.guide.boundary.length,positions:2+c.guide.boundary.length}
      if(abstain){
        row.routes[route]={geometry,abstain,initial:null,atAcceptance:null,atExact:null,commandLog:trace,
          sdkToolTiming:timing(),...info()}
        assert.equal((await call('render.preview',{assetId})).result.data,original,c.id+' abstention changed artwork')
        continue // no unregistered fallback and no reading artwork as a selection mask
      }
      const mask=await readMask(),initial=measure(mask,target,forbidden)
      write(c.id+'-'+route+'-initial.png',maskPNG(mask,w,h))
      let metrics=initial, accepted=initial.accept?{metrics,maskSha256:sha(mask),...info()}:null, operations=0
      if(accepted)write(c.id+'-'+route+'-accepted.png',maskPNG(mask,w,h))
      while(!metrics.exact){
        const stroke=nextStroke(mask,target,forbidden,w,h,metrics)
        assert.ok(stroke,c.id+' found an outstanding error')
        await run('selection.paint_mask',{assetId,mode:stroke.mode,points:stroke.points})
        for(const i of stroke.cells)mask[i]=stroke.mode==='add'?1:0
        metrics=measure(mask,target,forbidden)
        if(!accepted&&metrics.accept){
          assert.deepEqual(await readMask(),mask,c.id+' acceptance mask from engine')
          accepted={metrics,maskSha256:sha(mask),...info()}
          write(c.id+'-'+route+'-accepted.png',maskPNG(mask,w,h))
        }
        assert.ok(++operations<=mask.length,c.id+' repair failed to converge')
      }
      const exact=await readMask()
      assert.deepEqual(exact,target,c.id+' exact mask from engine')
      assert.equal((await call('render.preview',{assetId})).result.data,original,c.id+' original artwork changed')
      write(c.id+'-'+route+'-exact.png',maskPNG(mask,w,h))
      row.routes[route]={geometry,initial,atAcceptance:accepted,atExact:{metrics,maskSha256:sha(exact),...info()},
        commandLog:trace,sdkToolTiming:timing()}
    }
    report.cases.push(row)
  }
  print('reference-part-efficiency.json',report)
  console.table(report.cases.flatMap(c=>Object.entries(c.routes).map(([route,r])=>({case:c.id,route,
    initial:r.initial?`${r.initial.tp}/${r.initial.target} (+${r.initial.fp})`:r.abstain,
    geometry:r.geometry.positions,acceptedWrites:r.atAcceptance?.selectionWrites,exactWrites:r.atExact?.selectionWrites,
    exactAdd:r.atExact?.addWrites,exactSubtract:r.atExact?.subtractWrites}))))
}finally{
  sdk.close()
  rmSync(temp,{recursive:true,force:true})
}
