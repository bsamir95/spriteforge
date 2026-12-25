// Replay original native construction variations using only the reviewed public SDK.
// Usage: node scripts/fixtures/asset-production/night-building-variations.js [output]
import assert from 'node:assert/strict'
import {writeFile,readFile,mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png,resize,bounds} from '../../../core/raster.js'
import {createHash} from 'node:crypto'
import {fileURLToPath} from 'node:url'
const recipes=JSON.parse(await readFile(process.argv[3]??fileURLToPath(new URL('../../../sample/night-building-variations/recipes.json',import.meta.url)),'utf8'))
const out=resolve(process.argv[2]??'output/night-building-variations')
await mkdir(out,{recursive:true})
const app=studio({database:':memory:'}),bytes=s=>Buffer.from(s,'base64'),sha=b=>createHash('sha256').update(b).digest('hex')
const {id:projectId}=(await app.call('project.create',{name:'Night modular architecture native variations'})).result
const run=(tool,args={})=>app.call(tool,{projectId,...args}),go=async(t,a)=>(await run(t,a)).result
const proofs=[],images=[],beforeImages=[]
try{
 await go('style.update',{patch:{name:'Quiet mature architecture',primary:'Detailed pixel art',perspective:'Three-quarter',pixelScale:1,worldScale:32,tileSize:32,lighting:'Upper left',shadow:'Lower right',locked:false}})
 const style=(await go('workspace.inspect')).style
 for(const [index,recipe] of recipes.entries()){
  const version=(await run('workspace.inspect')).version
  const preview=await go('building_constructor.preview',{recipe,expectedVersion:version})
  const repeated=await go('building_constructor.preview',{recipe:preview.recipe,expectedVersion:version})
  assert.deepEqual(repeated,preview)
  const old=structuredClone(recipe)
  if(recipe.appearance.doorClearance){Object.assign(old,JSON.parse(await readFile(fileURLToPath(new URL('../../../sample/night-building-variations/recipes.json',import.meta.url)),'utf8'))[index])}else{
  for(const r of old.plan.rooms){r.roof=r.roof.replace('gambrel-','gable-').replace('barrel-','gable-');delete r.facade;delete r.roofCover}
  for(const key of ['roofCover','windowStyle','doorStyle','ornament','gableDetail','entrance','chimney'])delete old.appearance[key]
  }
  const oldPreview=await go('building_constructor.preview',{recipe:old,expectedVersion:version})
  assert.notEqual(oldPreview.metrics.pixelSha256,preview.metrics.pixelSha256)
  assert.equal((await run('workspace.inspect')).version,version)
  const applied=await run('building_constructor.apply',{recipe:preview.recipe,fingerprint:preview.fingerprint,expectedVersion:version})
  assert.equal(applied.version,version+1)
  const {asset,assetId}=applied.result
  assert.deepEqual(asset.buildingConstruction.recipe,preview.recipe)
  assert.equal((await go('render.preview',{assetId})).data,preview.data)
  const archive=await go('editable_asset.export',{assetId})
  const restored=await go('editable_asset.preview',{data:archive.data})
  assert.equal(restored.data,preview.data);assert.deepEqual(restored.metadata.buildingConstruction,asset.buildingConstruction)
  const placement=await go('building_constructor.placement',{assetId,x:320,y:220})
  const reusable=await go('export.reusable_asset',{assetId})
  assert.equal(reusable.metadata.buildingConstructionPixelsMatch,true)
  const native=decode(bytes(preview.data)),bbox=bounds(native)
  const slug=['barn','chapel','workshop'][index]
  await writeFile(join(out,slug+'.png'),bytes(preview.data))
  await writeFile(join(out,slug+'-legacy.png'),bytes(oldPreview.data))
  await writeFile(join(out,slug+'.sfasset.zip'),bytes(archive.data))
  await writeFile(join(out,slug+'-reusable.zip'),bytes(reusable.data))
  images.push({native,pivot:preview.pivot});beforeImages.push({native:decode(bytes(oldPreview.data)),pivot:oldPreview.pivot})
  const props=placement.prop
  proofs.push({assetId,name:recipe.name,slug,width:asset.width,height:asset.height,groundAnchor:preview.pivot,
    footprint:preview.collisionRects,collisionFootprints:props.collisionFootprints,
    lighting:'Upper left',shadow:'Lower right',perspective:'Three-quarter',worldScale:asset.worldScale,tileSize:asset.tileSize,pixelScale:asset.pixelScale,
    layerCount:asset.layers.length,bounds:bbox,pixelSha256:preview.metrics.pixelSha256,pngSha256:sha(bytes(preview.data)),doorFoot:preview.metadata.doorFoot,openings:preview.metadata.openings,
    architectureProfile:preview.metadata.architectureProfile,roofGroups:preview.metadata.roofGroups,
    legacyPixelSha256:oldPreview.metrics.pixelSha256,editableArchiveExact:true})
 }
 const portraitBoard=(rows)=>{
  const col=210,row=180,board=bitmap(col*3,row*rows.length)
  for(const [j,list] of rows.entries())for(const [i,{native,pivot}] of list.entries())blit(board,native,i*col+Math.floor(col/2)-pivot[0],j*row+row-12-pivot[1])
  return board
 }
 const board=portraitBoard([images]),compare=portraitBoard([beforeImages,images])
 await writeFile(join(out,'board-1x.png'),png(board));await writeFile(join(out,'board-3x.png'),png(resize(board,board.w*3,board.h*3)))
 await writeFile(join(out,'before-after-2x.png'),png(resize(compare,compare.w*2,compare.h*2)))
 const portable=await go('project.export_file')
 await writeFile(join(out,'night-architecture.spriteforge'),bytes(portable.data))
 const reopened=(await app.call('project.import_file',{data:portable.data})).result.id
 for(const r of proofs){
  const a=(await app.call('asset.inspect',{projectId:reopened,assetId:r.assetId})).result.asset
  assert.equal(a.buildingConstruction.originalPixelSha256,r.pixelSha256)
  assert.equal(sha(bytes((await app.call('render.preview',{projectId:reopened,assetId:r.assetId})).result.data)),r.pngSha256)
 }
 const manifest={projectId,style,assets:proofs,portableExact:true}
 await writeFile(join(out,'manifest.json'),JSON.stringify(manifest,null,2)+'\n')
 console.log(JSON.stringify(proofs.map(p=>({name:p.name,width:p.width,height:p.height,groundAnchor:p.groundAnchor,pixelSha256:p.pixelSha256,worldScale:p.worldScale,tileSize:p.tileSize,openings:p.openings.length})),null,2))
}finally{app.close()}
