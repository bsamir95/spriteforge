// Existing authored native Pilot10 textures only; reuse proof, not a new
// generator. Temporary project restore, no source or production edits.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {PNG} from 'pngjs'
import {studio} from '../../sdk.js'
import {decode,bitmap,blit,region} from '../../core/raster.js'
import {measureReferencePalette} from '../../core/reference-style-fit.js'
const src='sample/scene-editable-closure-pro/evidence/field-selected.spriteforge'
const existing='sample/asset-production-pro/pilot10-quiet-materials'
const sha=b=>createHash('sha256').update(b).digest('hex')
const bytes=s=>Buffer.from(s,'base64')
const pct=n=>Number(n.toFixed(2))
const boardPng=b=>PNG.sync.write({width:b.w,height:b.h,data:b.data},{filterType:-1,deflateLevel:9})
const out=resolve(process.argv[2]??'sample/style-terrain-reuse-pilot')
const source=await readFile(src)
assert.equal(sha(source),'6084db2822753a81910c0da1bac10afa4cf2853dda644ea1931aaef77db738a7')
function textureMetrics(r,material){
 const entries=r.tileset.tiles.filter(t=>t.mask===(material===1?255:null))
 const art=decode(bytes(r.atlasData)),tiles=new Map(entries.map(t=>[t.id,region(art,t.col*32,t.row*32,32,32)]))
 const {cells,width,height}=r.map
 const count=new Map(),perTile=new Map()
 for(const [id,t] of tiles){
  const hist=new Map();for(let i=0;i<t.data.length;i+=4){const c=t.data.readUIntBE(i,3);hist.set(c,(hist.get(c)??0)+1)}
  const [base,majority]=[...hist].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0]
  const rgb=[base>>16,(base>>8)&255,base&255]
  let high=0
  for(let i=0;i<t.data.length;i+=4)high+=Math.hypot(t.data[i]-rgb[0],t.data[i+1]-rgb[1],t.data[i+2]-rgb[2])>25
  perTile.set(id,{accent:1024-majority,high})
 }
 let pureCells=0
 for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){const c=cells[y*width+x];if(tiles.has(c)){pureCells++;count.set(c,(count.get(c)??0)+1)}}
 const sum=k=>[...count].reduce((n,[id,c])=>n+perTile.get(id)[k]*c,0)
 const lags={}
 for(const lag of [1,2,4,8]){
  let pairs=0,identical=0,near=0
  for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++)for(const [dx,dy] of [[lag,0],[0,lag]]){
   if(x+dx>=width-1||y+dy>=height-1)continue
   const a=tiles.get(cells[y*width+x]),b=tiles.get(cells[(y+dy)*width+x+dx])
   if(!a||!b)continue
   let different=0
   for(let i=0;i<a.data.length;i+=4)different+=a.data.readUInt32BE(i)!==b.data.readUInt32BE(i)
   pairs++;identical+=different===0;near+=different<=1024*.03
  }
  lags[lag]={pairs,identicalPct:pairs?pct(100*identical/pairs):null,near3Pct:pairs?pct(100*near/pairs):null}
 }
 return {pureCells,distinctUsed:count.size,used:Object.fromEntries(count),
  nonDominantPct:pureCells?pct(100*sum('accent')/(pureCells*1024)):null,
  highContrastPct:pureCells?pct(100*sum('high')/(pureCells*1024)):null,lags}
}
const metric=(r,style)=>({hash:sha(bytes(r.data)),mapPalette:measureReferencePalette(decode(bytes(r.data)),style.palette).palette,
 atlasPalette:measureReferencePalette(decode(bytes(r.atlasData)),style.palette).palette,
 pureGrass:textureMetrics(r,0),pureSoil:textureMetrics(r,1),validation:r.validation,recipe:r.tileset.recipe,
 authored:r.tileset.authored??null})
const app=studio({database:':memory:'})
try{
 const projectId=(await app.call('project.import_file',{data:source.toString('base64')})).result.id
 const run=(tool,args={})=>app.call(tool,{projectId,...args}),go=async(tool,args={})=>(await run(tool,args)).result
 const original=await go('scene.stage.preview',{assetId:'846cd26d-038'})
 const style=(await go('style.get')).style
 const mapAsset=(await go('asset.inspect',{assetId:original.scene.mapId})).asset
 const old=await go('tileset.preview',{assetId:mapAsset.id})
 assert.deepEqual(decode(bytes(old.data)),decode(bytes((await go('render.preview',{assetId:mapAsset.id})).data)))
 const sources=[]
 const ids={}
 for(const name of ['quiet-meadow-a','quiet-meadow-b','quiet-meadow-c','quiet-track-a','quiet-track-b','quiet-track-c']){
  const archive=await readFile(join(existing,name+'.sfasset.zip')),data=archive.toString('base64')
  const originalPng=await readFile(join(existing,name+'.png'))
  const p=await run('editable_asset.preview',{data})
  assert.deepEqual(bytes(p.result.data),originalPng)
  const restored=await go('editable_asset.restore',{data,fingerprint:p.result.fingerprint,expectedVersion:p.version})
  ids[name]=restored.assetId
  const native=await go('render.preview',{assetId:restored.assetId})
  assert.equal(sha(bytes(native.data)),sha(originalPng))
  const a=(await go('asset.inspect',{assetId:restored.assetId})).asset
  assert.equal(a.width,32);assert.equal(a.height,32);assert.equal(a.pixelScale,1)
  sources.push({name,archiveSha256:sha(archive),renderSha256:sha(originalPng),layers:a.layers.length,
   visiblePalette:measureReferencePalette(decode(originalPng),style.palette).palette})
 }
 const boundary=JSON.parse(await readFile('sample/asset-production-pro/pilot9-forest-materials/boundary-settings.json','utf8')).forest
 const baseTiles={foregroundAssetId:ids['quiet-track-a'],backgroundAssetId:ids['quiet-meadow-a'],
  foregroundVariantAssetIds:['b','c'].map(k=>ids['quiet-track-'+k]),backgroundVariantAssetIds:['b','c'].map(k=>ids['quiet-meadow-'+k]),
  variants:true,boundary}
 const modes={neighbor:{},weighted:{distribution:'quiet',variantWeights:{foreground:[1,3,3],background:[1,3,3]}}}
 // Brush route stays unchanged; generic authored rev4 metadata has no soil
 // gameplay semantic. We deliberately don't attach candidate to the field.
 const checkpoint=await run('workspace.inspect')
 const candidates={}
 for(const [name,opts] of Object.entries(modes)){
  const r=await go('tileset.preview',{grid:mapAsset.grid,baseTiles:{...baseTiles,...opts}})
  const replay=await go('tileset.preview',{grid:mapAsset.grid,baseTiles:{...baseTiles,...opts}})
  assert.deepEqual(r,replay);assert.deepEqual(r.map.grid,mapAsset.grid);assert.deepEqual(r.tileset.lookup,old.tileset.lookup)
  assert.equal(r.validation.combinations,256);assert.equal(r.validation.unique,47);assert.equal(r.validation.seams,0)
  assert.equal(r.validation.status,'Passed');assert.equal(r.tileset.recipe.rendererRevision,4)
  assert.ok(r.tileset.authored)
  candidates[name]=r
 }
 const after=await run('workspace.inspect')
 assert.equal(after.version,checkpoint.version);assert.deepEqual(after.result,checkpoint.result)
 assert.equal((await go('scene.stage.preview',{assetId:'846cd26d-038'})).data,original.data)
 assert.equal((await go('tileset.preview',{assetId:mapAsset.id})).data,old.data)
 assert.deepEqual((await go('style.get')).style,style)
 const candidateMeasurements=Object.fromEntries(Object.entries(candidates).map(([k,r])=>[k,metric(r,style)]))
 assert.ok(Object.values(candidateMeasurements).every(m=>m.mapPalette.membershipRatio<1))
 const report={source:src,sourceSha256:sha(source),sceneSha256:sha(bytes(original.data)),projectProfile:{name:style.name,locked:style.locked,palette:style.palette},
  existingSources:sources,grid:mapAsset.grid,old:metric(old,style),candidates:candidateMeasurements,
  sameGridAndMaskLookup:true,seedReplayExact:true,sourceSceneUnchanged:true,sourceTerrainUnchanged:true,sourceStyleUnchanged:true,
  sourceArtReusedUnmodified:true,migrationAccepted:false,engineRuntimeExecuted:false,
  reason:'Existing Pilot10 quiet material belongs to another palette. Authored rev4 is generic foreground/background (recipe stone/grass) and not new soil gameplay semantics. Read-only terrain comparison; no field or scene substitution.'}
 const a=decode(bytes(old.data)),b=decode(bytes(candidates.neighbor.data)),c=decode(bytes(candidates.weighted.data)),board=bitmap(a.w*3+16,a.h)
 blit(board,a,0,0);blit(board,b,a.w+8,0);blit(board,c,a.w*2+16,0)
 await mkdir(out,{recursive:true});await Promise.all([writeFile(join(out,'proof.json'),JSON.stringify(report,null,2)+'\n'),writeFile(join(out,'comparison-native.png'),boardPng(board))])
 console.log(JSON.stringify({old:{palette:report.old.mapPalette.membershipRatio,grass:report.old.pureGrass,soil:report.old.pureSoil},candidates:Object.fromEntries(Object.entries(candidateMeasurements).map(([k,v])=>[k,{palette:v.mapPalette.membershipRatio,grass:v.pureGrass,soil:v.pureSoil}]))}))
}finally{app.close()}
