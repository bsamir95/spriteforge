import test from 'node:test'
import assert from 'node:assert/strict'
import {unzipSync} from 'fflate'
import {studio} from '../sdk.js'
import {bitmap,blit,decode,png,set} from '../core/raster.js'
import {terrainSurfaceNeighborChoice} from '../core/terrain.js'
import {brickPair} from '../scripts/fixtures/base-tiles/brick.js'
import {Engine} from '../core/index.js'
import {preparePathSegments} from '../core/continuous-path-geometry.js'

const bytes=s=>Buffer.from(s,'base64')
const b64=b=>png(b).toString('base64')
const recipe={width:193,height:137,seed:97,edgeStrength:1,paths:[
 [{x:0,y:104,width:19},{x:55,y:95,width:24},{x:95,y:60,width:16},{x:144,y:25,width:28},{x:192,y:15,width:22}],
 [{x:95,y:60,width:16},{x:112,y:89,width:25},{x:166,y:130,width:12}]
]}
function inputs(){
 const {foreground,background,baseTiles}=brickPair()
 const alter=(tile,ink)=>{
  const copy={...tile,data:Buffer.from(tile.data)}
  for(let y=8;y<24;y++)for(let x=6;x<26;x++)if((x-16)**2+(y-16)**2<64)set(copy,x,y,ink)
  return copy
 }
 const fgAlt=alter(foreground,[181,117,82,255]),bgAlt=alter(background,[112,82,59,255])
 return {baseTiles:{...baseTiles,foregroundVariantPngs:[b64(fgAlt)],backgroundVariantPngs:[b64(bgAlt)]},
   families:{foreground:[foreground,fgAlt],background:[background,bgAlt]}}
}
test('continuous branched path samples exact world-native texture pixels and exports transparent/opaque separate layers',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const call=async(tool,args)=>(await app.call(tool,args)).result
 const {baseTiles,families}=inputs(),version=(await app.call('workspace.inspect')).version
 const p=await call('terrain.path.preview',{recipe:{...recipe,edgeStrength:0},baseTiles})
 const archive=await call('terrain.path.export',{recipe:{...recipe,edgeStrength:0},baseTiles})
 assert.equal((await app.call('workspace.inspect')).version,version)
 assert.deepEqual(await call('terrain.path.preview',{recipe:{...recipe,edgeStrength:0},baseTiles}),p)
 const files=unzipSync(bytes(archive.data))
 assert.deepEqual(Object.keys(files).sort(),['composite.png','ground.png','path.json','path.png'])
 assert.deepEqual(Buffer.from(files['composite.png']),bytes(p.data))
 const ground=decode(Buffer.from(files['ground.png'])),path=decode(Buffer.from(files['path.png'])),composite=decode(Buffer.from(files['composite.png']))
 assert.equal(ground.w,193);assert.equal(ground.h,137)
 assert.deepEqual(blit(blit(bitmap(193,137),ground),path),composite)
 let visible=0
 for(let y=0;y<recipe.height;y++)for(let x=0;x<recipe.width;x++){
  const at=(y*recipe.width+x)*4,srcAt=((y%32)*32+x%32)*4,bx=Math.floor(x/32),by=Math.floor(y/32)
  for(const [role,image,salt] of [['background',ground,0xbb67ae85],['foreground',path,0x6a09e667]]){
   const alpha=image.data[at+3]
   assert.ok(alpha===0||alpha===255)
   if(role==='background')assert.equal(alpha,255)
   if(alpha===0){assert.equal(image.data.readUInt32BE(at),0);continue}
   const source=families[role][terrainSurfaceNeighborChoice(bx,by,recipe.seed^salt,families[role].length)]
   assert.equal(image.data.readUInt32BE(at),source.data.readUInt32BE(srcAt))
   if(role==='foreground')visible++
  }
 }
 assert.equal(visible,p.validation.paintedPixels)
 assert.equal(p.validation.components,1)
 assert.equal(p.validation.nativeTileMap,false);assert.equal(p.validation.collisionGenerated,false)
 assert.equal(p.validation.edgeStrengthApplied,0)
 const organic=await call('terrain.path.preview',{recipe,baseTiles})
 assert.equal(organic.validation.topologyPreserved,true)
 assert.equal(organic.validation.components,1)
 assert.ok(organic.validation.edgeAdjustedPixels>0)
 assert.notEqual(organic.data,p.data)
 const withContact=await call('terrain.path.preview',{recipe:{...recipe,contact:{color:'#B77552'}},baseTiles})
 assert.equal(withContact.validation.paintedPixels,organic.validation.paintedPixels)
 assert.ok(withContact.validation.contactPixels>0)
 const contactFiles=unzipSync(bytes((await call('terrain.path.export',{recipe:{...recipe,contact:{color:'#B77552'}},baseTiles})).data))
 const expected=unzipSync(bytes((await call('terrain.path.export',{recipe,baseTiles})).data))
 const rgba=decode(Buffer.from(contactFiles['path.png'])).data,without=decode(Buffer.from(expected['path.png'])).data
 for(let i=3;i<rgba.length;i+=4)assert.equal(rgba[i],without[i])
 const manifest=JSON.parse(Buffer.from(files['path.json']))
 assert.deepEqual((await call('terrain.path.preview',{recipe:manifest.recipe,baseTiles:manifest.baseTiles})).data,p.data)
})

test('saved continuous path uses pinned snapshots; manual raster edit and source changes remain independent of replay',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const call=async(tool,args)=>(await app.call(tool,args)).result
 const {baseTiles}=inputs()
 const fg=(await call('image.import',{name:'Native track',png:baseTiles.foregroundPng})).assetId
 const bg=(await call('image.import',{name:'Native meadow',png:baseTiles.backgroundPng})).assetId
 const fga=(await call('image.import',{name:'Track variant',png:baseTiles.foregroundVariantPngs[0]})).assetId
 const bga=(await call('image.import',{name:'Meadow variant',png:baseTiles.backgroundVariantPngs[0]})).assetId
 const sources={foregroundAssetId:fg,backgroundAssetId:bg,foregroundVariantAssetIds:[fga],backgroundVariantAssetIds:[bga]}
 const p=await call('terrain.path.preview',{recipe,baseTiles:sources})
 assert.deepEqual(p,await call('terrain.path.preview',{recipe,baseTiles}))
 const before=(await app.call('workspace.inspect')).version
 const saved=await app.call('terrain.path.save',{recipe,baseTiles:sources,name:'Branching terrain',expectedVersion:before})
 assert.equal(saved.version,before+1)
 const {assetId,asset}=saved.result
 assert.deepEqual(asset.layers.map(x=>x.name),['Ground field','Continuous path'])
 assert.equal(asset.terrainPath.schemaVersion,1)
 assert.equal(asset.atlasId,undefined);assert.equal(asset.grid,undefined)
 assert.equal((await call('render.preview',{assetId})).data,p.data)
 assert.deepEqual(await call('terrain.path.preview',{assetId}),p)
 assert.equal((await call('terrain.path.export',{assetId})).data,(await call('terrain.path.export',{recipe,baseTiles:sources})).data)
 await call('history.undo',{})
 await assert.rejects(app.call('asset.inspect',{assetId}))
 await call('history.redo',{})
 assert.deepEqual(await call('terrain.path.preview',{assetId}),p)
 const edited=await call('draw.stroke',{assetId,layerId:asset.layers[1].id,points:[[0,0],[1,0]],color:'#a66046'})
 assert.notEqual((await call('render.preview',{assetId})).data,p.data)
 const normalExport=await call('export.asset',{assetId,format:'png'})
 assert.notEqual(normalExport.data,p.data)
 assert.equal(normalExport.data,(await call('render.preview',{assetId})).data)
 assert.deepEqual(await call('terrain.path.preview',{assetId}),p)
 const sourceInfo=(await call('asset.inspect',{assetId:fg})).asset
 await call('draw.stroke',{assetId:fg,layerId:sourceInfo.layers[0].id,points:[[15,15],[16,15]],color:'#d19064'})
 assert.deepEqual(await call('terrain.path.preview',{assetId}),p)
 const copy=await call('terrain.path.save',{assetId,recipe:{...recipe,edgeStrength:0}})
 assert.notEqual(copy.assetId,assetId)
 assert.notEqual((await call('render.preview',{assetId:copy.assetId})).data,p.data)
 assert.equal((await call('render.preview',{assetId})).data,normalExport.data)
 const file=await call('project.export_file',{})
 const projectId=(await app.call('project.import_file',{data:file.data})).result.id
 assert.deepEqual((await app.call('terrain.path.preview',{projectId,assetId})).result,p)
 assert.equal((await app.call('render.preview',{projectId,assetId})).result.data,normalExport.data)
 const archive=JSON.parse(Buffer.from(file.data,'base64'))
 archive.project.assets[assetId].terrainPath.sourceHashes.foreground[0]='0'.repeat(64)
 await assert.rejects(app.call('project.import_file',{data:Buffer.from(JSON.stringify(archive)).toString('base64')}),/source hash mismatch/)
})

test('continuous path validates geometry budget, opaque matching-border native sources and rejected saves without writes',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const {baseTiles,families}=inputs(),before=(await app.call('workspace.inspect')).version
 const badPair={...baseTiles}
 const invalidEdge={...families.foreground[1],data:Buffer.from(families.foreground[1].data)}
 set(invalidEdge,0,12,[255,0,0,255]);set(invalidEdge,31,12,[255,0,0,255])
 badPair.foregroundVariantPngs=[b64(invalidEdge)]
 await assert.rejects(app.call('terrain.path.save',{recipe,baseTiles:badPair}),/canonical borders/)
 const alpha={...families.background[0],data:Buffer.from(families.background[0].data)}
 alpha.data[12*32*4+3]=0
 await assert.rejects(app.call('terrain.path.save',{recipe,baseTiles:{...baseTiles,backgroundPng:b64(alpha)}}),/opaque/)
 await assert.rejects(app.call('terrain.path.save',{recipe:{...recipe,contact:{color:'#ffffff'}},baseTiles}),/foreground texture family/)
 await assert.rejects(app.call('terrain.path.save',{recipe:{...recipe,paths:[[{x:193,y:0,width:20},{x:1,y:1,width:20}]]},baseTiles}),/within the canvas/)
 await assert.rejects(app.call('terrain.path.save',{recipe:{...recipe,paths:[[{x:0,y:0,width:20},{x:0,y:0,width:10}]]},baseTiles}),/Consecutive/)
 const zigzag=Array.from({length:32},(_,i)=>({x:i%2?1023:0,y:i%2?1023:0,width:64}))
 const expensive={width:1024,height:1024,edgeStrength:2,seed:97,paths:Array(16).fill(zigzag)}
 assert.throws(()=>preparePathSegments(expensive),/projection work budget/)
 await assert.rejects(app.call('terrain.path.save',{recipe:expensive,baseTiles}),/128 control points/)
 assert.equal((await app.call('workspace.inspect')).version,before)
})
