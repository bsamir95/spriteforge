import assert from 'node:assert/strict'
import test from 'node:test'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
const py=process.env.SPRITEFORGE_TEST_PYTHON||'python3'
const sha=b=>createHash('sha256').update(b).digest('hex')
const run=(req)=>spawnSync(py,['-B','scripts/critic-refinement/critic_detector.py'],{input:JSON.stringify(req),encoding:'utf8',timeout:15000,maxBuffer:256*1024})
const A='#3e6548',B='#58804d',C='#28483d',D='#c2b68c'
const rgb=(hex)=>Buffer.from(hex.slice(1),'hex')
function fixture(w=13,h=w){
 const rgba=Buffer.alloc(w*h*4),review=Buffer.alloc(w*h,1),protectedPixels=Buffer.alloc(w*h)
 function put(x,y,c,a=255){rgb(c).copy(rgba,4*(y*w+x));rgba[4*(y*w+x)+3]=a}
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)put(x,y,A)
 function request({palette=[A,B,C],complaints=['isolated-color']}={}){
  return {version:1,source:{sha256:sha(rgba),width:w,height:h},rgbaBase64:rgba.toString('base64'),reviewMaskBase64:review.toString('base64'),protectedMaskBase64:protectedPixels.toString('base64'),palette,complaints}
 }
 return {rgba,review,protectedPixels,put,request,w,h}
}
const result=(request)=>{const r=run(request);assert.equal(r.status,0,r.stderr||String(r.error));return JSON.parse(r.stdout)}

test('Python evidence-only critic binds exact source/region and emits core-compatible sorted strong-consensus commands',()=>{
 const f=fixture();f.put(4,4,B);f.put(8,9,B);f.put(9,10,C)
 // C shares only the diagonal neighbour B, so it also qualifies as the
 // second isolated point; simultaneous operations don't alter source evidence.
 const req=f.request({complaints:['isolated-color','shape','facet']});const prior=Buffer.from(f.rgba)
 const a=result(req),b=result(req)
 assert.deepEqual(a,b)
 assert.deepEqual(f.rgba,prior)
 assert.equal(a.reviewMaskSha256,sha(f.review))
 assert.equal(a.evidence.protectedMaskSha256,sha(f.protectedPixels))
 assert.deepEqual(a.command,{version:1,operation:'recolor-isolated-pixel',source:req.source,reviewMaskSha256:sha(f.review),edits:[
  {x:4,y:4,from:B,to:A},{x:8,y:9,from:B,to:A},{x:9,y:10,from:C,to:A}
 ]})
 assert.deepEqual(a.evidence.pixelContexts.map(e=>e.neighborSupport),[8,7,7])
 assert.equal(a.evidence.automaticArtScore,false)
 assert.equal(a.evidence.sourceMutated,false)
 assert.deepEqual(a.abstentions,[{code:'shape',reason:'unsupported-complaint'},{code:'facet',reason:'unsupported-complaint'}])
})

test('critic preserves deliberate small/connected detail, guarded highlight, rim, mask, antialias and material boundaries',()=>{
 // Separate controlled inputs so any positive edit cannot hide the negative.
 const cases=[
  ['connected thin detail',f=>{f.put(6,6,B);f.put(6,7,B)},'connectedDetail'],
  ['protected tiny highlight',f=>{f.put(6,6,B);f.protectedPixels[6*f.w+6]=1},'protectedNeighborhood'],
  ['near protected detail',f=>{f.put(6,6,B);f.protectedPixels[7*f.w+7]=1},'protectedNeighborhood'],
  ['canvas edge',f=>f.put(0,6,B),'border'],
  ['transparent silhouette',f=>{f.put(6,6,B);f.put(6,7,A,0)},'nonOpaqueNeighborhood'],
  ['partial alpha neighborhood',f=>{f.put(6,6,B);f.put(6,7,A,128)},'nonOpaqueNeighborhood'],
  ['outside editable material region',f=>{f.put(6,6,B);f.review[7*f.w+6]=0},'outsideReviewedRegion'],
  ['unknown source color',f=>f.put(6,6,D),'paletteMismatch'],
  ['foreign neighbor material color',f=>{f.put(6,6,B);f.put(6,7,D)},'paletteMismatch'],
  ['mixed ambiguous support',f=>{f.put(6,6,B);f.put(6,7,C);f.put(7,7,C)},'ambiguousNeighborhood']
 ]
 for(const [name,arrange,reason] of cases){
  const f=fixture();arrange(f);const r=result(f.request());assert.equal(r.command,null,name)
  assert.ok(r.evidence.counts[reason]>0,name)
  assert.deepEqual(r.abstentions,[{code:'isolated-color',reason:'no-high-confidence-reviewed-isolated-pixel'}],name)
 }
 const f=fixture();f.put(6,6,B);const r=result(f.request({complaints:['shape','facet','lighting','geometry']}));assert.equal(r.command,null);assert.deepEqual(r.abstentions.map(x=>x.reason),Array(4).fill('unsupported-complaint'))
})

test('critic fails closed on stale/malformed input, strict binary masks and unknown fields; bounded command budget',()=>{
 const f=fixture();f.put(6,6,B)
 const mutations=[r=>r.source.sha256='0'.repeat(64),r=>r.version=true,r=>r.source.width=513,r=>r.rgbaBase64+='=',r=>r.reviewMaskBase64=Buffer.alloc(f.w*f.h,255).toString('base64'),r=>r.protectedMaskBase64=Buffer.alloc(f.w*f.h,2).toString('base64'),r=>r.palette=[A,A],r=>r.complaints=['arbitrary code'],r=>{r.shell='unexpected'},r=>{delete r.protectedMaskBase64}]
 for(const mutate of mutations){const r=f.request();mutate(r);const p=run(r);assert.equal(p.status,2,p.stderr);assert.equal(p.stdout,'')}
 const many=fixture(48,48)
 for(let y=2;y<46;y+=3)for(let x=2;x<46;x+=3)many.put(x,y,B)
 const r=result(many.request());assert.equal(r.command.edits.length,32)
 assert.equal(r.evidence.counts.actionable,225);assert.equal(r.evidence.counts.deferredBudget,193)
 assert.deepEqual(r.command.edits[0],{x:2,y:2,from:B,to:A})
})

test('actual Python command is byte/field-identical to JS core detector, accepted and source-safe',async()=>{
 const {createCriticSession}=await import('../scripts/critic-refinement/loop.js')
 const f=fixture(13);f.put(4,4,B);f.put(8,9,B);f.put(9,10,C);f.put(3,9,B);f.protectedPixels[3+9*f.w]=1
 const source={w:f.w,h:f.h,data:Buffer.from(f.rgba)},before=Buffer.from(source.data)
 const s=createCriticSession(source,{palette:[A,B,C],reviewedMask:f.review,protectedMask:f.protectedPixels})
 const evidence=result(f.request())
 assert.deepEqual(evidence.command,s.propose())
 const done=s.attempt(evidence.command)
 assert.equal(done.accepted,true);assert.equal(done.objective,0)
 assert.deepEqual(source.data,before)
 assert.deepEqual(s.snapshot().raster.data.subarray(4*(9*f.w+3),4*(9*f.w+3)+4),Buffer.from([...rgb(B),255]))
 assert.equal(done.artisticScore,null);assert.equal(done.reward,null)
})
