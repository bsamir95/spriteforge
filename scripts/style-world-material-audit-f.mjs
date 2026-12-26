// Source-only explicit per-layer material audit. Public SDK reads only.
// The caller declares the role of each editable layer; no semantic classifier.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {dirname,resolve} from 'node:path'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import {studio} from '../sdk.js'
import {decode} from '../core/raster.js'
import {oklab,rgbNumber} from '../core/adaptive-palette.js'
const sha=b=>createHash('sha256').update(b).digest('hex')
const hex=/^#[0-9a-f]{6}$/i
const canonical=v=>Array.isArray(v)?v.map(canonical):v&&typeof v==='object'?Object.fromEntries(Object.keys(v).sort().map(k=>[k,canonical(v[k])])):v
const canon=v=>JSON.stringify(canonical(v))
export function validateStyleProfile(profile){
 const s=profile.style,palette=s.palette.map(c=>c.toLowerCase()),allowed=new Set(palette)
 assert.equal(profile.schema,'spriteforge.style-profile.v1')
 assert.ok(palette.every(c=>hex.test(c)));assert.equal(allowed.size,palette.length,'Duplicate profile RGB')
 const roles=Object.entries(s.materials).map(([name,tones])=>{
  const colors=tones.map(c=>c.toLowerCase()),lightness=colors.map(c=>oklab(rgbNumber(c))[0])
  assert.equal(colors.length,4);assert.ok(new Set(colors).size===4)
  assert.ok(colors.every(c=>allowed.has(c)),name+' ramp outside project palette')
  assert.ok(lightness.every((v,i)=>!i||v>lightness[i-1]),name+' ramp not ordered darkest to lightest')
  return {name,colors,lightness:lightness.map(x=>+x.toFixed(6))}
 })
 return {profileSha256:sha(canon(profile)),paletteColors:palette.length,roles}
}
function evidence(image,global,ramp,accents,authored){
 let visible=0,partial=0,opaque=0,rolePixels=0,accentPixels=0,outsideGlobal=0,outsideRole=0
 const invalid=new Map(),outsideRecipe=new Map(),rgb=new Set()
 for(let i=0;i<image.data.length;i+=4){
  const a=image.data[i+3];if(!a)continue
  visible++;if(a!==255)partial++;else opaque++
  const c='#'+image.data.subarray(i,i+3).toString('hex');rgb.add(c)
  if(!global.has(c))outsideGlobal++
  if(authored&&!authored.has(c))outsideRecipe.set(c,(outsideRecipe.get(c)||0)+1)
  if(ramp.has(c))rolePixels++;else if(accents.has(c))accentPixels++;else{outsideRole++;invalid.set(c,(invalid.get(c)||0)+1)}
 }
 return {rgbaSha256:sha(image.data),visible,opaque,partial,uniqueRGB:rgb.size,rolePixels,accentPixels,outsideGlobal,outsideRole,
  outsideRoleColors:[...invalid].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).map(([color,pixels])=>({color,pixels})),
  verdict:!visible?'empty-rendered-layer-unknown':outsideRole?'role-mismatch':partial?'role-match-partial-alpha-review':'role-match',
  ...(authored?{outsideAuthoredColors:[...outsideRecipe].map(([color,pixels])=>({color,pixels})),outsideAuthored:[...outsideRecipe.values()].reduce((a,b)=>a+b,0)}:{})}
}
export async function auditMaterialLayers(app,{projectId,profile,entries}){
 const call=async(tool,args={})=>app.call(tool,{projectId,...args})
 const start=await call('workspace.inspect'),v=start.version
 const actual=(await call('style_profile.export')).result.profile
 const validation=validateStyleProfile(actual)
 assert.equal(canon(actual),canon(profile),'Project must use the exact reviewed profile')
 const global=new Set(actual.style.palette.map(c=>c.toLowerCase())),assets=new Map(),seen=new Set(),rows=[],coverage=[]
 assert.ok(Array.isArray(entries)&&entries.length>0&&entries.length<=256)
 let pixels=0
 for(const entry of entries){
  assert.ok(typeof entry.assetId==='string'||typeof entry.assetName==='string')
  const candidates=start.result.assets.filter(a=>entry.assetId?a.id===entry.assetId:a.name===entry.assetName)
  assert.equal(candidates.length,1,'Unique source asset selection required: '+(entry.assetName??entry.assetId))
  const id=candidates[0].id
  if(!assets.has(id))assets.set(id,(await call('asset.inspect',{assetId:id})).result.asset)
  const a=assets.get(id)
  const layers=a.layers.filter(l=>entry.layerId?l.id===entry.layerId:l.name===entry.layerName)
  assert.equal(layers.length,1,'Unique editable layer selection required')
  const l=layers[0],roles=entry.materials??[],accents=(entry.accents??[]).map(c=>c.toLowerCase())
  const effect=entry.effect,specialRole=entry.specialRole,explicit=effect??specialRole
  assert.ok(!(effect&&specialRole)&&(roles.length>=1&&!explicit||roles.length===0&&typeof explicit==='string'&&explicit.trim().length>0&&accents.length>0)&&roles.length<=4&&new Set(roles).size===roles.length,'Declare material roles or a separate explicit effect/special role')
  const authored=entry.authoredColors?new Set(entry.authoredColors.map(c=>c.toLowerCase())):undefined
  if(authored)assert.ok(authored.size===entry.authoredColors.length&&authored.size<=64&&[...authored].every(c=>global.has(c)),'Author recipe colors must be distinct profile members')
  assert.ok(roles.every(k=>Object.hasOwn(actual.style.materials,k)),'Unknown reviewed material role')
  assert.ok(accents.length<=12&&new Set(accents).size===accents.length&&accents.every(c=>global.has(c)),'Explicit accents must be project palette colors')
  const ramp=new Set(roles.flatMap(k=>actual.style.materials[k].map(c=>c.toLowerCase())))
  assert.ok(accents.every(c=>!ramp.has(c)),'Accent is already in the role palette')
  const frames=entry.allFrames===true?a.frames.map((_,i)=>i):entry.frames??[0]
  assert.ok(!(entry.allFrames&&entry.frames)&&Array.isArray(frames)&&frames.length>0)
  for(const frame of frames){
   assert.ok(Number.isInteger(frame)&&frame>=0&&frame<a.frames.length)
   const k=[id,l.id,frame].join(':');assert.ok(!seen.has(k),'Duplicate layer/frame scope')
   seen.add(k);pixels+=a.width*a.height;assert.ok(seen.size<=1500&&pixels<=16777216,'Layer review budget exceeded')
   const r=await call('render.preview',{assetId:id,layerId:l.id,frame,scale:1,expectedVersion:v})
   assert.equal(r.version,v,'Project revision changed during review')
   const pngBytes=Buffer.from(r.result.data,'base64'),image=decode(pngBytes)
   const measured=evidence(image,global,ramp,new Set(accents),authored),pngSha256=sha(pngBytes),expected=entry.expectedFrameSha256?.[frame]
   if(entry.expectedFrameSha256){assert.ok(expected&&(expected.rgba||expected.png),'Missing authored frame hash');for(const [actual,expectedHash] of [[measured.rgbaSha256,expected.rgba],[pngSha256,expected.png]])if(expectedHash)assert.equal(actual,expectedHash,'Authored frame hash mismatch: '+a.name+' / '+l.name+' / '+frame)}
   if(explicit&&measured.visible&&!measured.outsideRole)measured.verdict=effect?(measured.partial?'explicit-effect-match-partial-alpha-review':'explicit-effect-match'):(measured.partial?'explicit-special-role-match-partial-alpha-review':'explicit-special-role-match')
   assert.deepEqual([image.w,image.h],[a.width,a.height])
   rows.push({assetId:id,assetName:a.name,layerId:l.id,layerName:l.name,frame,layerVisible:l.visible,layerOpacity:l.opacity,frameOpacity:a.frames[frame].overrides?.[l.id]?.opacity??1,declaredRoles:roles,declaredAccents:accents,
    scope:'isolated placed layer PNG, masks/pose applied; visibility and opacity ignored by renderer; not raw source or composite',...(effect?{declaredEffect:effect,materialReview:'not-applicable-explicit-effect'}:{}),...(specialRole?{declaredSpecialRole:specialRole,materialReview:'not-applicable-explicit-special-role'}:{}),...(authored?{declaredAuthoredColors:[...authored]}:{}),pngSha256,...(expected?{authoredFrameHashExact:true}:{}),...measured})
  }
  coverage.push({assetId:id,layerId:l.id,frames:[...frames],totalFrames:a.frames.length})
 }
 assert.equal((await call('workspace.inspect')).version,v,'Project revision changed during review')
 const sum=k=>rows.reduce((n,r)=>n+r[k],0)
 return {scope:'Explicit reviewed layer material palette, not classifier, composite, raw concealed/clipped pixel audit, or art score',profile:validation,reviewedVersion:v,coverage,
  summary:{assetCount:assets.size,layerFrames:rows.length,nativeCanvasPixels:pixels,visible:sum('visible'),opaque:sum('opaque'),partial:sum('partial'),rolePixels:sum('rolePixels'),accentPixels:sum('accentPixels'),outsideRole:sum('outsideRole'),outsideGlobal:sum('outsideGlobal'),mismatchRows:rows.filter(r=>r.outsideRole).length,emptyRows:rows.filter(r=>!r.visible).length,hiddenLayerRows:rows.filter(r=>!r.layerVisible).length,authoredFrameHashExact:rows.filter(r=>r.authoredFrameHashExact).length,authoredRecipeRows:rows.filter(r=>r.outsideAuthored!==undefined).length,outsideAuthored:rows.reduce((n,r)=>n+(r.outsideAuthored??0),0),explicitEffectRows:rows.filter(r=>r.declaredEffect).length,explicitSpecialRoleRows:rows.filter(r=>r.declaredSpecialRole).length,materialBodyRows:rows.filter(r=>!r.declaredEffect).length,materialBodyVisible:rows.filter(r=>!r.declaredEffect).reduce((n,r)=>n+r.visible,0),materialBodyOutsideRole:rows.filter(r=>!r.declaredEffect).reduce((n,r)=>n+r.outsideRole,0),effectVisible:rows.filter(r=>r.declaredEffect).reduce((n,r)=>n+r.visible,0)},rows}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const [manifestPath,out]=process.argv.slice(2);assert.ok(manifestPath&&out,'Usage: node scripts/style-world-material-audit-f.mjs <manifest.json> <proof.json>')
 const manifest=JSON.parse(readFileSync(manifestPath,'utf8')),profile=JSON.parse(readFileSync(manifest.profile,'utf8')),source=readFileSync(manifest.project),app=studio({database:':memory:'})
 try{
  const projectId=(await app.call('project.import_file',{data:source.toString('base64')})).result.id
  const report=await auditMaterialLayers(app,{projectId,profile,entries:manifest.entries})
  assert.equal(sha(readFileSync(manifest.project)),sha(source))
  report.sourceArchiveSha256=sha(source);report.sourceArchiveUnchanged=true
  mkdirSync(dirname(out),{recursive:true});writeFileSync(out,JSON.stringify(report,null,2)+'\n')
  console.log(JSON.stringify(report.summary,null,2))
 }finally{app.close()}
}
