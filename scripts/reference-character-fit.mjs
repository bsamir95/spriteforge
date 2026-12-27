// Source-only validation of a generated neutral reference. The PNG is not a
// native rig or a game-ready sheet. No external calls or semantic inference.
import assert from 'node:assert/strict'
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { createHash } from 'node:crypto'
import { PNG } from 'pngjs'
import { Engine } from '../core/index.js'
import { bitmap,blit,bounds,map,png,region,resize } from '../core/raster.js'
import { adaptivePalette,oklab,rgbNumber } from '../core/adaptive-palette.js'
const [sourcePath,out,wArg='32',hArg='48',pArg='2']=process.argv.slice(2)
assert.ok(sourcePath&&out,'usage: node scripts/reference-character-fit.mjs <generated-source.png> <proof-directory>')
mkdirSync(out,{recursive:true})
const sha=buf=>createHash('sha256').update(buf).digest('hex')
const raw=readFileSync(sourcePath),source=PNG.sync.read(raw)
assert.equal(source.width%4,0,'Reviewed source must have four equal-width panels')
const sourceImage={w:source.width,h:source.height,data:source.data},viewNames=['down','up','right','left'],cells=[]
const width=Number(wArg),height=Number(hArg),padding=Number(pArg)
assert.ok(width>=8&&height>=8&&padding>=0)
for(let i=0;i<4;i++){
 const quarter=region(sourceImage,i*source.width/4,0,source.width/4,source.height)
 const mask=map(quarter,c=>c[3]>=128?[...c.slice(0,3),255]:null),box=bounds(mask)
 assert.ok(box)
 const crop=region(quarter,box.x,box.y,box.w,box.h)
 const opaque=region(mask,box.x,box.y,box.w,box.h)
 const scale=Math.min((width-2*padding)/box.w,(height-2*padding)/box.h,1)
 const w=Math.max(1,Math.round(box.w*scale)),h=Math.max(1,Math.round(box.h*scale))
 const native=blit(bitmap(width,height),resize(opaque,w,h),Math.floor((width-w)/2),Math.floor((height-h)/2))
 const cropPng=png(crop)
 writeFileSync(join(out,viewNames[i]+'-crop.png'),cropPng)
 writeFileSync(join(out,viewNames[i]+'-sampled-native.png'),png(native))
 cells.push({view:viewNames[i],box:{x:box.x+i*source.width/4,y:box.y,w:box.w,h:box.h},crop,cropPng,native})
}
const e=new Engine(':memory:')
const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r.result}
const fitProject=call('project.create',{name:'AI reference fit audit'}).id
const graphics=adaptivePalette(cells.map(c=>c.native),{maxColors:32})
const projectPalette=call('style.get',{projectId:fitProject}).style.palette
const palette=graphics.palette
const report={source:{kind:'GPT ImageGen original reference (not native pixel art)',sha256:sha(raw),dimensions:[source.width,source.height]},policy:{ratio:'aspect preserved',alphaThreshold:128,width,height,padding,manualFourPanelCrop:true,referenceDerivedSharedPalette:palette,gridRecovery:'read-only diagnosis, not asserted'},views:[]}
function metrics(base,after){
 const a=bounds(base),b=bounds(after);let visible=0,changed=0,alphaDelta=0,delta=0,colors=new Set()
 for(let i=0;i<base.data.length;i+=4){
  if(base.data[i+3]!==after.data[i+3])alphaDelta++
  if(!base.data[i+3])continue
  visible++; const x=base.data.readUInt32BE(i)>>>8,y=after.data.readUInt32BE(i)>>>8
  if(x!==y)changed++
  const v=oklab(x),u=oklab(y);delta+=Math.hypot(...v.map((c,k)=>c-u[k]))*100
  colors.add(y)
 }
 return {bounds:b,visible,changed,alphaDelta,colors:colors.size,meanDeltaE:+(delta/visible).toFixed(3),sameBounds:JSON.stringify(a)===JSON.stringify(b)}
}
const boards=[]
try{
 // Default project palette is measured as a comparison, not forced on the source.
 for(const c of cells){
  const data=c.cropPng.toString('base64'),args={projectId:fitProject,data,width,height,padding,alphaThreshold:128}
  const exact=call('pixel_refinement.grid_inspect',{projectId:fitProject,data})
  const approx=call('pixel_refinement.approx_grid_inspect',{projectId:fitProject,data})
  const draft=call('reference.prepare_preview',args),image=PNG.sync.read(Buffer.from(draft.data,'base64'))
  c.woodland={w:image.width,h:image.height,data:image.data}
  writeFileSync(join(out,c.view+'-woodland.png'),Buffer.from(draft.data,'base64'))
  c.grid={exact:{status:exact.status,reason:exact.reason,candidates:exact.candidates?.length??0},approx:{status:approx.status,reason:approx.reason,candidates:approx.candidates?.length??0}}
 }
 call('style.update',{projectId:fitProject,patch:{palette,locked:true,pixelScale:1,tileSize:32,worldScale:32,perspective:'Eye-level reference staging',notes:'Pilot only: source-shared reference palette. Eye-level viewpoint not a top-down match.'}})
 for(const c of cells){
  const data=c.cropPng.toString('base64'),args={projectId:fitProject,data,width,height,padding,alphaThreshold:128}
  const draft=call('reference.prepare_preview',args)
  const {assetId}=call('reference.prepare_asset',{...args,expectedVersion:e.store.row(fitProject).version,name:'AI reference · '+c.view,fingerprint:draft.fingerprint})
  const a=e.store.load(fitProject).p.assets[assetId],render=e.store.render(a)
  assert.deepEqual(png(render),Buffer.from(draft.data,'base64'))
  const m=metrics(c.native,render)
  assert.equal(m.alphaDelta,0)
  assert.ok(m.sameBounds)
  writeFileSync(join(out,c.view+'-prepared.png'),png(render))
  c.assetId=assetId;c.render=render
  report.views.push({view:c.view,crop:c.box,cropSha256:sha(c.cropPng),preparedSha256:sha(png(render)),nativeMetrics:m,defaultPaletteMetrics:metrics(c.native,c.woodland),grid:c.grid,assetId})
  boards.push(c)
 }
 // One native pixel per board pixel, then a separate nearest-neighbor closeup.
 const board=bitmap(4*width,3*height)
 for(let i=0;i<4;i++){const c=boards[i];blit(board,c.native,i*width,0);blit(board,c.render,i*width,height);blit(board,c.woodland,i*width,2*height)}
 writeFileSync(join(out,'comparison-native.png'),png(board))
 writeFileSync(join(out,'comparison-4x.png'),png(resize(board,board.w*4,board.h*4)))
 const portable=call('project.export_file',{projectId:fitProject}).data
 writeFileSync(join(out,'reference-neutrals.spriteforge'),Buffer.from(portable,'base64'))
 const restoredId=call('project.import_file',{data:portable}).id
 for(const c of cells)assert.deepEqual(e.store.render(e.store.load(restoredId).p.assets[c.assetId]).data,c.render.data)
 report.portable={exactReopenViews:cells.length,sha256:sha(Buffer.from(portable,'base64'))}
 report.originalUnchanged=sha(readFileSync(sourcePath))===report.source.sha256
 assert.ok(report.originalUnchanged)
 writeFileSync(join(out,'metrics.json'),JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify(report,null,2))
}finally{e.store.db.close()}
