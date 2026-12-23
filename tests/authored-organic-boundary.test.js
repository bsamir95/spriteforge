import test from 'node:test'
import assert from 'node:assert/strict'
import {unzipSync} from 'fflate'
import {studio} from '../sdk.js'
import {baseTileAtlas} from '../core/base-tile-atlas.js'
import {layout} from '../core/terrain.js'
import {bitmap,decode,png,region,set} from '../core/raster.js'
import {brickPair} from '../scripts/fixtures/base-tiles/brick.js'

const b64=b=>png(b).toString('base64')
const bytes=s=>Buffer.from(s,'base64')
const {masks}=layout('blob47')
const extract=(image,id)=>region(image,id%8*32,Math.floor(id/8)*32,32,32)
function solid(r,g,b){
 const tile=bitmap(32,32)
 for(let i=0;i<1024;i++)tile.data.set([r,g,b,255],i*4)
 return tile
}
function material(tile){return Array.from({length:1024},(_,i)=>tile.data[i*4]>100?1:0)}
function perimeter(bits){
 let p=0
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){
  const i=y*32+x
  if(x<31&&bits[i]!==bits[i+1])p++
  if(y<31&&bits[i]!==bits[i+32])p++
 }return p
}
function groups(bits,material){
 const seen=new Set(),parts=[]
 for(let i=0;i<bits.length;i++){
  if(bits[i]!==material||seen.has(i))continue
  const group=new Set([i]),stack=[i];seen.add(i)
  while(stack.length){
   const at=stack.pop(),x=at%32,y=Math.floor(at/32)
   for(const [u,v] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){
    if(u<0||v<0||u>31||v>31)continue
    const j=v*32+u
    if(!seen.has(j)&&bits[j]===material){seen.add(j);group.add(j);stack.push(j)}
   }
  }parts.push(group)
 }return parts
}
function compareTopology(before,after){
 for(const color of [0,1]){
  const a=groups(before,color),b=groups(after,color)
  assert.equal(a.length,b.length)
  const used=new Set()
  for(const c of a){
   const matches=b.flatMap((d,i)=>[...c].some(px=>d.has(px))?[i]:[])
   assert.equal(matches.length,1)
   assert.ok(!used.has(matches[0]))
   used.add(matches[0])
  }
 }
}
function exactBorder(a,b){
 for(let i=0;i<32;i++)for(const [x,y] of [[i,0],[i,31],[0,i],[31,i]]){
  const offset=(y*32+x)*4
  assert.equal(a.data.readUInt32BE(offset),b.data.readUInt32BE(offset))
 }
}
test('all 47 organic contours preserve exact joins, 4-connected component identities and perimeter bounds',()=>{
 const fg=solid(210,150,100),bg=solid(40,80,60)
 const old=baseTileAtlas(fg,bg)
 assert.deepEqual(baseTileAtlas(fg,bg,{boundary:undefined}).atlas,old.atlas)
 let changed=0
 for(const strength of [1,2,3])for(const seed of [0,17,2147483647]){
  const result=baseTileAtlas(fg,bg,{boundary:{mode:'organic',strength,seed}})
  assert.deepEqual(extract(result.atlas,46),fg)
  assert.deepEqual(extract(result.atlas,48),bg)
  let changedRoles=0,beforePerimeter=0,afterPerimeter=0
  for(let i=0;i<masks.length;i++){
   const before=extract(old.atlas,i),after=extract(result.atlas,i)
   exactBorder(before,after)
   const a=material(before),b=material(after),p=perimeter(a),q=perimeter(b)
   compareTopology(a,b)
   // Bounded shape motion, and no newly invented colors.
   assert.ok(q<=p+Math.ceil(p*[0,.12,.18,.22][strength]))
   for(let j=0;j<1024;j++){
    const rgb=after.data.readUInt32BE(j*4)
    assert.ok(rgb===fg.data.readUInt32BE(j*4)||rgb===bg.data.readUInt32BE(j*4))
   }
   if(!before.data.equals(after.data))changedRoles++
   beforePerimeter+=p;afterPerimeter+=q
  }
  assert.ok(changedRoles>=15,'At least a meaningful group of transition roles changes')
  changed+=changedRoles
  console.log(JSON.stringify({strength,seed,changedRoles,beforePerimeter,afterPerimeter}))
 }
 assert.ok(changed>150)
})

test('organic guided native material variants preserve scale, roles, palette, baked provenance and complete export/reopen',async t=>{
 const {foreground,background,baseTiles}=brickPair()
 const variant={...foreground,data:Buffer.from(foreground.data)}
 for(let y=10;y<20;y++)for(let x=6;x<23;x++)set(variant,x,y,[181,117,82,255])
 const grid=['00000000','00111100','01111110','11111000','01111110','00011100','00010000','00000000']
 const base={...baseTiles,foregroundVariantPngs:[b64(variant)],variants:false}
 const boundary={mode:'organic',strength:2,seed:91,foregroundGuideColors:['#B77552','#D19064'],backgroundGuideColors:['#70523B'],contact:{side:'foreground',color:'#A66046'}}
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const call=async(tool,args)=>(await app.call(tool,args)).result
 const old=await call('tileset.preview',{baseTiles:base,grid})
 const after=await call('tileset.preview',{baseTiles:{...base,boundary},grid})
 assert.equal(after.validation.seams,0)
 assert.equal(after.validation.status,'Passed')
 assert.notEqual(after.data,old.data)
 assert.deepEqual(after.map.cells,old.map.cells)
 assert.deepEqual(after.tileset.lookup,old.tileset.lookup)
 assert.deepEqual(after.tileset.palette,old.tileset.palette)
 assert.deepEqual(after.tileset.authored.boundary,{mode:'organic',strength:2,seed:91,foregroundGuideColors:['#b77552','#d19064'],backgroundGuideColors:['#70523b'],contact:{side:'foreground',color:'#a66046'}})
 const a=decode(bytes(old.sourceAtlasData)),b=decode(bytes(after.sourceAtlasData))
 for(const tile of [...after.tileset.authored.assignments,...after.tileset.authored.variants,{tileId:48}])exactBorder(extract(a,tile.tileId),extract(b,tile.tileId))
 assert.deepEqual(extract(b,46),foreground);assert.deepEqual(extract(b,48),background);assert.deepEqual(extract(b,49),variant)
 const {image,sha256,...meta}=after.tileset.authored
 assert.deepEqual(await call('tileset.preview',{grid,authored:{png:after.sourceAtlasData,...meta}}),after)
 const fg=(await call('image.import',{name:'Native bricks',png:base.foregroundPng})).assetId
 const bg=(await call('image.import',{name:'Native soil',png:base.backgroundPng})).assetId
 const alt=(await call('image.import',{name:'Native alternative',png:b64(variant)})).assetId
 const saved=await call('tileset.save',{grid,baseTiles:{foregroundAssetId:fg,backgroundAssetId:bg,foregroundVariantAssetIds:[alt],boundary}})
 assert.deepEqual(await call('tileset.preview',{assetId:saved.assetId}),after)
 const pack=await call('tileset.export',{assetId:saved.assetId})
 const files=unzipSync(bytes(pack.data))
 assert.deepEqual(JSON.parse(Buffer.from(files['tileset.json'])),after.tileset)
 const imported=await call('tileset.import',{data:pack.data})
 assert.deepEqual(await call('tileset.preview',{assetId:imported.assetId}),after)
 const file=await call('project.export_file',{})
 const projectId=(await app.call('project.import_file',{data:file.data})).result.id
 assert.deepEqual((await app.call('tileset.preview',{projectId,assetId:saved.assetId})).result,after)
 await call('tilemap.paint',{assetId:saved.assetId,terrain:1,points:[[0,0]]})
 const edited=await call('tileset.preview',{assetId:saved.assetId})
 assert.deepEqual(edited.tileset.authored.boundary,after.tileset.authored.boundary)
 assert.equal(edited.validation.seams,0)
 assert.equal((await call('render.preview',{assetId:saved.assetId})).data,edited.data)
 await call('history.undo',{})
 assert.deepEqual(await call('tileset.preview',{assetId:saved.assetId}),after)
 // Baked provenance persists during a source-slot recolor; no original
 // material reconstruction is promised after the user edits that artwork.
 const recolor={assetId:saved.atlasId,from:'#70523b',to:'#8a6849',sourceTile:48}
 const review=await app.call('tileset.preview_recolor_linked',recolor)
 await call('tileset.recolor_linked',{...recolor,expectedVersion:review.version,review:review.result.reviewedVersion})
 const changed=await call('tileset.preview',{assetId:saved.assetId})
 assert.deepEqual(changed.tileset.authored.boundary,after.tileset.authored.boundary)
 assert.deepEqual(changed.map.cells,after.map.cells)
 assert.notEqual(changed.data,after.data)
})
test('organic boundary invalid controls, guide and contact palette fail closed without project writes',async t=>{
 const {baseTiles}=brickPair()
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const before=(await app.call('workspace.inspect')).version
 const valid={mode:'organic',strength:2}
 const bad=[
  {...valid,strength:0},{...valid,strength:4},{...valid,seed:-1},
  {...valid,mode:'arbitrary'},
  {...valid,foregroundGuideColors:['#ffffff']},
  {...valid,backgroundGuideColors:['#d19064']},
  {...valid,foregroundGuideColors:['#b77552','#B77552']},
  {...valid,contact:{side:'foreground',color:'#70523b'}},
  {...valid,contact:{side:'outside',color:'#b77552'}},
 ]
 for(const boundary of bad)await assert.rejects(app.call('tileset.save',{baseTiles:{...baseTiles,boundary}}))
 assert.equal((await app.call('workspace.inspect')).version,before)
 const result=(await app.call('tileset.preview',{baseTiles:{...baseTiles,boundary:valid}})).result
 assert.deepEqual(result.tileset.authored.boundary,{mode:'organic',strength:2,seed:0})
})
