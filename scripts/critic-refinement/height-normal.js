// Source-only authored height guide and tangent-space normal-map research.
import assert from 'node:assert/strict'
import {bitmap,decode,png,resize,blit} from '../../core/raster.js'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {studio} from '../../sdk.js'
const sha=b=>createHash('sha256').update(b).digest('hex')
const root=resolve(fileURLToPath(new URL('../../',import.meta.url)))
const rgb=(im,i)=>'#'+im.data.subarray(i*4,i*4+3).toString('hex')
const same=(a,b)=>assert.ok(a.w===b.w&&a.h===b.h&&a.data.length===b.data.length)
function inPolygon(x,y,p){
 let inside=false
 for(let i=0,j=p.length-1;i<p.length;j=i++){
  const [a,b]=p[i],[c,d]=p[j]
  if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside
 }
 return inside
}
export function authoredGuide(source,target,above,ramp,planes){
 same(source,target);for(const u of above)same(source,u)
 assert.ok(planes.length>0&&planes.length<255)
 const guide=bitmap(source.w,source.h),regions=new Uint8Array(source.w*source.h)
 for(const p of planes){
  assert.ok(p.name&&p.polygon.length>=3&&p.polygon.every(v=>v.length===2&&v.every(Number.isInteger)))
  assert.ok([p.base,p.dx,p.dy,...p.origin].every(Number.isFinite))
 }
 for(let i=0;i<regions.length;i++){
  if(target.data[i*4+3]!==255||above.some(u=>u.data[i*4+3])||!ramp.includes(rgb(target,i))||
   source.data.readUInt32BE(i*4)!==target.data.readUInt32BE(i*4))continue
  const x=i%source.w,y=Math.floor(i/source.w)
  const matches=planes.map((p,j)=>inPolygon(x+.5,y+.5,p.polygon)?j:-1).filter(j=>j!==-1)
  assert.ok(matches.length<=1,'Overlapping authored planes')
  if(!matches.length)continue
  const j=matches[0],p=planes[j],h=Math.round(p.base+p.dx*(x-p.origin[0])+p.dy*(y-p.origin[1]))
  assert.ok(h>=0&&h<=255,'Authored height out of range')
  guide.data.set([h,h,h,255],i*4);regions[i]=j+1
 }
 return {guide,regions}
}
export function normalsFromGuide(source,guide,regions,{depth=4,radius=1}={}){
 same(source,guide)
 assert.equal(regions.length,source.w*source.h)
 assert.ok(Number.isFinite(depth)&&depth>0&&depth<=8&&Number.isInteger(radius)&&radius>=1&&radius<=3)
 const {w,h}=source,normal=bitmap(w,h),known=bitmap(w,h)
 let knownPixels=0,visiblePixels=0
 for(let i=0;i<regions.length;i++){
  const k=i*4,a=guide.data[k+3]
  assert.ok((a===255||a===0)&&Boolean(a)===Boolean(regions[i]))
  if(a)assert.ok(source.data[k+3]===255&&guide.data[k]===guide.data[k+1]&&guide.data[k]===guide.data[k+2])
 }
 for(let i=0;i<regions.length;i++){
  const at=i*4,a=source.data[at+3];if(!a)continue
  visiblePixels++
  normal.data.set([128,128,255,a],at)
  const tag=regions[i];if(!tag)continue
  const x=i%w,y=Math.floor(i/w)
  const valid=(x,y)=>x>=0&&x<w&&y>=0&&y<h&&regions[y*w+x]===tag
  let ok=true
  for(let d=1;d<=radius;d++)if(!valid(x-d,y)||!valid(x+d,y)||!valid(x,y-d)||!valid(x,y+d))ok=false
  if(!ok)continue
  const scale=depth/(2*radius*255)
  const H=(x,y)=>guide.data[(y*w+x)*4]
  const gx=(H(x+radius,y)-H(x-radius,y))*scale,gy=(H(x,y+radius)-H(x,y-radius))*scale
  const n=Math.hypot(gx,gy,1)
  // Sprite raster y increases downward; normal Y+ is up.
  const encode=v=>Math.round((v+1)*127.5)
  normal.data.set([encode(-gx/n),encode(gy/n),encode(1/n),a],at)
  known.data.set([255,255,255,255],at);knownPixels++
 }
 return {normal,known,knownPixels,visiblePixels}
}
export async function runHeightPilot(out){
 const dir=join(root,'sample/native-quality/rock')
 mkdirSync(out,{recursive:true})
 const original=readFileSync(join(dir,'rock.png')),source=decode(original)
 const recipe=JSON.parse(readFileSync(join(dir,'recipe.json'))),palette=recipe.palette.map(c=>c.toLowerCase())
 const ramp=['#51505b','#6b6870','#8a8580','#ada49a','#d1c5b0']
 const planes=[
 {name:'Upper shelf, reviewed planar incline',polygon:[[7,11],[11,10],[12,7],[17,6],[20,7],[24,7],[26,9],[24,10],[22,10],[18,12],[15,12],[11,14],[8,13],[6,14]],origin:[13,8],base:110,dx:6,dy:12},
 {name:'Central recessed face, reviewed plane away from joints and rim',polygon:[[16,14],[24,14],[24,17],[22,19],[17,19],[15,17]],origin:[16,15],base:180,dx:-14,dy:4}
 ]
 const app=studio({database:':memory:'})
 try{
  const projectId=(await app.call('project.create',{name:'Authored Split Granite height test'})).result.id
  const full=(tool,args={})=>app.call(tool,{projectId,...args})
  const go=async(tool,args={})=>(await full(tool,args)).result
  const read=async(assetId,layerId)=>Buffer.from((await go('render.preview',{assetId,...(layerId?{layerId}:{})})).data,'base64')
  await go('style.update',{patch:{locked:true,palette,tileSize:32,pixelScale:1,worldScale:1}})
  const archive=readFileSync(join(dir,'candidate.sfasset.zip')).toString('base64')
  const pre=await full('editable_asset.preview',{data:archive})
  const {assetId}=await go('editable_asset.restore',{data:archive,fingerprint:pre.result.fingerprint,expectedVersion:pre.version})
  assert.deepEqual(await read(assetId),original)
  const A=(await go('asset.inspect',{assetId})).asset
  const target=decode(await read(assetId,A.layers[2].id)),above=[]
  for(const l of A.layers.slice(3))above.push(decode(await read(assetId,l.id)))
  const {guide,regions}=authoredGuide(source,target,above,ramp,planes)
  // The existing SDK relief has no per-plane labels: prevent derivative sampling across different planes.
  for(let i=0;i<regions.length;i++){
   if(!regions[i])continue
   const x=i%source.w,y=Math.floor(i/source.w)
   for(const [xx,yy] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(xx>=0&&xx<source.w&&yy>=0&&yy<source.h){
    const tag=regions[yy*source.w+xx];assert.ok(!tag||tag===regions[i],'Isolate authored planar guides before SDK relief')
   }
  }
  const g=await go('asset.create',{name:'Explicit reviewed shelf and central face height',width:source.w,height:source.h})
  await go('canvas.write_region',{assetId:g.assetId,layerId:g.asset.layers[0].id,x:0,y:0,width:source.w,height:source.h,rgba:guide.data.toString('base64')})
  const guideStored=await read(g.assetId)
  assert.deepEqual(decode(guideStored).data,guide.data)
  const {normal,known,knownPixels,visiblePixels}=normalsFromGuide(source,guide,regions,{depth:6})
  assert.ok(knownPixels>0)
  const {assetId:fork}=await go('asset.duplicate',{assetId,name:'Optional authored height relief'})
  const F=(await go('asset.inspect',{assetId:fork})).asset
  await go('selection.create_mask',{assetId:fork,mode:'rectangle',x:0,y:0,width:source.w,height:source.h})
  const args={assetId:fork,layerId:F.layers[2].id,guideAssetId:g.assetId,guideLayerId:g.asset.layers[0].id,baseColors:['#ada49a','#8a8580'],ramp,light:'top-left',depth:6,radius:1,maxSteps:1,threshold:8}
  const q=await full('material_relief.preview',args)
  assert.deepEqual(await read(fork),original)
  assert.ok(q.result.metrics.changedPixels>0)
  await go('material_relief.apply',{...args,fingerprint:q.result.fingerprint,expectedVersion:q.version})
  const after=await read(fork),afterImage=decode(after)
  assert.deepEqual(decode(Buffer.from(q.result.after,'base64')).data,afterImage.data)
  let changed=0
  for(let i=0;i<regions.length;i++){
   const at=i*4;assert.equal(afterImage.data[at+3],source.data[at+3])
   if(afterImage.data.readUInt32BE(at)!==source.data.readUInt32BE(at)){
    changed++;assert.ok(regions[i]&&ramp.includes(rgb(afterImage,i)))
   }
  }
  assert.equal(changed,q.result.metrics.changedPixels)
  await go('history.undo');assert.deepEqual(await read(fork),original)
  await go('history.redo');assert.deepEqual(await read(fork),after)
  assert.deepEqual(await read(g.assetId),guideStored);assert.deepEqual(await read(assetId),original)
  const afterAsset=(await go('asset.inspect',{assetId:fork})).asset
  for(const prop of ['anchor','pivot','collision','tileSize','pixelScale','worldScale'])assert.deepEqual(afterAsset[prop],A[prop])
  const port=(await go('project.export_file')).data
  const reopened=(await app.call('project.import_file',{data:port})).result.id
  assert.deepEqual(Buffer.from((await app.call('render.preview',{projectId:reopened,assetId:fork})).result.data,'base64'),after)
  const comparison=bitmap(source.w*2+8,source.h)
  blit(comparison,source,0,0);blit(comparison,afterImage,source.w+8,0)
  for(const [name,bytes] of Object.entries({'rock-original.png':original,'rock-height.png':guideStored,'rock_n.png':png(normal),'rock-normal-known.png':png(known),'rock-relief.png':after,'rock-comparison-4x.png':png(resize(comparison,comparison.w*4,comparison.h*4)),'rock-changed.png':Buffer.from(q.result.changedMask,'base64'),'height-study.spriteforge':Buffer.from(port,'base64')}))writeFileSync(join(out,name),bytes)
  const report={scope:'Two explicit reviewed planar patches (upper shelf and recessed central face); no inferred depth or automatic art score',sourcePngSha256:sha(original),guideSha256:sha(guide.data),normalSha256:sha(normal.data),afterSha256:sha(afterImage.data),planes,guidePixels:regions.filter(Boolean).length,knownPixels,visiblePixels,unknownVisibleFlatPixels:visiblePixels-knownPixels,normalConvention:'tangent X+, Y+, Z+; raster y down; flat 128,128,255; source alpha exact; fully transparent RGBA zero',metrics:q.result.metrics,changed,sourcePreserved:true,undoRedoExact:true,portableExact:true,rewardUnits:0,productionChanged:false}
  writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2)+'\n')
  return report
 }finally{app.close()}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)console.log(await runHeightPilot(resolve(process.argv[2]??'sample/critic-refinement/height-normal')))
