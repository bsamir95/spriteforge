// Source-only selective existing outline recolor, review mask + optional Python evidence.
// Writes use existing SDK workflow preview/batch; no runtime registry changes.
import assert from 'node:assert/strict'
import {studio} from '../../sdk.js'
import {bitmap,blit,decode,png,resize,set,color} from '../../core/raster.js'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
const root=resolve(fileURLToPath(new URL('../../',import.meta.url)))
const sha=b=>createHash('sha256').update(b).digest('hex')
const ras=b=>decode(Buffer.from(b,'base64'))
const pix=(b,i)=>i<0?'00000000':b.subarray(i*4,i*4+4).toString('hex')
const bytes=b=>Buffer.from(b,'base64')
const clone=b=>({...b,data:Buffer.from(b.data)})
const equality=(a,b)=>a.w===b.w&&a.h===b.h&&a.data.equals(b.data)
const exactFields=(a,keys)=>a&&Object.getPrototypeOf(a)===Object.prototype&&Object.keys(a).sort().join()===keys.sort().join()
export const reviewedPoints=[[19,5],[20,5],[18,6],[17,7],[15,8],[16,8],[14,9],[12,10],[13,10],[11,11],[10,12],[8,13],[7,14],[6,15],[4,16]]
const old='#342a32',replacement='#633e49',inside=['#94534d','#de9b70']
export function packet(before,owner,guard,review,palette){
 assert.equal(before.w,owner.w);assert.equal(before.h,owner.h)
 const {w:width,h:height}=before
 assert.ok(Number.isInteger(width)&&Number.isInteger(height)&&width>0&&height>0&&width<=256&&height<=256&&guard.length===width*height&&review.length===width*height&&before.data.length===width*height*4&&owner.data.length===width*height*4)
 assert.ok([...guard,...review].every(x=>x===0||x===1))
 assert.ok(Array.isArray(palette)&&new Set(palette).size===palette.length&&palette.length<=256&&palette.every(x=>/^#[a-f0-9]{6}$/.test(x))&&[old,replacement,...inside].every(c=>palette.includes(c)))
 const p={width,height,source:before.data.toString('base64'),owner:owner.data.toString('base64'),guard:Buffer.from(guard).toString('base64'),review:Buffer.from(review).toString('base64'),palette,from:old,to:replacement,inside}
 return {...p,digest:sha(JSON.stringify(p))}
}
export function validatedCandidates(p,r){
 assert.ok(exactFields(p,['width','height','source','owner','guard','review','palette','from','to','inside','digest']),'Invalid evidence packet')
 const {digest,...body}=p
 assert.equal(digest,sha(JSON.stringify(body)))
 assert.equal(p.from,old);assert.equal(p.to,replacement);assert.deepEqual(p.inside,inside)
 assert.ok(Array.isArray(p.palette)&&p.palette.length<=256&&new Set(p.palette).size===p.palette.length&&p.palette.every(x=>/^#[a-f0-9]{6}$/.test(x))&&[old,replacement,...inside].every(c=>p.palette.includes(c)),'Invalid approved palette')
 assert.ok(exactFields(r,['digest','edits'])&&r.digest===digest&&Array.isArray(r.edits))
 const {width:w,height:h}=p,[s,o,guard,review]=['source','owner','guard','review'].map(k=>bytes(p[k]))
 assert.ok(Number.isInteger(w)&&Number.isInteger(h)&&w>0&&h>0&&w<=256&&h<=256&&s.length===w*h*4&&o.length===w*h*4&&guard.length===w*h&&review.length===w*h)
 assert.ok([s,o,guard,review].every((b,i)=>b.toString('base64')===p[['source','owner','guard','review'][i]]),'Noncanonical evidence bytes')
 assert.ok([...guard,...review].every(x=>x===0||x===1)&&review.reduce((n,x)=>n+x,0)<=32,'Invalid or excessive review mask')
 const at=(x,y)=>x>=0&&x<w&&y>=0&&y<h?y*w+x:-1
 const ns=i=>{const x=i%w,y=Math.floor(i/w);return [at(x-1,y),at(x,y-1),at(x+1,y),at(x,y+1)]}
 const exterior=new Set(),stack=[]
 for(let i=0;i<w*h;i++)if(i%w===0||i%w===w-1||i<w||i>=w*(h-1))stack.push(i)
 while(stack.length){const i=stack.pop();if(i<0||exterior.has(i)||s[i*4+3])continue;exterior.add(i);stack.push(...ns(i))}
 const ext=i=>i<0||exterior.has(i)
 const eligible=[]
 const ink=p.from.slice(1)+'ff',m=p.inside.map(c=>c.slice(1)+'ff')
 for(let i=0;i<w*h;i++){
  if(!review[i]||guard[i]||pix(s,i)!==ink||pix(o,i)!==ink)continue
  const [L,U,R,D]=ns(i)
  if((ext(L)||ext(U))&&R>=0&&D>=0&&s[R*4+3]===255&&s[D*4+3]===255&&[R,D].some(j=>j>=0&&pix(s,j)===pix(o,j)&&m.includes(pix(o,j))))eligible.push(i)
 }
 const setEligible=new Set(eligible)
 const selected=eligible.filter(i=>{const x=i%w,y=Math.floor(i/w);for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if((dx||dy)&&setEligible.has(at(x+dx,y+dy)))return true;return false})
 const expected=selected.map(i=>({x:i%w,y:Math.floor(i/w),from:p.from,to:p.to}))
 assert.ok(expected.length<=32,'review must be bounded')
 assert.deepEqual(r.edits,expected,'Python result differs from independent JS geometry or mask')
 return expected
}
function detect(p,python='python3'){
 const r=spawnSync(python,['-I','-B',fileURLToPath(new URL('./detect.py',import.meta.url))],{input:JSON.stringify(p),encoding:'utf8',timeout:5000,maxBuffer:65536})
 assert.equal(r.status,0,r.stderr||String(r.error))
 return validatedCandidates(p,JSON.parse(r.stdout))
}
export async function restoreWell(app){
 const dir=join(root,'sample/native-quality/props')
 const data=readFileSync(join(dir,'well-candidate.sfasset.zip')).toString('base64')
 const preview=await app.call('editable_asset.preview',{data})
 const assetId=(await app.call('editable_asset.restore',{data,fingerprint:preview.result.fingerprint,expectedVersion:preview.version})).result.assetId
 const asset=(await app.call('asset.inspect',{assetId})).result.asset
 const palettes=new Set()
 for(const l of asset.layers){const b=ras((await app.call('render.preview',{assetId,layerId:l.id})).result.data);for(let i=0;i<b.data.length/4;i++)if(b.data[i*4+3])palettes.add('#'+pix(b.data,i).slice(0,6))}
 const palette=[...palettes].sort()
 await app.call('style.update',{patch:{locked:true,palette}})
 return {assetId,layerId:asset.layers[6].id,palette,points:reviewedPoints}
}
const meta=a=>Object.fromEntries(['width','height','anchor','pivot','collision','pixelScale','worldScale','tileSize','perspective','layers','frames'].map(k=>[k,a[k]]))
export async function prepare(app,{assetId,layerId,palette,points,python='python3'}){
 const call=(tool,args={})=>app.call(tool,{assetId,...args})
 const inspection=await call('asset.inspect'),a=inspection.result.asset,version=inspection.version,w=a.width,h=a.height,index=a.layers.findIndex(l=>l.id===layerId)
 assert.ok(index>=0&&a.frames.length===1&&!Object.keys(a.frames[0].overrides).length&&!a.skeleton&&!a.rigs?.length&&!a.grid&&!a.tileset&&!a.directionSet&&!a.styleFamily&&!a.sceneStage&&!a.hasSelection)
 assert.ok(a.layers.every(l=>l.x===0&&l.y===0&&l.visible&&l.opacity>0&&l.blend==='normal'&&!l.hasMask&&!l.vector&&!l.attachment&&!l.mesh)&&a.layers[index].opacity===1&&!a.layers[index].locked)
 const read=async(tool,args)=>{let r=await call(tool,args);assert.equal(r.version,version);return r.result}
 const style=await app.call('style.get');assert.equal(style.version,version);assert.ok(style.result.style.locked&&palette.every(c=>style.result.style.palette.some(p=>p.toLowerCase()===c)))
 const before=ras((await read('render.preview')).data),layers=[]
 for(const l of a.layers)layers.push(ras((await read('render.preview',{layerId:l.id})).data))
 const guard=new Uint8Array(w*h),review=new Uint8Array(w*h)
 assert.ok(Array.isArray(points)&&points.length<=32,'Invalid review points')
 for(const point of points){assert.ok(Array.isArray(point)&&point.length===2,'Each review point must be an exact coordinate')
  const [x,y]=point;assert.ok(Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<w&&y>=0&&y<h,'Review point outside canvas')
  const i=y*w+x;assert.equal(review[i],0,'Duplicate review coordinate');review[i]=1
 }
 const rectangle=(x,y,W,H)=>{for(let j=Math.max(0,y);j<Math.min(h,y+H);j++)for(let i=Math.max(0,x);i<Math.min(w,x+W);i++)guard[j*w+i]=1}
 for(const r of (await read('protected_regions.list')).regions){const b=r.bounds;rectangle(b.x,b.y,b.w,b.h)}
 if(a.anchor)rectangle(0,Math.max(0,Math.floor(a.anchor[1]*h)-2),w,h)
 if(a.pivot)rectangle(0,Math.max(0,Math.floor(a.pivot[1]*h)-2),w,h)
 if(a.collision)rectangle(a.collision.x,a.collision.y,a.collision.width,a.collision.height)
 for(let i=0;i<w*h;i++)if(layers.slice(index+1).some(l=>l.data[i*4+3]))guard[i]=1
 const p=packet(before,layers[index],guard,review,palette),edits=detect(p,python)
 if(!edits.length)return {status:'abstain',before,edits,packet:p}
 const expected=clone(before),ownerExpected=clone(layers[index])
 for(const e of edits){set(expected,e.x,e.y,color(e.to));set(ownerExpected,e.x,e.y,color(e.to))}
 const steps=[{tool:'asset.duplicate',as:'draft',args:{assetId,name:a.name.slice(0,60)+' · reviewed roof ink'}},...edits.map(e=>({tool:'draw.stroke',args:{assetId:'$draft.assetId',layerId,kind:'pencil',points:[[e.x,e.y]],color:e.to}}))]
 const preview=await app.call('workflow.preview',{steps,expectedVersion:version,importantAliases:['draft']})
 assert.equal(preview.version,version);assert.ok(preview.result.reviewToken&&equality(ras(preview.result.data),expected))
 const commit=async()=>{
  const saved=await app.call('workflow.batch',{steps,expectedVersion:version,reviewToken:preview.result.reviewToken,importantAliases:['draft']})
  const id=saved.result.assetId,copy=async(tool,args={})=>(await app.call(tool,{assetId:id,...args})).result
  assert.ok(equality(ras((await copy('render.preview')).data),expected))
  assert.deepEqual(meta((await copy('asset.inspect')).asset),meta(a))
  for(let i=0;i<layers.length;i++)assert.ok(equality(ras((await copy('render.preview',{layerId:a.layers[i].id})).data),i===index?ownerExpected:layers[i]))
  assert.ok(equality(ras((await call('render.preview')).result.data),before))
  assert.deepEqual((await call('asset.inspect')).result.asset,a)
  return {assetId:id,after:expected}
 }
 return {status:'review-required',before,expected,packet:p,edits,commit}
}
export async function runPilot(out,python='python3'){
 mkdirSync(out,{recursive:true})
 const app=studio({database:':memory:'})
 try{
  const source=await restoreWell(app),r=await prepare(app,{...source,python})
  assert.deepEqual(r.edits.map(e=>[e.x,e.y]),reviewedPoints.slice(0,-1))
  const saved=await r.commit(),read=async id=>ras((await app.call('render.preview',{assetId:id})).result.data)
  const after=await read(saved.assetId);assert.ok(equality(after,r.expected))
  await app.call('history.undo');await assert.rejects(()=>app.call('asset.inspect',{assetId:saved.assetId}))
  assert.ok(equality(await read(source.assetId),r.before))
  const repeat=await prepare(app,{...source,python}),next=await repeat.commit()
  const archive=(await app.call('editable_asset.export',{assetId:next.assetId})).result.data,pre=await app.call('editable_asset.preview',{data:archive}),copy=(await app.call('editable_asset.restore',{data:archive,fingerprint:pre.result.fingerprint,expectedVersion:pre.version})).result.assetId
  assert.ok(equality(await read(copy),after))
  const sceneDir=join(root,'sample/native-quality/scene-combined')
  const sceneBytes=readFileSync(join(sceneDir,'after.png')),scene=decode(sceneBytes),sceneAfter=clone(scene)
  const placement=JSON.parse(readFileSync(join(sceneDir,'proof.json'))).placements.find(p=>p.name==='well'); placement.x-=placement.anchor[0];placement.y-=placement.anchor[1]
  for(const e of r.edits){const idx=(placement.y+e.y)*scene.w+placement.x+e.x;assert.equal(pix(scene.data,idx),e.from.slice(1)+'ff','scene pixel must match native source');sceneAfter.data.set(color(e.to),idx*4)}
  const crop=(b,x,y,w,h)=>{const c=bitmap(w,h);for(let j=0;j<h;j++)b.data.copy(c.data,j*w*4,((y+j)*b.w+x)*4,((y+j)*b.w+x+w)*4);return c}
  const beforeCrop=crop(scene,placement.x-8,placement.y-8,68,72),afterCrop=crop(sceneAfter,placement.x-8,placement.y-8,68,72)
  const board=bitmap(68*2+6,72);blit(board,beforeCrop,0,0);blit(board,afterCrop,74,0)
  const mask=bitmap(r.before.w,r.before.h)
  for(const e of r.edits)set(mask,e.x,e.y,[255,255,255,255])
  for(let i=0;i<after.data.length;i+=4)assert.equal(after.data[i+3],r.before.data[i+3])
  const files={'well-before.png':png(r.before),'well-after.png':png(after),'changed-mask.png':png(mask),'context-before-after-1x.png':png(board),'context-before-after-4x.png':png(resize(board,board.w*4,board.h*4)),'context-before.png':sceneBytes,'context-after.png':png(sceneAfter),'well-reviewed.sfasset.zip':bytes(archive)}
  for(const [name,data] of Object.entries(files))writeFileSync(join(out,name),data)
  const report={scope:'Upper-left outer shingle ink only; reviewer-marked native patch, not automatic lighting or redraw',changedPixels:r.edits.length,edits:r.edits,sourceRgbaSha256:sha(r.before.data),afterRgbaSha256:sha(after.data),sceneBeforeSha256:sha(sceneBytes),sceneChangedPixels:r.edits.length,sceneProofScope:'exact existing scene raster substitution at verified visible placement pixels, not engine runtime',sourceExact:true,alphaExact:true,otherLayersExact:true,metadataExact:true,undoExact:true,portableExact:true,artisticScore:null,reward:null,secondCategory:'Copper can deliberately not applied: rim and spout ownership/outline thickness ambiguous',productionChanged:false}
  writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
  return report
 }finally{app.close()}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)console.log(await runPilot(resolve(process.argv[2]??'sample/python-selective-outline'),process.env.SPRITEFORGE_TEST_PYTHON??'python3'))
