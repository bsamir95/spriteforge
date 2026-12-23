import test from 'node:test'
import assert from 'node:assert/strict'
import {unzipSync} from 'fflate'
import {studio} from '../sdk.js'
import {decode,png,region,set} from '../core/raster.js'
import {terrainSurfaceChoice,terrainSurfaceNeighborChoice} from '../core/terrain.js'
import {brickPair} from '../scripts/fixtures/base-tiles/brick.js'

const data=b=>png(b).toString('base64'), bytes=s=>Buffer.from(s,'base64')
function makePair(){
 const {foreground,background,baseTiles}=brickPair()
 function alternative(tile,color,cx){
  const copy={...tile,data:Buffer.from(tile.data)}
  for(let y=4;y<27;y++)for(let x=3;x<28;x++)if((x-cx)**2+(y-15)**2<70)set(copy,x,y,color)
  return copy
 }
 const fronts=[alternative(foreground,[181,117,82,255],9),alternative(foreground,[209,144,100,255],19)]
 const backs=[alternative(background,[112,82,59,255],9),alternative(background,[138,104,73,255],19)]
 return {foreground,background,baseTiles,fronts,backs,multi:{...baseTiles,foregroundVariantPngs:fronts.map(data),backgroundVariantPngs:backs.map(data),variants:true}}
}
const grid=Array.from({length:20},(_,y)=> y>=3&&y<17 ? '000111111111111111111000' : '0'.repeat(24))
test('authored foreground/background variants survive all native export and paint paths without modifying legacy defaults',async t=>{
 const app=studio({database:':memory:'})
 t.after(()=>app.close())
 const call=async(tool,args)=>(await app.call(tool,args)).result
 const {baseTiles,multi,fronts,backs}=makePair()
 const old=await call('tileset.preview',{baseTiles,grid})
 assert.deepEqual(await call('tileset.preview',{baseTiles:{...baseTiles,foregroundVariantPngs:[],backgroundVariantPngs:[]},grid}),old)
 const v=(await app.call('workspace.inspect')).version
 const preview=await call('tileset.preview',{baseTiles:multi,grid})
 assert.equal((await app.call('workspace.inspect')).version,v)
 assert.deepEqual(await call('tileset.preview',{baseTiles:multi,grid}),preview)
 const {tileset,map,validation}=preview
 assert.equal(tileset.authored.distribution,'neighbor')
 assert.equal(tileset.authored.assignments.length,47)
 assert.equal(tileset.authored.variants.length,7)
 assert.equal(tileset.authored.variants.filter(v=>v.mask===null).length,2)
 assert.equal(tileset.authored.variants.filter(v=>v.mask===255).length,2)
 assert.equal(validation.status,'Passed')
 assert.equal(validation.pairsChecked,420)
 assert.equal(validation.seams,0)
 assert.deepEqual(tileset.lookup,old.tileset.lookup)
 assert.equal(tileset.variants.grass.length,3)
 assert.equal(tileset.variants.stone.length,3)
 const extract=(image,id)=>region(image,id%8*32,Math.floor(id/8)*32,32,32)
 const source=decode(bytes(preview.sourceAtlasData))
 const oldSource=decode(bytes(old.sourceAtlasData))
 for(const {tileId} of tileset.authored.assignments)assert.deepEqual(extract(source,tileId),extract(oldSource,tileId))
 assert.deepEqual(extract(source,tileset.authored.backgroundTileId),extract(oldSource,old.tileset.authored.backgroundTileId))
 for(const [mask,expected] of [[255,fronts],[null,backs]]){
  const choices=tileset.authored.variants.filter(v=>v.mask===mask)
  assert.deepEqual(choices.map(v=>extract(source,v.tileId)),expected)
 }
 const ids=new Set(map.cells)
 assert.ok(tileset.variants.grass.every(id=>ids.has(id)))
 assert.ok(tileset.variants.stone.every(id=>ids.has(id)))
 for(const tile of tileset.tiles){
  if(tileset.variants.grass.includes(tile.id))assert.ok(tile.mask===null&&tile.material==='grass')
  if(tileset.variants.stone.includes(tile.id))assert.ok(tile.mask===255&&tile.material==='stone')
 }
 const authored={png:preview.sourceAtlasData,assignments:tileset.authored.assignments,backgroundTileId:tileset.authored.backgroundTileId,variants:tileset.authored.variants,distribution:'neighbor'}
 assert.deepEqual(await call('tileset.preview',{authored,grid}),preview)
 const assets=await Promise.all([['brick',baseTiles.foregroundPng],['dirt',baseTiles.backgroundPng],...fronts.map((x,i)=>['brick '+i,data(x)]),...backs.map((x,i)=>['dirt '+i,data(x)])].map(async([name,png])=>(await call('image.import',{name,png})).assetId))
 const fromAssets={foregroundAssetId:assets[0],backgroundAssetId:assets[1],foregroundVariantAssetIds:assets.slice(2,4),backgroundVariantAssetIds:assets.slice(4),variants:true}
 assert.deepEqual(await call('tileset.preview',{baseTiles:fromAssets,grid}),preview)
 const saved=await call('tileset.save',{baseTiles:fromAssets,grid})
 assert.deepEqual(await call('tileset.preview',{assetId:saved.assetId}),preview)
 const pack=await call('tileset.export',{assetId:saved.assetId})
 const files=unzipSync(bytes(pack.data))
 assert.deepEqual(JSON.parse(Buffer.from(files['map.json'])),map)
 assert.deepEqual(JSON.parse(Buffer.from(files['tileset.json'])),tileset)
 const tiled=JSON.parse(Buffer.from(files['tiled.tmj']))
 assert.deepEqual(tiled.layers[0].data,map.cells.map(id=>id+1))
 const wang=tiled.tilesets[0].wangsets[0].wangtiles
 for(const id of tileset.variants.grass){
  assert.deepEqual(wang.find(x=>x.tileid===id).wangid,Array(8).fill(2))
  const tile=tileset.tiles.find(t=>t.id===id),key=tile.col+':'+tile.row+'/0'
  const native=Buffer.from(files['terrain-editable.tres']).toString()
  assert.ok(native.includes(key+' = 0'))
  assert.ok(!native.includes(key+'/terrain_set'))
 }
 for(const id of tileset.variants.stone){
  assert.deepEqual(wang.find(x=>x.tileid===id).wangid,Array(8).fill(1))
  const tile=tileset.tiles.find(t=>t.id===id),key=tile.col+':'+tile.row+'/0'
  assert.ok(Buffer.from(files['terrain-editable.tres']).toString().includes(key+'/terrain_set = 0'))
 }
 const imported=await call('tileset.import',{data:pack.data})
 assert.deepEqual(await call('tileset.preview',{assetId:imported.assetId}),preview)
 const file=await call('project.export_file',{})
 const importedProject=(await app.call('project.import_file',{data:file.data})).result.id
 assert.deepEqual((await app.call('tileset.preview',{projectId:importedProject,assetId:saved.assetId})).result,preview)
 // Low-level creation and incremental painting must share identical source assignment.
 const second=await call('tilemap.create',{assetId:saved.atlasId,grid})
 assert.equal((await call('tileset.preview',{assetId:second.assetId})).data,preview.data)
 await call('tilemap.paint',{assetId:saved.assetId,terrain:1,points:[[0,0]]})
 const after=await call('tileset.preview',{assetId:saved.assetId})
 assert.equal(after.map.grid[0][0],'1')
 for(let y=0;y<grid.length;y++)for(let x=0;x<grid[0].length;x++)if(x>1||y>1)assert.equal(after.map.cells[y*map.width+x],map.cells[y*map.width+x])
 assert.equal((await call('render.preview',{assetId:saved.assetId})).data,after.data)
 await call('history.undo',{})
 assert.deepEqual(await call('tileset.preview',{assetId:saved.assetId}),preview)
 // Recolor one background alternative (not its border) and retain IDs/distribution.
 const bgVariant=tileset.authored.variants.find(v=>v.mask===null).tileId
 const recolor={assetId:saved.atlasId,from:'#70523b',to:'#8a6849',sourceTile:bgVariant}
 const review=await app.call('tileset.preview_recolor_linked',recolor)
 assert.ok(review.result.changedPixels>0)
 await call('tileset.recolor_linked',{...recolor,expectedVersion:review.version,review:review.result.reviewedVersion})
 const recolored=await call('tileset.preview',{assetId:saved.assetId})
 assert.equal(recolored.tileset.authored.distribution,'neighbor')
 assert.deepEqual(recolored.tileset.authored.variants,tileset.authored.variants)
 assert.deepEqual(recolored.map.cells,map.cells)
 assert.equal(recolored.validation.seams,0)
 assert.notEqual(recolored.data,preview.data)
 await call('history.undo',{})
 assert.deepEqual(await call('tileset.preview',{assetId:saved.assetId}),preview)
})

test('manual alternatives reject incompatible borders, opacity, duplicates and atlas overflow without project writes',async t=>{
 const app=studio({database:':memory:'})
 t.after(()=>app.close())
 const {baseTiles,foreground,fronts,backs,multi}=makePair()
 const version=(await app.call('workspace.inspect')).version
 const reject=(opts,pattern)=>assert.rejects(app.call('tileset.save',{baseTiles:{...baseTiles,...opts},grid}),pattern)
 const conflict={...fronts[0],data:Buffer.from(fronts[0].data)}
 set(conflict,4,0,[212,145,110,255]);set(conflict,4,31,[212,145,110,255])
 await reject({foregroundVariantPngs:[data(conflict)]},/match all canonical borders/)
 const transparent={...backs[0],data:Buffer.from(backs[0].data)};transparent.data[(10*32+10)*4+3]=0
 await reject({backgroundVariantPngs:[data(transparent)]},/opaque/)
 await reject({foregroundVariantPngs:[data(foreground)]},/duplicates/)
 await reject({foregroundVariantPngs:[data(fronts[0]),data(fronts[0])]},/duplicates/)
 await reject({foregroundVariantPngs:[...fronts.map(data),...fronts.map(data)]},/Invalid input|validation|Too big|at most/i)
 const preview=(await app.call('tileset.preview',{baseTiles:multi,grid})).result
 // Authored atlases cannot identify a background variant as a foreground role.
 await assert.rejects(app.call('tileset.save',{grid,authored:{png:preview.sourceAtlasData,variants:preview.tileset.authored.variants}}),/variation mask/)
 const variant=preview.tileset.authored.variants.find(v=>v.mask===null)
 const corrupted=decode(bytes(preview.sourceAtlasData))
 set(corrupted,variant.tileId%8*32+2,Math.floor(variant.tileId/8)*32,[212,145,110,255])
 await assert.rejects(app.call('tileset.save',{grid,authored:{png:data(corrupted),variants:preview.tileset.authored.variants,distribution:'neighbor'}}),/incompatible edges/)
 assert.equal((await app.call('workspace.inspect')).version,version)
})

test('coordinate-only neighborhood choice measurably reduces equal cardinal neighbors across supported counts without a global checkerboard',()=>{
 for(const count of [2,3,4]){
  const choices=select=>Array.from({length:32},(_,y)=>Array.from({length:32},(_,x)=>select(x,y,0,count)))
  const same=grid=>{
   let matches=0,checked=0
   for(let y=0;y<32;y++)for(let x=0;x<32;x++)for(const [dx,dy] of [[1,0],[0,1]])if(x+dx<32&&y+dy<32){
    checked++;if(grid[y][x]===grid[y+dy][x+dx])matches++
   }
   return {matches,checked}
  }
  const before=same(choices(terrainSurfaceChoice)),after=same(choices(terrainSurfaceNeighborChoice))
  assert.equal(new Set(choices(terrainSurfaceNeighborChoice).flat()).size,count)
  assert.ok(after.matches>0&&after.matches<before.matches*.8,JSON.stringify({count,before,after}))
  assert.deepEqual(choices(terrainSurfaceNeighborChoice),choices(terrainSurfaceNeighborChoice))
  console.log(JSON.stringify({count,before,after}))
 }
})
