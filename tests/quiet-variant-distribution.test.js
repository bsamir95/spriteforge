import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {unzipSync} from 'fflate'
import {studio} from '../sdk.js'
import {quietVariantChoice} from '../core/quiet-variant-distribution.js'
const dir=new URL('../sample/asset-production-pro/pilot10-quiet-materials/',import.meta.url)
const b64=async name=>(await readFile(new URL(name+'.png',dir))).toString('base64')
const input=async()=>({foregroundPng:await b64('quiet-track-a'),backgroundPng:await b64('quiet-meadow-a'),foregroundVariantPngs:[await b64('quiet-track-b'),await b64('quiet-track-c')],backgroundVariantPngs:[await b64('quiet-meadow-b'),await b64('quiet-meadow-c')],variants:true})
test('quiet selector suppresses all accent neighbors, supports 1–4 choices, deterministic independent coordinates',()=>{
 for(const weights of [[1],[1,1],[1,7],[1,3,3],[3,3,1,1],[1,2,5,7],[8,8,8,8]]){
  const w=24,h=24
  for(const seed of [0,97,2147483647]){
   const a=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>quietVariantChoice(x-2,y-3,seed,weights)))
   assert.deepEqual(a,Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>quietVariantChoice(x-2,y-3,seed,weights))))
   const accent=i=>weights[i]*2<=Math.max(...weights)
   for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
    assert.ok(Number.isInteger(a[y][x])&&a[y][x]>=0&&a[y][x]<weights.length)
    if(accent(a[y][x]))for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(dx||dy)assert.ok(!accent(a[y+dy][x+dx]))
   }
  }
 }
})
test('actual quiet authored art: legacy exact, relative weights and accent isolation, manual choice, paint, ZIP and portable replay',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const go=async(tool,args={})=>(await app.call(tool,args)).result
 const baseTiles=await input(),grid=Array.from({length:14},(_,y)=>y>=2&&y<12?'001111111100':'000000000000')
 const prior=await go('tileset.preview',{baseTiles,grid}),explicit=await go('tileset.preview',{baseTiles:{...baseTiles,distribution:'neighbor'},grid})
 assert.deepEqual(prior,explicit);assert.equal(prior.tileset.authored.variantWeights,undefined)
 const variantWeights={foreground:[1,3,3],background:[1,3,3]},quiet={...baseTiles,distribution:'quiet',variantWeights}
 const p=await go('tileset.preview',{baseTiles:quiet,grid})
 assert.equal(p.atlasData,prior.atlasData);assert.equal(p.sourceAtlasData,prior.sourceAtlasData)
 assert.equal(p.validation.seams,0);assert.equal(p.tileset.authored.distribution,'quiet')
 assert.deepEqual(p.tileset.authored.variantWeights,variantWeights)
 assert.notDeepEqual(p.map.cells,prior.map.cells)
 const a=await go('tileset.save',{baseTiles:quiet,grid})
 const current=()=>go('tileset.preview',{assetId:a.assetId})
 assert.deepEqual(await current(),p)
 const index=(x,y)=>y*p.map.width+x
 const compatible=p.tileset.tiles.find(v=>v.mask===255&&v.id!==p.map.cells[index(5,5)])
 await go('tilemap.set_variant',{assetId:a.assetId,x:5,y:5,tileId:compatible.id})
 const pinned=await current();assert.equal(pinned.map.cells[index(5,5)],compatible.id)
 await go('tilemap.paint',{assetId:a.assetId,points:[[0,13]],terrain:1})
 const painted=await current();assert.equal(painted.map.cells[index(5,5)],compatible.id)
 for(let y=0;y<11;y++)for(let x=0;x<p.map.width;x++)assert.equal(painted.map.cells[index(x,y)],pinned.map.cells[index(x,y)])
 const zipped=await go('tileset.export',{assetId:a.assetId})
 const files=unzipSync(Buffer.from(zipped.data,'base64')),map=JSON.parse(Buffer.from(files['map.json'])),meta=JSON.parse(Buffer.from(files['tileset.json']))
 assert.deepEqual(map,painted.map);assert.deepEqual(meta.authored.variantWeights,variantWeights)
 const restored=(await go('tileset.import',{data:zipped.data})).assetId
 assert.deepEqual(await go('tileset.preview',{assetId:restored}),painted)
 const portable=await go('project.export_file'),id=(await go('project.import_file',{data:portable.data})).id
 assert.deepEqual((await app.call('tileset.preview',{projectId:id,assetId:a.assetId})).result,painted)
 const before=(await app.call('workspace.inspect')).version
 for(const opts of [
  {distribution:'neighbor',variantWeights},
  {distribution:'quiet',variantWeights:{foreground:[1,3],background:[1,3,3]}},
  {distribution:'quiet',variantWeights:{foreground:[0,3,3],background:[1,3,3]}},
  {distribution:'quiet',variantWeights:{foreground:[1,9,3],background:[1,3,3]}},
  {distribution:'quiet',variantWeights:{foreground:[1.1,3,3],background:[1,3,3]}},
 ]){
  await assert.rejects(app.call('tileset.save',{baseTiles:{...baseTiles,...opts},grid}))
  assert.equal((await app.call('workspace.inspect')).version,before)
 }
 const auto=await go('tileset.preview',{baseTiles:{...baseTiles,distribution:'quiet'},grid})
 assert.deepEqual(auto.tileset.authored.variantWeights,{foreground:[3,3,1],background:[3,3,1]})
 assert.equal(auto.atlasData,prior.atlasData)
})
