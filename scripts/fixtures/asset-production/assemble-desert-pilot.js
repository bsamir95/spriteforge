import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,resize,png} from '../../../core/raster.js'
import {unzipSync} from 'fflate'
import {createHash} from 'node:crypto'

export const desertPalette=['#382A32','#5C3E3D','#845748','#A87558','#D09B6B','#ECD0A0','#F9E5BD','#864940','#AE6250','#D38966','#E6AA78','#6B5B52','#9B826A','#C3A17B','#E0C293','#28494B','#3D6664','#658A79','#9DB49A','#4E6146','#747C49','#A3A05E','#C4BA7D','#695B68','#9D8A8A','#CDB99C']
const hash=b=>createHash('sha256').update(b).digest('hex')
const config=JSON.parse(await readFile(process.argv[2]??'scripts/fixtures/asset-production/pilot7-desert.json','utf8'))
const out=resolve(process.argv[3]??'sample/asset-production-pro/pilot7-desert')
await mkdir(out,{recursive:true})
const app=studio({database:':memory:'})
try{
 const projectId=(await app.call('project.create',{name:'Saffron Courtyard · original authored desert art'})).result.id
 const run=(tool,args={})=>app.call(tool,{projectId,...args})
 const call=async(tool,args={})=>(await run(tool,args)).result
 await call('style.update',{patch:{name:'Saffron Courtyard',primary:'Detailed pixel art',atmosphere:'Sun-baked caravan courtyard',perspective:'Three-quarter',
  lighting:'Upper left',shadow:'Lower right',pixelScale:1,worldScale:32,tileSize:32,outline:1,outlineColor:desertPalette[0],palette:desertPalette,locked:true,
  materials:{soil:['#845748','#A87558','#D09B6B','#ECD0A0'],stone:['#6B5B52','#9B826A','#C3A17B','#E0C293'],grass:['#4E6146','#747C49','#A3A05E','#C4BA7D']}}})
 const profile=(await call('style_profile.export')).data
 await writeFile(join(out,'desert-style-profile.json'),Buffer.from(profile,'base64'))
 const records={},art={}
 for(const [role,entry] of Object.entries(config.assets)){
  const archive=await readFile(entry.archive),original=await readFile(entry.png)
  const preview=await run('editable_asset.preview',{data:archive.toString('base64')})
  assert.deepEqual(Buffer.from(preview.result.data,'base64'),original,role+' native PNG exact')
  assert.ok(preview.result.metadata.layerCount>=1)
  const {asset}=await call('editable_asset.restore',{data:archive.toString('base64'),fingerprint:preview.result.fingerprint,expectedVersion:preview.version})
  const native=Buffer.from((await call('render.preview',{assetId:asset.id})).data,'base64')
  assert.deepEqual(native,original,role+' restored PNG')
  const {width,height,pivot}=asset,anchor=pivot.map((n,i)=>Math.round(n*(i?height:width)))
  let collisionFootprints
  if(asset.collision){
   const c=asset.collision;assert.ok(c.width>0&&c.height>0)
   assert.ok(c.width>=2&&c.height>=2&&c.width<=192&&c.height<=64,'Review unsupported native foot dimensions')
   const w=c.width-c.width%2,h=c.height-c.height%2
   const midY=c.y+h/2
   // Wide contiguous feet can be represented by three adjacent integer-centered
   // rectangles. No arch-like opening and no loss of the lodge's 74px foot.
   // An odd authored size uses a documented inward one-pixel inset.
   const widths=w<=64?[w]:[Math.floor(w/6)*2,Math.floor(w/6)*2,w-2*Math.floor(w/6)*2]
   let left=c.x
   collisionFootprints=widths.map(width=>{
    assert.ok(width>=2&&width<=64&&width%2===0)
    const dx=left+width/2-anchor[0];left+=width
    return {dx,dy:midY-anchor[1],width,height:h}
   })
   assert.ok(left<=c.x+c.width&&midY+h/2<=c.y+c.height)
  }
  records[role]={assetId:asset.id,name:asset.name,width,height,anchor,collision:asset.collision??null,...(collisionFootprints?{collisionFootprints}:{}),layerCount:asset.layers.length,nativeSha256:hash(native),archiveSha256:hash(archive)}
  art[role]=native
 }
 // Neutral presentation sheet, native sprite pixels aligned on real anchors.
 const sheet=bitmap(352,224)
 for(let i=0;i<sheet.data.length;i+=4)sheet.data.set([224,194,147,255],i)
 for(const [role,x,y] of [['building',64,105],['merchant',184,105],['amphorae',288,105],
  ['palm-a',42,207],['palm-b',127,207],['agave',205,207],['sand',272,174],['flagstone',318,174]]){
  const r=records[role],b=decode(art[role])
  const anchor=role==='sand'||role==='flagstone'?[16,16]:r.anchor
  blit(sheet,b,x-anchor[0],y-anchor[1])
 }
 await writeFile(join(out,'saffron-courtyard-asset-sheet.png'),png(sheet))
 await writeFile(join(out,'saffron-courtyard-asset-sheet-3x.png'),png(resize(sheet,sheet.w*3,sheet.h*3)))
 const propRoles=Object.keys(records).filter(r=>r!=='sand'&&r!=='flagstone')
 const items=propRoles.map(role=>({assetId:records[role].assetId,...config.review[role]}))
 if(records['palm-b'])items.find(x=>x.assetId===records['palm-b'].assetId).shapeReference=records['palm-a'].assetId
 const kit=await call('quality.review_prop_kit',{items})
 assert.equal(kit.validation.status,'Passed',JSON.stringify(kit.validation))
 await writeFile(join(out,'kit-review.json'),JSON.stringify(kit,null,2))
 const grid=config.grid
 const terrainArgs={baseTiles:{foregroundAssetId:records.flagstone.assetId,backgroundAssetId:records.sand.assetId,variants:true},grid}
 const terrain=await call('tileset.preview',terrainArgs)
 assert.equal(terrain.validation.status,'Passed',JSON.stringify(terrain.validation))
 assert.equal(terrain.validation.seams,0)
 const {assetId:mapId}=await call('tileset.save',{...terrainArgs,name:'Saffron Courtyard · authored sand and flagstones'})
 const initial={mapId,spawn:config.spawn,blocked:[],props:[]}
 const empty=await run('scene.stage.preview',{scene:initial})
 const emptySaved=await call('scene.stage.save',{scene:initial,name:'Saffron Courtyard · blank terrain',expectedVersion:empty.version})
 const placed= config.placements.map(({role,x,y})=>{const r=records[role];assert.ok(r,role);return {assetId:r.assetId,x,y,anchor:r.anchor,...(r.collisionFootprints?{collisionFootprints:r.collisionFootprints}:{})}})
 let scene={...initial,props:placed}
 const members=['palm-a','palm-b'].filter(role=>records[role]).map(role=>{const r=records[role];return {assetId:r.assetId,anchor:r.anchor,...(r.collisionFootprints?{collisionFootprints:r.collisionFootprints}:{})}})
 const preset=(await call('scene.prop_brush_preset.save',{name:'Date palms · dry courtyard',members,settings:config.brush.settings})).preset
 assert.equal(preset.status,'ready')
 const plans=[]
 for(const points of config.brush.strokes){
  const before=await run('workspace.inspect')
  const args={presetId:preset.id,scene,points}
  const plan=await run('scene.prop_brush_preset.preview',args)
  assert.equal(plan.version,before.version)
  assert.equal(plan.result.placed,preset.settings.requestedCount,'all requested palm props')
  const direct=await run('scene.prop_brush.preview',{scene,points,members,...preset.settings})
  assert.deepEqual(plan.result,direct.result)
  assert.deepEqual(plan.result.scene.props.slice(0,scene.props.length),scene.props)
  const {data,...metrics}=plan.result;plans.push({points,metrics});scene=metrics.scene
 }
 // Independent geometric check for every placement, not just brush-created props.
 const extent=scene.props.flatMap((p,index)=>(p.collisionFootprints??[]).map(f=>({index,left:p.x+f.dx-f.width/2,right:p.x+f.dx+f.width/2,top:p.y+f.dy-f.height/2,bottom:p.y+f.dy+f.height/2})))
 for(let i=0;i<extent.length;i++){
  const a=extent[i]
  assert.ok(a.left>=0&&a.top>=0&&a.right<=grid[0].length*32&&a.bottom<=grid.length*32)
  for(const b of extent.slice(i+1))assert.ok(a.index===b.index||!(a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top),'Different props have intersecting physical footprints '+a.index+' '+b.index)
 }
 const final=await run('scene.stage.preview',{scene})
 const saved=await run('scene.stage.save',{scene,name:'Saffron Courtyard · playable scene',expectedVersion:final.version})
 assert.equal(saved.version,final.version+1)
 const savedId=saved.result.assetId
 const after=await call('scene.stage.preview',{assetId:savedId}),finalPng=Buffer.from(after.data,'base64')
 assert.equal(after.data,final.result.data)
 await call('history.undo');await assert.rejects(call('scene.stage.preview',{assetId:savedId}))
 await call('history.redo');assert.equal((await call('scene.stage.preview',{assetId:savedId})).data,after.data)
 assert.deepEqual((await call('scene.stage.preview',{assetId:emptySaved.assetId})).scene,initial)
 const im=decode(finalPng)
 await writeFile(join(out,'saffron-courtyard-native.png'),finalPng)
 await writeFile(join(out,'saffron-courtyard-2x.png'),png(resize(im,im.w*2,im.h*2)))
 await writeFile(join(out,'saffron-courtyard-empty.png'),Buffer.from(empty.result.data,'base64'))
 const board=bitmap(im.w*2+8,im.h);blit(board,decode(Buffer.from(empty.result.data,'base64')),0,0);blit(board,im,im.w+8,0)
 await writeFile(join(out,'saffron-courtyard-comparison.png'),png(board))
 const exportIds=new Set(Object.values(records).map(r=>r.assetId))
 for(const type of ['godot','phaser']){
  const data=Buffer.from((await call('scene.stage.export',{assetId:savedId,target:type})).data,'base64')
  const files=unzipSync(data),prefix=type==='phaser'?'assets/':'',manifest=JSON.parse(Buffer.from(files[prefix+'scene.json']).toString())
  assert.equal(manifest.props.length,scene.props.length)
  for(const [i,p] of manifest.props.entries()){
   const expected=scene.props[i];assert.ok(exportIds.has(expected.assetId));assert.deepEqual(p.anchor,expected.anchor);assert.deepEqual(p.collisionFootprints,expected.collisionFootprints)
   const role=Object.keys(records).find(k=>records[k].assetId===expected.assetId);assert.deepEqual(Buffer.from(files[prefix+p.image]),art[role])
  }
  await writeFile(join(out,'saffron-courtyard-'+type+'.zip'),data)
 }
 const project=Buffer.from((await call('project.export_file')).data,'base64')
 await writeFile(join(out,'saffron-courtyard.spriteforge'),project)
 const imported=(await app.call('project.import_file',{data:project.toString('base64')})).result.id
 const reopen=(tool,args={})=>app.call(tool,{projectId:imported,...args})
 assert.equal((await reopen('scene.stage.preview',{assetId:savedId})).result.data,after.data)
 const reopenedPreset=(await reopen('scene.prop_brush_preset.get',{presetId:preset.id})).result.preset
 assert.deepEqual(reopenedPreset,preset)
 for(const [role,record] of Object.entries(records))assert.deepEqual(Buffer.from((await reopen('render.preview',{assetId:record.assetId})).result.data,'base64'),art[role])
 const report={style:{palette:desertPalette,pixelScale:1,tileSize:32,perspective:'Three-quarter',locked:true},records,scene,grid,preset,plans,savedId,emptyId:emptySaved.assetId,kitReview:kit.validation,terrain:terrain.validation,sha256:hash(finalPng),exactProjectReopen:true,zeroInterPropCollisionOverlap:true,frameCount:1}
 await writeFile(join(out,'proof.json'),JSON.stringify(report,null,2))
 console.log(JSON.stringify({props:scene.props.length,unique:propRoles.length,native:[im.w,im.h],tileSeams:terrain.validation.seams,kitReview:kit.validation.status,palettes:kit.items.map(x=>[x.name,x.outsidePalettePixels]),reopened:true,sha256:report.sha256}))
}finally{app.close()}
