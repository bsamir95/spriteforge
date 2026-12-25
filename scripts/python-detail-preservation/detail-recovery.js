// Source-only research bridge; existing approximate grid and workflow SDK do all writes.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {decode,set,color} from '../../core/raster.js'
const hash=b=>createHash('sha256').update(b).digest('hex')
const hex=b=>'#'+Buffer.from(b).toString('hex')
const raster=b=>decode(Buffer.from(b,'base64'),512)
const exact=(a,b)=>a.w===b.w&&a.h===b.h&&a.data.equals(b.data)
const reviewHash=p=>hash(JSON.stringify([p.sourceSha256,p.majoritySha256,p.width,p.height,p.scale,p.crop,p.palette,p.marks]))
const keys=(o,k)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).sort().join()===k.sort().join()
export function buildDetailPacket(source,majority,candidate,palette,marks){
 const {scale,crop:c}=candidate,crop=[c.x,c.y,c.width,c.height]
 const p={width:source.w,height:source.h,scale,crop,source:source.data.toString('base64'),majority:majority.data.toString('base64'),
  sourceSha256:hash(source.data),majoritySha256:hash(majority.data),palette:[...palette],marks:structuredClone(marks)}
 p.reviewSha256=reviewHash(p);return p
}
export function validateDetailEvidence(packet,out){
 const {width:w,height:h,scale:k,crop,palette,marks}=packet,[left,top,cw,ch]=crop
 const s=Buffer.from(packet.source,'base64'),m=Buffer.from(packet.majority,'base64'),nw=cw/k,nh=ch/k
 assert.ok([w,h,k,...crop].every(Number.isInteger)&&w>0&&h>0&&w<=512&&h<=512&&k>=2&&k<=16&&left>=0&&top>=0&&nw>=3&&nh>=3&&cw%k===0&&ch%k===0&&left+cw<=w&&top+ch<=h)
 assert.equal(s.length,w*h*4);assert.equal(m.length,nw*nh*4)
 assert.equal(hash(s),packet.sourceSha256);assert.equal(hash(m),packet.majoritySha256);assert.equal(reviewHash(packet),packet.reviewSha256)
 assert.ok(Array.isArray(palette)&&palette.length>0&&palette.length<=256&&new Set(palette).size===palette.length&&palette.every(x=>/^#[0-9a-f]{6}$/.test(x)))
 assert.ok(keys(out,['operation','reviewSha256','edits'])&&out.operation==='reviewed-minority-rgb'&&out.reviewSha256===packet.reviewSha256)
 assert.ok(Array.isArray(marks)&&marks.length>=1&&marks.length<=4&&Array.isArray(out.edits)&&out.edits.length===marks.length)
 const seen=new Set()
 for(let i=0;i<marks.length;i++){
  const mark=marks[i],e=out.edits[i]
  assert.ok(Array.isArray(mark)&&mark.length===3&&Array.isArray(e)&&e.length===6)
  const [sx,sy,expected]=mark,[x,y,from,to,votesMajor,votesMinor]=e
  assert.ok(Number.isInteger(sx)&&Number.isInteger(sy)&&sx>=left&&sy>=top&&sx<left+cw&&sy<top+ch&&/^#[0-9a-f]{8}$/.test(expected))
  assert.equal(x,Math.floor((sx-left)/k));assert.equal(y,Math.floor((sy-top)/k))
  const cell=y*nw+x
  assert.ok(!seen.has(cell));seen.add(cell)
  assert.equal(to,expected)
  assert.equal(hex(s.subarray((sy*w+sx)*4,(sy*w+sx+1)*4)),expected)
  assert.equal(hex(m.subarray(cell*4,(cell+1)*4)),from)
  assert.ok(from!==to&&from.endsWith('ff')&&to.endsWith('ff')&&palette.includes(from.slice(0,7))&&palette.includes(to.slice(0,7)))
  let major=0,minor=0
  for(let j=top+y*k;j<top+(y+1)*k;j++)for(let a=left+x*k;a<left+(x+1)*k;a++){
   const px=hex(s.subarray((j*w+a)*4,(j*w+a+1)*4));assert.ok(px.endsWith('ff'),'mixed alpha cell')
   major+=+(px===from);minor+=+(px===to)
  }
  assert.ok(major*2>k*k&&minor>=2&&minor*2<k*k)
  assert.equal(major,votesMajor);assert.equal(minor,votesMinor)
 }
 return out.edits.map(e=>[...e])
}
export function pythonDetailEvidence(packet,python='python3'){
 const run=spawnSync(python,['-I','-B',fileURLToPath(new URL('./detail-evidence.py',import.meta.url))],{input:JSON.stringify(packet),encoding:'utf8',timeout:5000,maxBuffer:65536})
 assert.equal(run.status,0,run.stderr||String(run.error));return JSON.parse(run.stdout)
}
export async function reviewMajority(app,{sourcePng,scale}){
 assert.ok(Buffer.isBuffer(sourcePng)&&sourcePng.length<=1048576,'Use a bounded native source PNG')
 const source=raster(sourcePng),data=sourcePng.toString('base64')
 const inspect=await app.call('pixel_refinement.approx_grid_inspect',{data}),version=inspect.version,r=inspect.result
 assert.equal(r.sourceSha256,hash(sourcePng))
 // Ambiguous harmonics are not auto-resolved in this pilot.
 assert.ok(r.status==='candidate'&&r.candidates.length===1&&r.candidates[0].scale===scale,'No single reviewed approximate grid candidate')
 const candidate=r.candidates[0],review=await app.call('pixel_refinement.approx_grid_preview',{data,candidate,expectedVersion:version})
 assert.equal(review.version,version);const majority=raster(review.result.data)
 const createMajority=async()=>{
  const saved=await app.call('pixel_refinement.approx_grid_create_copy',{data,candidate,expectedVersion:version,fingerprint:review.result.fingerprint,acknowledgeLoss:true,name:'Reviewed majority baseline'})
  assert.equal(saved.result.outputSha256,hash(majority.data))
  return saved.result.assetId
 }
 return {source,majority,candidate,loss:review.result.loss,sourceSha256:review.result.sourceSha256,reviewVersion:version,createMajority}
}
const assetMetadata=a=>Object.fromEntries(['width','height','anchor','pivot','collision','pixelScale','worldScale','tileSize','perspective','layers','frames','protectedRegions'].map(k=>[k,a[k]]))
export async function prepareDetailCopy(app,{sourcePng,scale,baselineAssetId,marks,python='python3'}){
 // Reverify actual original source and majority against current project, not caller's PNG.
 const r=await reviewMajority(app,{sourcePng,scale})
 const inspected=await app.call('asset.inspect',{assetId:baselineAssetId}),a=inspected.result.asset,version=inspected.version
 assert.equal(version,r.reviewVersion,'Project changed during source review')
 assert.ok(a.width===r.majority.w&&a.height===r.majority.h&&a.frames.length===1&&Object.keys(a.frames[0].overrides).length===0&&!a.hasSelection&&!a.skeleton&&!a.rigs?.length&&!a.grid&&!a.tileset&&!a.directionSet&&!a.styleFamily&&!a.sceneStage&&!a.materialMasks?.length&&!a.buildingConstruction&&!a.modularComponent&&!a.atlasId&&!a.terrainPath&&!a.approved&&a.layers.length===1,'Only untouched standalone majority raster allowed')
 const l=a.layers[0]
 assert.ok(l.visible&&!l.locked&&l.x===0&&l.y===0&&l.opacity===1&&l.blend==='normal'&&!l.hasMask&&!l.hasNativeContour&&!l.attachment&&!l.vector&&!l.mesh,'Hidden, occupied or posed raster cannot be edited')
 const read=async(tool,args={})=>{const q=await app.call(tool,args);assert.equal(q.version,version,'Project changed during review');return q.result}
 assert.equal((await read('protected_regions.list',{assetId:baselineAssetId})).regions.length,0,'Protected raster cannot be edited by this pilot')
 assert.ok(exact(raster((await read('render.preview',{assetId:baselineAssetId})).data),r.majority),'Existing baseline differs from reviewed majority')
 assert.ok(exact(raster((await read('render.preview',{assetId:baselineAssetId,layerId:l.id})).data),r.majority),'Occupied baseline differs')
 const provenance=JSON.parse(a.provenance??'null')
 assert.equal(provenance?.format,'spriteforge.approx-pixel-grid.v1');assert.equal(provenance.sourceSha256,r.sourceSha256);assert.equal(provenance.outputSha256,hash(r.majority.data))
 const style=(await read('style.get')).style
 assert.ok(style.locked,'Use a locked project palette')
 const packet=buildDetailPacket(r.source,r.majority,r.candidate,style.palette.map(c=>c.toLowerCase()),marks)
 const output=pythonDetailEvidence(packet,python),edits=validateDetailEvidence(packet,output)
 const expected={...r.majority,data:Buffer.from(r.majority.data)}
 for(const [x,y,from,to] of edits)set(expected,x,y,color(to))
 const steps=[{tool:'asset.duplicate',as:'candidate',args:{assetId:baselineAssetId,name:'Reviewed minority detail copy'}},...edits.map(([x,y,from,to])=>({tool:'draw.stroke',args:{assetId:'$candidate.assetId',layerId:l.id,kind:'pencil',points:[[x,y]],color:to.slice(0,7)}}))]
 const p=await app.call('workflow.preview',{steps,expectedVersion:version,importantAliases:['candidate']})
 assert.equal(p.version,version);assert.ok(p.result.reviewToken&&exact(raster(p.result.data),expected),'Native review differs from expected exact RGB edit')
 const commit=async()=>{
  const saved=await app.call('workflow.batch',{steps,expectedVersion:version,reviewToken:p.result.reviewToken,importantAliases:['candidate']}),assetId=saved.result.assetId
  const after=raster((await app.call('render.preview',{assetId})).result.data)
  assert.ok(exact(after,expected))
  assert.ok(exact(raster((await app.call('render.preview',{assetId:baselineAssetId})).result.data),r.majority))
  assert.deepEqual(assetMetadata((await app.call('asset.inspect',{assetId})).result.asset),assetMetadata(a))
  assert.deepEqual((await app.call('asset.inspect',{assetId:baselineAssetId})).result.asset,a)
  return {assetId,after}
 }
 return {before:r.majority,expected,packet,edits,commit,loss:r.loss}
}
