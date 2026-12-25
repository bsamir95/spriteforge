// Research only: Python proposes, existing SDK draw/workflow operations commit.
// No runtime dependency, free-form reviewer commands, or inferred artist reward.
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
import {decode,set,color} from '../../core/raster.js'
const hash=x=>createHash('sha256').update(x).digest('hex')
const bytes=x=>Buffer.from(x,'base64')
const raster=x=>decode(bytes(x))
const exact=(a,b)=>a.data.equals(b.data)&&a.w===b.w&&a.h===b.h
const fields=(o,keys)=>o&&Object.getPrototypeOf(o)===Object.prototype&&Object.keys(o).sort().join()===keys.sort().join()
const neighbors=(i,w,h)=>[i%w?i-1:null,i%w<w-1?i+1:null,i>=w?i-w:null,i<w*(h-1)?i+w:null].filter(x=>x!==null)
const digest=(s,o,r,p,w,h,palette)=>hash(Buffer.concat([s,o,r,p,Buffer.from(`${w},${h};${palette.join(',')}`)]))
function exterior(src,w,h){
 const seen=new Set(),todo=[]
 for(let i=0;i<w*h;i++)if(i%w===0||i%w===w-1||i<w||i>=w*(h-1))todo.push(i)
 while(todo.length){const i=todo.pop();if(seen.has(i)||src[i*4+3])continue;seen.add(i);todo.push(...neighbors(i,w,h))}
 return seen
}
export function validateStructuralProposal(packet,proposal){
 const {width:w,height:h,palette}=packet,n=w*h
 const [s,o,r,p]=['source','owner','review','protected'].map(k=>bytes(packet[k]))
 assert.ok(w>=3&&h>=3&&w<=256&&h<=256&&s.length===n*4&&o.length===n*4&&r.length===n&&p.length===n&&[...r,...p].every(x=>x===0||x===1))
 assert.equal(packet.digest,digest(s,o,r,p,w,h,palette))
 assert.ok(fields(proposal,['digest','operation','edits'])&&proposal.digest===packet.digest&&proposal.operation==='fill-exterior-notch')
 assert.ok(Array.isArray(proposal.edits)&&proposal.edits.length<=4)
 const outside=exterior(s,w,h),seen=[]
 for(const e of proposal.edits){
  assert.ok(fields(e,['x','y','color'])&&Number.isInteger(e.x)&&Number.isInteger(e.y)&&e.x>0&&e.y>0&&e.x<w-1&&e.y<h-1&&palette.includes(e.color))
  const i=e.y*w+e.x,ns=neighbors(i,w,h),support=ns.filter(j=>s[j*4+3]===255)
  assert.ok(r[i]&&!p[i]&&outside.has(i)&&!o[i*4+3]&&ns.length===4&&ns.every(j=>!p[j])&&support.length===3&&ns.filter(j=>s[j*4+3]===0).length===1)
  const c=Buffer.from(color(e.color))
  assert.ok(support.every(j=>s.subarray(j*4,j*4+4).equals(c)&&o.subarray(j*4,j*4+4).equals(c)))
  assert.ok(seen.every(a=>Math.abs(a.x-e.x)+Math.abs(a.y-e.y)>2));seen.push(e)
 }
 return proposal.edits.map(e=>({...e}))
}
export function pythonStructuralProposal(packet,python='python3'){
 const r=spawnSync(python,['-I','-B',fileURLToPath(new URL('./structural-detector.py',import.meta.url))],{input:JSON.stringify(packet),encoding:'utf8',timeout:5000,maxBuffer:65536})
 assert.equal(r.status,0,r.stderr||String(r.error))
 return JSON.parse(r.stdout)
}
export function buildStructuralPacket(src,owner,review,protectedMask,palette){
 const {w,h}=src
 assert.ok(owner.w===w&&owner.h===h&&w<=256&&h<=256&&review.length===w*h&&protectedMask.length===w*h)
 assert.ok(Array.isArray(palette)&&palette.length&&palette.length<=256&&palette.every(c=>/^#[0-9a-f]{6}$/.test(c)))
 const s=Buffer.from(src.data),o=Buffer.from(owner.data),r=Buffer.from(review),p=Buffer.from(protectedMask)
 return {width:w,height:h,source:s.toString('base64'),owner:o.toString('base64'),review:r.toString('base64'),protected:p.toString('base64'),palette:[...palette],digest:digest(s,o,r,p,w,h,palette)}
}
const metadata=a=>Object.fromEntries(['width','height','anchor','pivot','collision','pixelScale','worldScale','tileSize','perspective','layers','frames'].map(k=>[k,a[k]]))
export async function prepareStructuralEdit(app,{assetId,layerId,reviewMask,palette,python='python3'}){
 const call=(tool,args={})=>app.call(tool,{assetId,...args})
 const inspection=await call('asset.inspect'),version=inspection.version,a=inspection.result.asset
 const {width:w,height:h}=a,ownerIndex=a.layers.findIndex(l=>l.id===layerId)
 assert.ok(ownerIndex>=0&&a.frames.length===1&&Object.keys(a.frames[0].overrides).length===0&&!a.skeleton&&!a.rigs?.length&&!a.grid&&!a.tileset&&!a.directionSet&&!a.styleFamily&&!a.sceneStage&&!a.hasSelection)
 assert.ok(a.layers.every(l=>l.x===0&&l.y===0&&l.visible&&l.opacity===1&&l.blend==='normal'&&!l.hasMask&&!l.hasNativeContour&&!l.vector&&!l.attachment&&!l.mesh))
 assert.ok(!a.layers[ownerIndex].locked)
 const read=async(tool,args)=>{const r=await call(tool,args);assert.equal(r.version,version,'stale source');return r.result}
 const before=raster((await read('render.preview')).data)
 const layers=[]
 for(const l of a.layers)layers.push(raster((await read('render.preview',{layerId:l.id})).data))
 const styleRead=await app.call('style.get');assert.equal(styleRead.version,version);const style=styleRead.result.style
 assert.ok(style.locked&&palette.every(c=>style.palette.some(p=>p.toLowerCase()===c)))
 const protectedMask=new Uint8Array(w*h)
 // Conservative protection: block whole region bounds, and all ground/contact/collision rows.
 const guard=(x,y,W,H)=>{for(let j=Math.max(0,y);j<Math.min(h,y+H);j++)for(let i=Math.max(0,x);i<Math.min(w,x+W);i++)protectedMask[j*w+i]=1}
 for(const r of (await read('protected_regions.list')).regions){const b=r.bounds;assert.ok(b);guard(b.x,b.y,b.w,b.h)}
 if(a.anchor)guard(0,Math.max(0,Math.floor(a.anchor[1]*h)-2),w,h)
 if(a.pivot)guard(0,Math.max(0,Math.floor(a.pivot[1]*h)-2),w,h)
 if(a.collision)guard(a.collision.x,a.collision.y,a.collision.width,a.collision.height)
 // Never touch coordinates from siblings (including transparent composite ambiguity).
 for(let i=0;i<w*h;i++)if(layers.some((l,k)=>k!==ownerIndex&&l.data[i*4+3]))protectedMask[i]=1
 const packet=buildStructuralPacket(before,layers[ownerIndex],reviewMask,protectedMask,palette)
 const proposal=pythonStructuralProposal(packet,python),edits=validateStructuralProposal(packet,proposal)
 if(!edits.length)return {status:'abstained',before,packet,edits}
 const expected={...before,data:Buffer.from(before.data)},ownerExpected={...layers[ownerIndex],data:Buffer.from(layers[ownerIndex].data)}
 for(const e of edits){set(expected,e.x,e.y,color(e.color));set(ownerExpected,e.x,e.y,color(e.color))}
 const steps=[{tool:'asset.duplicate',as:'draft',args:{assetId,name:a.name.slice(0,66)+' · reviewed contour'}},...edits.map(e=>({tool:'draw.stroke',args:{assetId:'$draft.assetId',layerId,kind:'pencil',points:[[e.x,e.y]],color:e.color}}))]
 const preview=await app.call('workflow.preview',{steps,expectedVersion:version,importantAliases:['draft']})
 assert.equal(preview.version,version)
 assert.ok(preview.result.reviewToken&&exact(raster(preview.result.data),expected),'native preview differs')
 const commit=async()=>{
   const saved=await app.call('workflow.batch',{steps,expectedVersion:version,reviewToken:preview.result.reviewToken,importantAliases:['draft']})
   const copyId=saved.result.assetId
   const readCopy=async(tool,args={})=>(await app.call(tool,{assetId:copyId,...args})).result
   assert.ok(exact(raster((await readCopy('render.preview')).data),expected))
   assert.deepEqual(metadata((await readCopy('asset.inspect')).asset),metadata(a))
   for(let i=0;i<layers.length;i++)assert.ok(exact(raster((await readCopy('render.preview',{layerId:a.layers[i].id})).data),i===ownerIndex?ownerExpected:layers[i]))
   assert.ok(exact(raster((await call('render.preview')).result.data),before))
   return {assetId:copyId,after:expected,edits}
 }
 return {status:'review-required',before,expected,packet,edits,commit}
}
