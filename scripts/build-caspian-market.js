import assert from 'node:assert/strict'
import { readFile, writeFile } from 'node:fs/promises'
import { join,resolve } from 'node:path'
import { unzipSync } from 'fflate'
import { Engine } from '../core/index.js'
import { baseTileAtlas } from '../core/base-tile-atlas.js'
import { blit, bounds, decode, png } from '../core/raster.js'

const path=resolve(process.argv[2]??'output/caspian-market')
const e=new Engine(':memory:')
const run=(projectId,tool,args={})=>{
  const r=e.call(tool,{projectId,...args})
  assert.ok(r.ok,tool+': '+r.error?.message)
  return r.result
}
const projectId=run('woodland','project.create',{name:'Caspian Fish Market'}).id
const go=(tool,args)=>run(projectId,tool,args)
const bytes=slug=>readFile(join(path,slug+'.png'))
const raster=async slug=>decode(await bytes(slug))
const names={
  office:'Quayside Office','shade-house':'Netmaker’s Shop',planter:'Courtyard Olive Bed',
  crates:'Fish Crates',gear:'Coiled Rope and Nets',ceramics:'Glazed Jars','fish-stall':'Fish Counter',
  lantern:'Quay Lantern','shore-top':'Quay coping · north','shore-bottom':'Quay coping · south',
  dock:'Working Pier',skiff:'Moored Workboat',ripples:'Quiet Water Ripples',
  'ripples-low':'Basin Ripples',mooring:'Mooring Rope','entry-paving':'Office Approach Paving',
  'market-stone':'Working Stone Apron',
}
const ids={}
for(const [slug,name] of Object.entries(names)){
  const pic=await raster(slug)
  assert.ok(bounds(pic),slug)
  assert.ok(pic.data.every((v,i)=>i%4!==3||v===0||v===255),slug+' alpha')
  let asset
  if(['office','shade-house'].includes(slug)){
    asset=go('asset.create',{name,category:'Market buildings',width:pic.w,height:pic.h})
    const first=asset.asset.layers[0].id
    const layerNames=['Ground shadow','Wall shell','Roof and cornice','Doors and windows','Awning and signs']
    go('layer.update',{assetId:asset.assetId,layerId:first,patch:{name:layerNames[0]}})
    for(const [i,name] of layerNames.entries()){
      const layerId=i===0?first:go('layer.create',{assetId:asset.assetId,name}).layerId
      const im=await raster(slug+'-'+i)
      go('canvas.write_region',{assetId:asset.assetId,layerId,x:0,y:0,width:im.w,height:im.h,rgba:im.data.toString('base64')})
    }
    assert.equal(go('canvas.read_region',{assetId:asset.assetId,x:0,y:0,width:pic.w,height:pic.h}).rgba,pic.data.toString('base64'))
  }else asset=go('image.import',{name,category:'Market details',png:(await bytes(slug)).toString('base64'),
    provenance:'Author-drawn Caspian Fish Market sample; no external art',license:'MIT'})
  ids[slug]=asset.assetId
}
const grid=Array(8).fill('111111111000')
const {atlas}=baseTileAtlas(await raster('paver-0'),await raster('water'))
const variants=[]
for(let i=1;i<=6;i++){
  const tileId=48+i
  blit(atlas,await raster('paver-'+i),tileId%8*32,Math.floor(tileId/8)*32)
  variants.push({mask:255,tileId})
}
const authored={png:png(atlas).toString('base64'),variants,extendEdges:true}
const preview=go('tileset.preview',{grid,authored})
assert.equal(preview.validation.status,'Passed',JSON.stringify(preview.validation))
assert.equal(preview.validation.seams,0)
const legacy=go('tileset.preview',{grid,authored:{...authored,extendEdges:false}})
assert.equal(legacy.tileset.recipe.extend,false)
assert.equal(preview.tileset.sha256.png,legacy.tileset.sha256.png)
assert.notEqual(preview.map.sha256.png,legacy.map.sha256.png)
const {assetId:mapId}=go('tileset.save',{grid,authored,name:'Market Courtyard · limestone and basin'})
const terrain=go('tileset.export',{assetId:mapId})
const terrainCheck=run('woodland','project.create',{name:'Market terrain round trip'}).id
const imported=run(terrainCheck,'tileset.import',{data:terrain.data})
assert.equal(imported.tileset.recipe.extend,true)
assert.deepEqual(imported.map.cells,preview.map.cells)
assert.equal(imported.map.sha256.png,preview.map.sha256.png)
const pierCell=[9,3]
const blocked=grid.flatMap((row,y)=>[...row].flatMap((v,x)=>v==='0'&&(x!==pierCell[0]||y!==pierCell[1])?[[x,y]]:[]))
const places=[
  ['ripples',336,144],['ripples-low',338,255],
  ['shore-top',281,126],['shore-bottom',281,253],
  ['dock',305,139],['mooring',333,159],['skiff',348,166],
  ['entry-paving',108,125],['market-stone',213,175],
  ['office',106,105,55,12],['crates',164,109,24,10],['lantern',65,107,6,6],
  ['planter',205,116,36,13],['lantern',231,118,6,6],
  ['fish-stall',222,179,46,9],['gear',245,188,18,8],['crates',184,187,22,8],
  ['ceramics',209,191,20,8],['lantern',261,131,6,6],['lantern',262,216,6,6],
  ['shade-house',85,223,48,9],['gear',117,231,20,8],['crates',54,232,20,9],
  ['lantern',137,224,6,6],['planter',42,152,36,13],
]
const [dockSlug,dockX,dockY]=places.find(([slug])=>slug==='dock')
const dockRaster=await raster(dockSlug)
for(let y=pierCell[1]*32;y<(pierCell[1]+1)*32;y++)for(let x=pierCell[0]*32;x<(pierCell[0]+1)*32;x++){
  const px=x-(dockX-dockRaster.w/2),py=y-(dockY-dockRaster.h)
  assert.equal(dockRaster.data[(py*dockRaster.w+px)*4+3],255,'Walkable deck exposes a water pixel')
}
const sheet=go('image.import',{name:'Dockhand source poses',category:'Market characters',
  png:(await bytes('dockhand-sheet')).toString('base64'),provenance:'Author-drawn Caspian Fish Market character',license:'MIT'})
const {assetId:actorId}=go('spritesheet.slice',{assetId:sheet.assetId,width:24,height:32})
go('asset.update',{assetId:actorId,patch:{name:'Quay dockhand',anchor:[.5,29/32],pivot:[.5,29/32],license:'MIT'}})
for(let i=0;i<6;i++)go('timeline.frame',{assetId:actorId,action:'update',index:i,tag:i<2?'Idle':'Walk',duration:[470,210,102,105,103,108][i]})
for(const tag of ['Idle','Walk'])go('timeline.clip',{assetId:actorId,tag,direction:'down',loop:true})
const scene={mapId,spawn:[5,4],player:{assetId:actorId},blocked,props:places.map(([slug,x,y,width,height])=>({
  assetId:ids[slug],x,y,...(width?{collision:{width,height}}:{})
}))}
const {data}=go('scene.stage.preview',{scene})
await writeFile(join(path,'caspian-market.png'),Buffer.from(data,'base64'))
const stage=go('scene.stage.save',{scene,name:'Caspian Fish Market'})
const godot=Buffer.from(go('scene.stage.export',{assetId:stage.assetId}).data,'base64')
const files=unzipSync(godot)
const manifest=JSON.parse(Buffer.from(files['scene.json']))
assert.equal(JSON.parse(Buffer.from(files['tileset.json'])).recipe.extend,true)
assert.equal(manifest.terrainMode,'tilemap')
assert.equal(manifest.props.length,places.length)
assert.deepEqual(manifest.blocked,blocked)
assert.equal(manifest.player.clips.idle.length,2)
assert.equal(manifest.player.clips.walk.length,4)
for(const [i,prop] of manifest.props.entries())
  assert.equal(Buffer.from(files[prop.image]).toString('base64'),go('export.asset',{assetId:scene.props[i].assetId}).data)
await writeFile(join(path,'caspian-market-godot.zip'),godot)
const portable=go('project.export_file')
const reopened=run('woodland','project.import_file',{data:portable.data}).id
assert.equal(run(reopened,'scene.stage.preview',{assetId:stage.assetId}).data,data)
await writeFile(join(path,'caspian-market.spriteforge'),Buffer.from(portable.data,'base64'))
console.log('One market scene: 384×256, zero seam mismatches, '+places.length+' placed sprites, native editable Godot tilemap, exact SpriteForge reopen.')
