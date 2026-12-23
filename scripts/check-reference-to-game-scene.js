// Independent native scene fixture for source vs reviewed external assets.
// Usage: node replay-scene.mjs <repo> <manifest.json> <output>
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join,dirname} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createRequire} from 'node:module'
const [repo,manifestFile,out]=process.argv.slice(2).map(v=>resolve(v))
assert.ok(repo&&manifestFile&&out,'Specify repository, accepted assets manifest and output')
mkdirSync(out,{recursive:true})
const manifest=JSON.parse(readFileSync(manifestFile,'utf8'))
const {studio}=await import(pathToFileURL(join(repo,'sdk.js')))
const {bitmap,bounds,decode,png,resize,blit}=await import(pathToFileURL(join(repo,'core/raster.js')))
const {digest}=await import(pathToFileURL(join(repo,'core/store.js')))
const {unzipSync}=createRequire(join(repo,'package.json'))('fflate')
const app=studio({database:':memory:'})
const baselineFile=join(repo,'sample/asset-production-pro/pilot2/willow-market.spriteforge'),baseline=readFileSync(baselineFile),baselineSha=digest(baseline)
const imageData=r=>Buffer.from(r.data,'base64')
const getPath=file=>resolve(dirname(manifestFile),file)
const hashFile=file=>digest(readFileSync(file))
const saveBytes=(name,data)=>writeFileSync(join(out,name),data)

try{
 const target=await app.call('project.import_file',{data:baseline.toString('base64')})
 const projectId=target.result.id,run=(tool,o={})=>app.call(tool,{projectId,...o}),go=async(tool,o={})=>(await run(tool,o)).result
 const oldAsset=(await go('workspace.inspect')).assets.find(a=>a.name==='Willow Market · scale-check scene')
 assert.ok(oldAsset,'Existing Willow Market scene missing')
 const old=(await go('asset.inspect',{assetId:oldAsset.id})).asset.sceneStage
 const ground=(await go('render.preview',{assetId:old.mapId})).data
 const style=(await go('style_profile.export')).profile
 assert.equal(style.style.pixelScale,1);assert.equal(style.style.worldScale,32);assert.equal(style.style.tileSize,32)
 assert.equal(style.style.perspective,'Three-quarter')
 const oldScene=await go('scene.stage.preview',{assetId:oldAsset.id})
 saveBytes('baseline-native.png',imageData(oldScene))
 if(manifest.styleProfile){
  // Optional: profile must be the exact same style used to adapt. If
  // deliberately expanded, record it rather than silently claiming a match.
  const desired=JSON.parse(readFileSync(getPath(manifest.styleProfile),'utf8'))
  const p=await run('style_profile.preview',{profile:desired})
  await go('style_profile.apply',{profile:p.result.profile,fingerprint:p.result.fingerprint,expectedVersion:p.version})
 }
 const activeStyle=(await go('style_profile.export')).profile
 assert.equal(activeStyle.style.pixelScale,1);assert.equal(activeStyle.style.tileSize,32)
 assert.equal(activeStyle.style.perspective,'Three-quarter')
 const actor=await go('generator.create_character',{name:'Scene native scale actor',archetype:'farmer',motion:'modular-study',facing:'down',actionPack:'standard',backpack:false,showScarf:false,feather:false,hood:'#526743',outfit:'#6c6755',skin:'#ceaa7f',hair:'#75533e'})
 const actorImage=decode(imageData(await go('render.preview',{assetId:actor.assetId,frame:0})))
 assert.deepEqual([actorImage.w,actorImage.h],[32,32])
 const palette=new Set(activeStyle.style.palette.map(s=>s.toLowerCase()))
 const saved=[]
 async function importNative(record,kind){
  const entry=record[kind],sourcePath=getPath(entry.file),bytes=readFileSync(sourcePath)
  let id,expected
  if(entry.file.endsWith('.zip')){
   const p=await run('editable_asset.preview',{data:bytes.toString('base64')})
   id=(await go('editable_asset.restore',{data:bytes.toString('base64'),fingerprint:p.result.fingerprint,expectedVersion:p.version})).assetId
   expected=decode(imageData(p.result))
  }else{
   expected=decode(bytes)
   id=(await go('image.import',{name:record.name+' · '+kind,png:bytes.toString('base64'),provenance:record.sourceUrl,license:record.license,category:'Reference study'})).assetId
  }
  const before=decode(imageData(await go('render.preview',{assetId:id})))
  assert.deepEqual(before,expected,'Imported native source changed')
  assert.ok(before.w<=256&&before.h<=256,'Unsupported external source dimensions')
  const box=bounds(before),anchor=entry.anchor??[Math.round(box.x+box.w/2),box.y+box.h]
  assert.ok(anchor.every(Number.isInteger)&&anchor[0]>=0&&anchor[0]<=before.w&&anchor[1]>=0&&anchor[1]<=before.h)
  const collision=entry.collision
  // Explicit manual/project-reviewed metadata, never inferred from arbitrary
  // external bitmap. Preserve native texels and document placement.
  await go('asset.update',{assetId:id,patch:{pixelScale:1,tileSize:32,worldScale:32,perspective:'Three-quarter',
   pivot:[anchor[0]/before.w,anchor[1]/before.h],anchor:[anchor[0]/before.w,anchor[1]/before.h],...(collision?{collision}:{})}})
  assert.deepEqual(decode(imageData(await go('render.preview',{assetId:id}))),before)
  const used=new Set(),outside=0
  for(let i=0;i<before.data.length;i+=4)if(before.data[i+3])used.add('#'+before.data.subarray(i,i+3).toString('hex'))
  const outsideColors=[...used].filter(c=>!palette.has(c)).sort()
  if(kind==='adapted'&&record.requireExactPalette)assert.equal(outsideColors.length,0)
  const footprint=collision?{dx:collision.x+collision.width/2-anchor[0],dy:collision.y+collision.height/2-anchor[1],width:collision.width,height:collision.height}:null
  if(footprint)assert.ok([footprint.dx,footprint.dy,footprint.width,footprint.height].every(Number.isInteger)&&footprint.width<=64&&footprint.height<=64,'Scene ordinary collision requires manually reviewed integer offsets and <=64px size')
  const prop={assetId:id,x:record.position[0],y:record.position[1],anchor,...(footprint?{collisionFootprints:[footprint]}:{})}
  return {id,prop,sourcePath,sourceSha:digest(bytes),rgbaSha:digest(before.data),native:[before.w,before.h],bounds:box,anchor,collision,usedColors:used.size,outsideColors}
 }
 assert.ok(manifest.accepted?.length>=2&&manifest.accepted.length<=4)
 for(const record of manifest.accepted){
  assert.equal(record.compatible,true,'Do not place incompatible external camera/scale candidates')
  assert.ok(record.sourceUrl&&record.license&&record.position?.length===2)
  const original=await importNative(record,'original'),adapted=await importNative(record,'adapted')
  // Source and adaptation must share world footprint for a meaningful A/B;
  // explicit reviewed native grid/crop can change canvas but not visible scale.
  if(!record.geometryChangeReviewed)assert.deepEqual([original.bounds.w,original.bounds.h],[adapted.bounds.w,adapted.bounds.h])
  if(!record.collisionChangeReviewed)assert.deepEqual(original.prop.collisionFootprints,adapted.prop.collisionFootprints)
  saved.push({name:record.name,sourceUrl:record.sourceUrl,license:record.license,original,adapted})
 }
 const keep=manifest.keepPropIndices??[5,0,3,4,6,7,8,9,11]
 const props=keep.map(i=>old.props[i]);assert.ok(props.every(Boolean))
 const stage={mapId:old.mapId,spawn:old.spawn,blocked:[...old.blocked],player:{assetId:actor.assetId}}
 const scenes={}
 for(const kind of ['original','adapted']){
  const candidate={...stage,props:[...props,...saved.map(a=>a[kind].prop)]}
  const preview=await go('scene.stage.preview',{scene:candidate})
  const scene=await go('scene.stage.save',{scene:candidate,name:kind==='original'?'Reference source comparison':'Reviewed external asset scene'})
  const reviewed=await go('scene.stage.preview',{assetId:scene.assetId})
  assert.equal(reviewed.data,preview.data)
  const image=decode(imageData(reviewed));saveBytes(kind+'-native.png',imageData(reviewed))
  saveBytes(kind+'-2x.png',png(resize(image,image.w*2,image.h*2)))
  scenes[kind]={id:scene.assetId,scene:candidate,pngSha:digest(imageData(reviewed)),native:[image.w,image.h]}
 }
 const a=decode(readFileSync(join(out,'original-native.png'))),b=decode(readFileSync(join(out,'adapted-native.png')))
 const board=bitmap(a.w+b.w+8,Math.max(a.h,b.h));blit(board,a,0,0);blit(board,b,a.w+8,0)
 saveBytes('scene-ab-native.png',png(board));saveBytes('scene-ab-2x.png',png(resize(board,board.w*2,board.h*2)))
 for(const target of ['godot','phaser']){
  const archive=await go('scene.stage.export',{assetId:scenes.adapted.id,target})
  saveBytes(target+'.zip',imageData(archive))
 }
 const godot=unzipSync(readFileSync(join(out,'godot.zip'))),phaser=unzipSync(readFileSync(join(out,'phaser.zip')))
 const engine=JSON.parse(Buffer.from(godot['scene.json']))
 assert.equal(engine.terrainMode,'tilemap')
 for(const file of ['scene.json','map.json','tileset.json','atlas.png',...engine.props.map(p=>p.image)])
  assert.deepEqual(Buffer.from(godot[file]),Buffer.from(phaser['assets/'+file]),file)
 for(const [i,s] of saved.entries()){
  const prop=engine.props[props.length+i]
  assert.equal(digest(decode(Buffer.from(godot[prop.image])).data),s.adapted.rgbaSha)
  assert.deepEqual(prop.anchor,s.adapted.prop.anchor);assert.deepEqual(prop.collisionFootprints,s.adapted.prop.collisionFootprints)
 }
 const pack=await go('export.reusable_pack',{assetIds:saved.map(s=>s.adapted.id)})
 saveBytes('adapted-reusable-pack.zip',imageData(pack))
 for(const [i,s] of saved.entries()){
  const edit=await go('editable_asset.export',{assetId:s.adapted.id});saveBytes('adapted-'+i+'.sfasset.zip',imageData(edit))
 }
 const portable=await go('project.export_file');saveBytes('reference-to-game.spriteforge',imageData(portable))
 const reopened=await app.call('project.import_file',{data:portable.data})
 assert.equal((await app.call('scene.stage.preview',{projectId:reopened.result.id,assetId:scenes.adapted.id})).result.data,
   (await go('scene.stage.preview',{assetId:scenes.adapted.id})).data)
 assert.equal((await go('render.preview',{assetId:old.mapId})).data,ground)
 assert.equal(hashFile(baselineFile),baselineSha)
 for(const s of saved)for(const kind of ['original','adapted'])assert.equal(hashFile(s[kind].sourcePath),s[kind].sourceSha)
 const proof={baseline:baselineFile,baselineSha,sourceUnmodified:true,styleProfileBefore:style,styleProfileUsed:activeStyle,externalAssets:saved,
   excluded:manifest.excluded??[],actorNative:[actorImage.w,actorImage.h],actorVisible:bounds(actorImage),sameGround:true,scenes,props:engine.props.length,
   tileCount:JSON.parse(Buffer.from(godot['map.json'])).cells.length,engineNativeBundlesByteEqual:true,portableReopen:true,
   metadataHandling:'Explicit authored anchor/footprint, PNG carries neither. No automatic perspective conversion and no premium art claim.'}
 saveBytes('proof.json',JSON.stringify(proof,null,2));saveBytes('style-profile.json',JSON.stringify(activeStyle,null,2))
 console.log('PASS native scene A/B, actual exports and portable reopen',scenes.adapted.native,saved.map(s=>s.name),engine.props.length)
}finally{app.close()}
