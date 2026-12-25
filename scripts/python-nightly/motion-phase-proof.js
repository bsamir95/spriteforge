// Frozen native Run phase evidence. No artwork is changed; the deliberately
// blank boundary control is evaluated only in memory at the isolated worker.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {spawnSync} from 'node:child_process'
import {resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {PNG} from 'pngjs'
import {clipOrder,clipSettings} from '../../core/clips.js'
import {findAsset} from '../../core/store.js'

const source='sample/scene-native-cultivation-pro/evidence/scene-cultivation-combined.spriteforge'
const run='sample/character-native-action-pro/run'
const sha=buf=>createHash('sha256').update(buf).digest('hex')
const transition=(a,b,from,to)=>{
  let n=0,changed=0
  for(let i=0;i<a.length;i+=4){
    if(!a[i+3]&&!b[i+3])continue
    n++
    if(!a.subarray(i,i+4).equals(b.subarray(i,i+4)))changed++
  }
  return {from,to,coveredPixels:n,changedPixels:changed,changedFraction:n?Number((changed/n).toFixed(6)):null}
}
function translateRight(bytes,width,height,delta){
  const shifted=Buffer.alloc(bytes.length)
  for(let y=0;y<height;y++)
    bytes.copy(shifted,(y*width+delta)*4,y*width*4,(y*width+width-delta)*4)
  return shifted
}
const options=phases=>({mode:'motion',loop:true,binaryAlpha:true, ...(phases?{phases}:{})})
function worker(python,frames,indices,width,height,opts){
  const r=spawnSync(python,['-I','-B','-u','plugins/python-analysis/worker.py'],{
    input:JSON.stringify({command:'review',width,height,frames:frames.map((rgba,i)=>({index:indices[i],rgba:rgba.toString('base64'),sha256:sha(rgba)})),options:opts}),
    encoding:'utf8',timeout:5000,maxBuffer:65536
  })
  return r
}
export async function phaseProof(python){
  const keys=['SPRITEFORGE_PYTHON_ANALYSIS','SPRITEFORGE_PYTHON_EXECUTABLE','SPRITEFORGE_PLUGINS']
  const saved=Object.fromEntries(keys.map(k=>[k,process.env[k]]))
  Object.assign(process.env,{SPRITEFORGE_PYTHON_ANALYSIS:'1',SPRITEFORGE_PYTHON_EXECUTABLE:python,SPRITEFORGE_PLUGINS:''})
  let engine
  try{
    const {Engine}=await import('../../core/index.js')
    engine=new Engine(':memory:')
    const bytes=readFileSync(source),sourceHash=sha(bytes)
    const authored=JSON.parse(readFileSync(run+'/run-proof.json')), art=JSON.parse(readFileSync(run+'/run-art-proof.json'))
    const phases=authored.frames.map(f=>f.phase)
    assert.deepEqual(phases,['contact','compression','push-off','suspension','contact','compression','push-off','suspension'])
    const call=async(tool,args)=>{const r=await engine.execute(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r.result}
    const {id:projectId}=await call('project.import_file',{data:bytes.toString('base64')})
    const before=engine.store.load(projectId)
    const counts=()=>['projects','revisions','blobs','audit'].map(t=>engine.store.db.prepare('select count(*) n from '+t).get().n)
    const initialCounts=counts()
    const rows={}, shiftedControls={}
    let control
    for(const [direction,assetId] of Object.entries(art.group)){
      const a=findAsset(before.p,assetId),indices=clipOrder(a,'run'),clip=clipSettings(a,'run')
      assert.equal(clip.loop,true);assert.equal(clip.direction,direction)
      assert.deepEqual(indices,art.records[direction].frames.map(f=>f.frame))
      assert.deepEqual(art.records[direction].frames.map(f=>f.phase),phases)
      const rgba=indices.map((i,pos)=>{
        const original=engine.store.render(a,i).data
        const png=readFileSync(run+'/'+direction+'-run-'+pos+'.png')
        assert.equal(sha(png),art.records[direction].frames[pos].hash)
        const decoded=PNG.sync.read(png)
        assert.equal(decoded.width,a.width);assert.equal(decoded.height,a.height)
        assert.deepEqual(original,decoded.data,'native archive render differs from authored evidence')
        return original
      })
      const args={projectId,assetId,frames:indices}
      const old=(await call('python_analysis.review',{...args,options:options()})).analysis
      const result=(await call('python_analysis.review',{...args,options:options(phases)})).analysis
      assert.deepEqual(result.sources,indices.map((index,i)=>({index,rgbaSha256:sha(rgba[i])})))
      assert.deepEqual(old.sources,result.sources)
      const b=result.report.boundary,c=b.phaseComparison
      assert.equal(c.status,'measured');assert.equal(c.reason,null)
      assert.equal(c.fromPhase,'suspension');assert.equal(c.toPhase,'contact')
      const expected=transition(rgba[3],rgba[4],indices[3],indices[4])
      assert.deepEqual(c.samples,[expected])
      const seam=transition(rgba[7],rgba[0],indices[7],indices[0])
      for(const [key,val] of Object.entries(seam))assert.equal(b[key],val)
      assert.equal(b.interiorMedian,expected.changedFraction)
      assert.equal(b.interiorMAD,0);assert.equal(b.outlierCandidate,false)
      assert.deepEqual({...old.report,boundary:null},{...result.report,boundary:null},'phase feature must not alter unrelated checks')
      rows[direction]={indices,sourceRgbaSha256:result.sources.map(x=>x.rgbaSha256),old:old.report.boundary,phaseAware:b}
      // Controlled seam displacement in native pixels. Keep all untouched
      // authored frames, including the independent 3→4 comparison, immutable.
      shiftedControls[direction]={}
      for(const shift of [1,2]){
        const altered=rgba.map((f,i)=>i===7?translateRight(f,a.width,a.height,shift):f)
        const p=worker(python,altered,indices,a.width,a.height,options(phases))
        assert.equal(p.status,0,p.stderr||String(p.error))
        const measured=JSON.parse(p.stdout).report.boundary
        assert.deepEqual(measured.phaseComparison.samples,[expected])
        const expectedShift=transition(altered[7],altered[0],indices[7],indices[0])
        assert.equal(measured.changedFraction,expectedShift.changedFraction)
        if(shift===2)assert.equal(measured.outlierCandidate,true)
        shiftedControls[direction][shift]={changedFraction:measured.changedFraction,threshold:measured.reviewThreshold,candidate:measured.outlierCandidate}
      }
      if(!control)control={rgba,indices,width:a.width,height:a.height,args}
    }
    // Compare negative controls to exactly the same real source bytes, not new art.
    const {rgba,indices,width,height,args}=control
    const blank=Buffer.alloc(rgba[7].length)
    const damaged=rgba.map((f,i)=>i===7?blank:f)
    const readReport=(frames,labels)=>{
      const p=worker(python,frames,indices,width,height,options(labels));assert.equal(p.status,0,p.stderr||String(p.error));return JSON.parse(p.stdout).report.boundary
    }
    const corrupt=readReport(damaged,phases)
    assert.equal(corrupt.changedFraction,1);assert.equal(corrupt.outlierCandidate,true)
    assert.deepEqual(corrupt.phaseComparison.samples,rows.down.phaseAware.phaseComparison.samples)
    const missing=Array.from({length:8},(_,i)=>'different-'+i)
    const abstain=(await call('python_analysis.review',{...args,options:options(missing)})).analysis.report.boundary
    assert.equal(abstain.phaseComparison.status,'abstain');assert.equal(abstain.phaseComparison.reason,'insufficient-independent-pair')
    assert.deepEqual(abstain.phaseComparison.samples,[]);assert.equal(abstain.outlierCandidate,null)
    // Only pair sharing seam endpoints; not independent even if its labels match.
    const edgeLabels=['a','a','c','d','e','f','a','a']
    const overlap=readReport(rgba,edgeLabels)
    assert.equal(overlap.phaseComparison.status,'abstain')
    assert.equal(overlap.phaseComparison.samples.length,0)
    // All identical metadata: greedy disjoint interior pairs, never count one frame twice.
    const allSame=readReport(rgba,Array(8).fill('hold'))
    assert.deepEqual(allSame.phaseComparison.samples.map(s=>[s.from,s.to]),[[indices[1],indices[2]],[indices[3],indices[4]],[indices[5],indices[6]]])
    const emptyComparison=readReport(rgba.map((f,i)=>i===3?blank:f),phases)
    assert.equal(emptyComparison.phaseComparison.status,'abstain')
    const emptySeam=readReport(rgba.map((f,i)=>i===0||i===7?blank:f),phases)
    assert.equal(emptySeam.phaseComparison.reason,'empty-boundary')
    assert.equal(emptySeam.outlierCandidate,null)
    let rejected=0
    for(const opts of [
      {...options(phases),loop:false},options(['contact','suspension']),options([...phases.slice(0,7),'bad phase']),
      options([...phases.slice(0,7),'a'.repeat(33)]),{...options(),phases:null}
    ]){
      assert.equal((await engine.execute('python_analysis.review',{...args,options:opts})).ok,false)
      assert.equal(worker(python,rgba,indices,width,height,opts).status,4)
      rejected++
    }
    assert.deepEqual(engine.store.load(projectId),before)
    assert.deepEqual(counts(),initialCounts)
    assert.equal(sha(readFileSync(source)),sourceHash)
    return {
      sourceHash,authoredPhases:phases,rows,summary:{
        directionCount:Object.keys(rows).length,authoredNativeFrames:Object.keys(rows).length*8,
        legacyWarnings:Object.values(rows).filter(x=>x.old.outlierCandidate).length,
        phaseAwareWarnings:Object.values(rows).filter(x=>x.phaseAware.outlierCandidate).length,
      },controls:{corrupt,abstain,overlap,allSame,emptyComparison,emptySeam,rejected,shiftedControls,
        shiftedOnePixelWarnings:Object.values(shiftedControls).filter(v=>v[1].candidate).length,
        shiftedTwoPixelWarnings:Object.values(shiftedControls).filter(v=>v[2].candidate).length},
      sourceUnchanged:true,readOnly:true,
      interpretation:'Declared same-phase pairs give transition evidence; no phase inference, body-part diagnosis or artistic acceptance.'
    }
  }finally{
    engine?.store.db.close()
    for(const k of keys)if(saved[k]===undefined)delete process.env[k];else process.env[k]=saved[k]
  }
}

if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  console.log(JSON.stringify(await phaseProof(process.env.SPRITEFORGE_TEST_PYTHON||'python3'),null,2))
}
