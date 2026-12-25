// Actual SDK-native existing art, no re-drawing. Natural pack and synthetic
// calibration controls run in isolated imports of the same source archive.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir,mkdtemp,rm} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {tmpdir} from 'node:os'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {unzipSync} from 'fflate'
import {PNG} from 'pngjs'
import {studio} from '../../sdk.js'
import {decode,bitmap,blit,resize,set,region} from '../../core/raster.js'
import {auditStylePack} from './audit.js'
const boardPng=b=>PNG.sync.write({width:b.w,height:b.h,data:b.data},{filterType:-1,deflateLevel:9})
const bytes=s=>Buffer.from(s,'base64'),sha=b=>createHash('sha256').update(b).digest('hex')
const digit=['111101101101111','010110010010111','111001111100111','111001111001111','101101111001001','111100111001111','111100111101111','111001001001001','111101111101111','111101111001111']
function number(dst,x,y,n){
 for(const [i,ch] of [...String(n).padStart(2,'0')].entries())for(let p=0;p<15;p++)if(digit[Number(ch)][p]==='1')set(dst,x+i*4+p%3,y+Math.floor(p/3),[224,224,218,255])
}
function plate(dst,x,y,w,h,color){
 for(let v=y;v<y+h;v++)for(let u=x;u<x+w;u++)set(dst,u,v,color)
}
function contactSheet(rows,rasters){
 // All assets are blitted at their native dimension. Atlas/map intentionally
 // displayed as large sheets rather than normalized thumbnails.
 const board=bitmap(752,536)
 plate(board,0,0,board.w,board.h,[40,42,46,255])
 const positions=[]
 for(let i=0;i<12;i++){
  const r=rasters[i],x=10+(i%3)*112,y=10+Math.floor(i/3)*112
  plate(board,x,y,102,102,[66,70,74,255]);number(board,x+3,y+3,i+1)
  const dx=x+Math.floor((102-r.w)/2),dy=y+102-r.h-1
  blit(board,r,dx,dy)
  positions.push({number:i+1,assetId:rows[i].assetId,origin:[dx,dy],size:[r.w,r.h]})
 }
 for(let i=12;i<14;i++){
  const r=rasters[i],x=i===12?364:356,y=i===12?10:208
  plate(board,x-3,y-3,r.w+6,r.h+6,[66,70,74,255]);number(board,x+1,y-9,i+1)
  blit(board,r,x,y);positions.push({number:i+1,assetId:rows[i].assetId,origin:[x,y],size:[r.w,r.h]})
 }
 return {board,positions}
}
async function openPortable(src,db){
 const loader=studio({database:db})
 let projectId
 try{projectId=(await loader.call('project.import_file',{data:src.toString('base64')})).result.id}
 finally{loader.close()}
 return studio({database:db,projectId})
}
async function call(app,tool,args={}){return (await app.call(tool,args)).result}
async function makeControl(app,id,color){
 const r=await call(app,'asset.create',{id,name:id,width:32,height:32,category:'Controls'})
 const a=r.asset
 await call(app,'draw.stroke',{assetId:a.id,layerId:a.layers[0].id,points:[[8,8],[23,23]],kind:'rectangle',filled:true,color})
 return a.id
}
export async function runPilot(recipe,out){
 const src=await readFile(recipe.source);assert.equal(sha(src),recipe.sourceSha256)
 const tmp=await mkdtemp(join(tmpdir(),'sf-style-pilot-'));let app,control,reopened
 try{
  app=await openPortable(src,join(tmp,'natural.sqlite'))
  const initial=await app.call('workspace.inspect'),style=(await call(app,'style.get')).style
  assert.equal(style.name,'Willow Market study');assert.equal(style.locked,false)
  const scene=await call(app,'scene.stage.preview',{assetId:recipe.sceneId})
  assert.equal(sha(bytes(scene.data)),recipe.sceneSha256)
  const realIds=new Set([...scene.scene.props.map(p=>p.assetId),scene.scene.mapId,scene.scene.player.assetId,
   scene.scene.player.field.dugAssetId,scene.scene.player.field.wetAssetId])
  const map=(await call(app,'asset.inspect',{assetId:scene.scene.mapId})).asset
  realIds.add(map.atlasId)
  const rows=[],rasters=[]
  for(const entry of recipe.entries){
   const a=(await call(app,'asset.inspect',{assetId:entry.assetId})).asset
   const exported=await call(app,'export.reusable_asset',{assetId:a.id,frame:entry.frame??0})
   const zip=bytes(exported.data),files=unzipSync(zip),meta=JSON.parse(Buffer.from(files['asset.json']))
   const native=Buffer.from(files['asset.png']),raster=decode(native)
   assert.equal(sha(native),meta.sha256.png);assert.equal(sha(raster.data),meta.sha256.rgba)
   const preview=await call(app,'render.preview',{assetId:a.id,frame:entry.frame??0,scale:1})
   assert.deepEqual(decode(bytes(preview.data)),raster)
   rows.push({assetId:a.id,role:entry.role,name:a.name,frame:entry.frame??0,frameCount:a.frames.length,
    sceneLinked:realIds.has(a.id),source:a.source,provenance:a.provenance??'',canvas:[a.width,a.height],
    pixelScale:a.pixelScale,worldScale:a.worldScale,tileSize:a.tileSize,styleId:a.styleId,styleVersion:a.styleVersion,perspective:a.perspective,
    bounds:meta.bounds,pngSha256:meta.sha256.png,rgbaSha256:meta.sha256.rgba,visibleColors:meta.palette.colors})
   rasters.push(raster)
  }
  assert.equal(rows.length,14);assert.equal(rows.filter(r=>r.sceneLinked).length,13)
  const atlas=(await call(app,'asset.inspect',{assetId:map.atlasId})).asset
  const [fx,fy]=scene.scene.player.field.cells[0]
  assert.deepEqual(region(rasters[13],fx*32,fy*32,32,32),rasters[9])
  const terrainSource={rendererRevision:atlas.tileset.rendererRevision,preset:atlas.tileset.preset,seed:atlas.tileset.seed,
   storedProfile:atlas.tileset.renderProfile,activeSoilRamp:style.materials.soil,originalFieldCropMatchesNativeMap:true,
   soilCropColors:rows.slice(9,12).map(r=>({name:r.name,colors:r.visibleColors})),cause:'Rev7 profile omits soil ramp; unlocked trailMaterialTile uses fallback soil tones and wear colors. Neither color difference nor palette lock alone establishes artistic quality.'}
  // Preserve unknown lighting/perspective judgments as unknown, not favorable assertions.
  const audit=await auditStylePack(app,{entries:recipe.entries.map(e=>({...e,expectedGridStep:1})),requireLockedPalette:true})
  const ending=await app.call('workspace.inspect')
  assert.equal(ending.version,initial.version);assert.deepEqual(ending.result.style,initial.result.style);assert.deepEqual(ending.result.assets,initial.result.assets)
  // Exact portable roundtrip, all selected frames + actual context scene and project style.
  const portable=bytes((await call(app,'project.export_file')).data)
  reopened=await openPortable(portable,join(tmp,'reopened.sqlite'))
  assert.deepEqual((await call(reopened,'style.get')).style,style)
  for(const row of rows)assert.equal((await call(reopened,'export.reusable_asset',{assetId:row.assetId,frame:row.frame})).metadata.sha256.rgba,row.rgbaSha256)
  assert.equal(sha(bytes((await call(reopened,'scene.stage.preview',{assetId:recipe.sceneId})).data)),recipe.sceneSha256)
  // Small synthetic calibration controls, explicitly NOT natural art and no
  // physically misleading claim. Lock profile before authoring the positive.
  control=await openPortable(src,join(tmp,'controls.sqlite'))
  const bad=await makeControl(control,'quality-probe-bad','#ff00ff')
  await call(control,'style.update',{patch:{locked:true}})
  const good=await makeControl(control,'quality-probe-good',style.palette[12])
  // Existing Kit Edit records a real grid contract; identity pivot preserves
  // every artwork pixel in this isolated positive calibration control.
  const kitArgs={assetIds:[good],mode:'in-place',recipe:{version:1,operations:[{type:'pivot',x:0.5,y:0.5}]}}
  const kit=await control.call('workflow.kit_edit_preview',kitArgs);assert.ok(kit.result.pass)
  assert.equal(kit.result.items[0].before.metadata.sha256.rgba,kit.result.items[0].after.metadata.sha256.rgba)
  await control.call('workflow.kit_edit_commit',{...kitArgs,previewToken:kit.result.previewToken,expectedVersion:kit.version})
  const controlAudit=await auditStylePack(control,{requireLockedPalette:true,entries:[
   {assetId:good,role:'synthetic-positive-control',sourcePerspective:style.perspective,sourceLighting:style.lighting,expectedGridStep:1,physicalBoundsCells:{width:[0.5,0.5],height:[0.5,0.5]}},
   {assetId:bad,role:'synthetic-negative-control',sourcePerspective:'Isometric',sourceLighting:'Lower right',expectedGridStep:1,physicalBoundsCells:{width:[1,1],height:[1,1]}}
  ]})
  assert.equal(controlAudit.entries[0].technicalStatus,'match')
  assert.equal(controlAudit.entries[1].technicalStatus,'mismatch')
  assert.equal(controlAudit.entries[0].checks.grid,'match')
  for(const k of ['palette','physicalBounds','perspective','lighting'])assert.equal(controlAudit.entries[1].checks[k],'mismatch')
  assert.equal(audit.summary.assetCount,14)
  assert.equal(audit.summary.checks.assetContract.match,14)
  assert.equal(audit.summary.checks.tileSize.mismatch,1)
  assert.equal(audit.summary.checks.palette.advisory,14)
  assert.ok(audit.entries.every(r=>r.artisticScore===null&&r.reward===null))
  const {board,positions}=contactSheet(rows,rasters),zoom=resize(board,board.w*2,board.h*2)
  const proof={source:recipe.source,sourceSha256:recipe.sourceSha256,sceneId:recipe.sceneId,sceneSha256:recipe.sceneSha256,
   sourceProfile:style,terrainSource,rows,positions,naturalAudit:audit,controls:{synthetic:true,sourceProfileLocked:true,audit:controlAudit},
   sourceReadOnly:true,portableRoundtripExact:true,contactSheet:{native:[board.w,board.h],zoom:[zoom.w,zoom.h],method:'Nearest neighbor 2×'},runtimeExecuted:false}
  if(out){await mkdir(out,{recursive:true});await Promise.all([writeFile(join(out,'native-contact-sheet.png'),boardPng(board)),
   writeFile(join(out,'nearest-2x-contact-sheet.png'),boardPng(zoom)),writeFile(join(out,'game-context-native.png'),bytes(scene.data)),
   writeFile(join(out,'proof.json'),JSON.stringify(proof,null,2)+'\n')])}
  return proof
 }finally{reopened?.close();control?.close();app?.close();await rm(tmp,{recursive:true,force:true})}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const recipe=JSON.parse(await readFile(process.argv[2]??'scripts/style-dna-pack/pilot-recipe.json','utf8'))
 const r=await runPilot(recipe,resolve(process.argv[3]??'sample/style-dna-pack'))
 console.log(JSON.stringify({source:r.source,natural:r.naturalAudit.summary,controls:r.controls.audit.summary,portableRoundtripExact:r.portableRoundtripExact}))
}
