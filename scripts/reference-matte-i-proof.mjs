import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {studio} from '../sdk.js'
import {bitmap,blit,decode,png,region,resize} from '../core/raster.js'
import {fixture,coords} from './reference-matte-i-fixture.mjs'
const out=resolve(process.argv[2]??'sample/pro-reference-intelligence-i/matte')
const sheetPath=process.argv[3]??'sample/pro-reference-to-game-h/source/original-asset-sheet.png'
const sha=b=>createHash('sha256').update(b).digest('hex')
const sheetBytes=readFileSync(sheetPath),sheet=decode(sheetBytes),crop=region(sheet,1444,0,728,724)
assert.deepEqual([sheet.w,sheet.h],[2172,724]);assert.equal(sha(sheetBytes),'0df726faf77cb798901ee6610bc81dfd1aef5db6e64274b389ec925162af4894')
// Retain source alpha and RGB before thresholding or palette fit. Explicit
// fixed target canvas; neither exact-native-grid detection nor new artwork.
const trellis=blit(bitmap(80,80),resize(crop,76,76),2,2)
const cases=[
 {slug:'controlled-shrub',im:fixture(),guards:[...coords.highlight,coords.hole].map(([x,y])=>({x,y,width:1,height:1})),selection:{x:5,y:4,width:23,height:20},
  marks:coords.matte.slice(0,-1),temporary:[coords.temporary],scope:'Known authored fringe; 3 true glints, 2 ambiguous details, true transparent hole and temporary guard withheld'},
 {slug:'h-pear-trellis',im:trellis,guards:[{x:49,y:19,width:7,height:5},{x:62,y:40,width:7,height:5},{x:52,y:57,width:7,height:5}],
  selection:{x:2,y:2,width:76,height:76},temporary:[],
  // Manually reviewed broad blank rectangles only. Not an alpha or color
  // classifier; retain all uncertain transitions/canopy, including partial
  // alpha in the original tree. No automatic approval for game use.
  areas:[{x:3,y:3,width:15,height:5},{x:18,y:3,width:15,height:3},{x:71,y:3,width:6,height:6},
    {x:3,y:62,width:8,height:14},{x:18,y:65,width:8,height:9},{x:45,y:65,width:18,height:9},
    {x:73,y:65,width:4,height:10},{x:3,y:76,width:74,height:2}],
  scope:'AI original crop, visually selected obvious background patches; no complete matte, hidden geometry, native grid, semantic or premium claim'}]
mkdirSync(out,{recursive:true});const app=studio({database:':memory:'}),rows=[]
try{
 for(const c of cases){
  const projectId=(await app.call('project.create',{name:'I matte '+c.slug})).result.id
  const go=async(tool,args={})=>{const r=await app.call(tool,{projectId,...args});assert.ok(r.ok,tool+': '+r.error?.message);return r}
  const source=png(c.im),sourceAssetId=(await go('image.import',{name:c.slug,png:source.toString('base64')})).result.assetId
  const asset=(await go('asset.inspect',{assetId:sourceAssetId})).result.asset
  for(const [i,g] of c.guards.entries()){await go('selection.create_mask',{assetId:sourceAssetId,mode:'rectangle',...g});await go('protected_regions.save',{assetId:sourceAssetId,name:'Preserve visual region '+(i+1)})}
  const roi=await go('selection.create_mask',{assetId:sourceAssetId,mode:'rectangle',...c.selection})
  const args={data:source.toString('base64'),sourceAssetId,expectedVersion:roi.version,protectedIndices:c.temporary.map(([x,y])=>y*c.im.w+x)}
  const d=(await go('pixel_refinement.diagnostic_inspect',{...args,candidateLimit:4096})).result
  const marks=c.marks??c.areas.flatMap(({x,y,width,height})=>Array.from({length:width*height},(_,i)=>[x+i%width,y+Math.floor(i/width)]))
  const indices=[...new Set(marks.map(([x,y])=>y*c.im.w+x))].filter(i=>c.im.data[i*4+3]>0&&c.im.data[i*4+3]<255)
  const req={...args,action:'remove-partial',indices},preview=(await go('pixel_refinement.diagnostic_preview',req)).result
  const changed=decode(Buffer.from(preview.data,'base64')),expected=Buffer.from(c.im.data)
  for(const i of indices)expected.fill(0,i*4,i*4+4)
  assert.deepEqual(changed.data,expected);assert.equal((await go('render.preview',{assetId:sourceAssetId})).result.data,source.toString('base64'))
  for(const i of indices)assert.equal(changed.data[i*4+3],0)
  const imgBoard=bitmap(c.im.w*2+4,c.im.h);blit(imgBoard,c.im);blit(imgBoard,changed,c.im.w+4,0)
  for(const [name,im]of [['source',c.im],['candidate',changed],['comparison-1x',imgBoard],['comparison-4x',resize(imgBoard,imgBoard.w*4,imgBoard.h*4)]])writeFileSync(join(out,c.slug+'-'+name+'.png'),png(im))
  const row={slug:c.slug,sourceSha256:sha(source),size:[c.im.w,c.im.h],sourceVisible:d.counts.visible,sourcePartialAlpha:d.counts.partialAlpha.total,
   namedProtection:preview.savedProtectedPixels,unionProtection:preview.protectedPixels,explicitSelectedPixels:preview.changedPixels,remainingPartial: d.counts.partialAlpha.total-preview.changedPixels,
   candidateListTruncated:d.candidateIndicesTruncated.partialAlpha,guards:c.guards,manualAreas:c.areas??null,unselectedRGBAExact:true,sourceUnchanged:true,outsideProjectPalettePixels:preview.outsideProjectPalettePixels,scope:c.scope}
  if(c.slug==='controlled-shrub'){
   const saved=await go('pixel_refinement.diagnostic_create_copy',{...req,fingerprint:preview.fingerprint,name:'Reviewed matte control'})
   assert.equal(saved.version,roi.version+1)
   const copyId=saved.result.assetId,sourceGuard=(await go('protected_regions.list',{assetId:sourceAssetId})).result,copyGuard=(await go('protected_regions.list',{assetId:copyId})).result
   assert.deepEqual(sourceGuard,copyGuard);assert.equal((await go('render.preview',{assetId:copyId})).result.data,preview.data)
   assert.equal((await go('render.preview',{assetId:copyId,selection:true})).result.data,(await go('render.preview',{assetId:sourceAssetId,selection:true})).result.data)
   const portable=Buffer.from((await go('project.export_file')).result.data,'base64'),reopened=(await app.call('project.import_file',{data:portable.toString('base64')})).result.id
   assert.equal((await app.call('render.preview',{projectId:reopened,assetId:copyId})).result.data,preview.data)
   assert.deepEqual((await app.call('protected_regions.list',{projectId:reopened,assetId:copyId})).result,sourceGuard)
   row.copyExact=true;row.portableExact=true;row.namedProtectionExact=true;writeFileSync(join(out,'controlled-matte.spriteforge'),portable)
  }else row.applied=false
  rows.push(row)
 }
 writeFileSync(join(out,'proof.json'),JSON.stringify({sourceSheetSha256:sha(sheetBytes),rows},null,2)+'\n')
 console.log(JSON.stringify(rows.map(({slug,sourcePartialAlpha,explicitSelectedPixels,remainingPartial,unionProtection,applied})=>({slug,sourcePartialAlpha,explicitSelectedPixels,remainingPartial,unionProtection,applied}))))
}finally{app.close()}
