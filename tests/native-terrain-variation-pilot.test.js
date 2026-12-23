import test from 'node:test'
import assert from 'node:assert/strict'
import {studio} from '../sdk.js'
import {readFile} from 'node:fs/promises'
import {decode} from '../core/raster.js'

const base=new URL('../sample/asset-production-pro/pilot7-terrain/',import.meta.url)
const variants=new URL('../sample/asset-production-pro/pilot8-terrain-variants/',import.meta.url)
const b64=async (folder,name)=>(await readFile(new URL(name,folder))).toString('base64')

test('native five distinct authored variants retain real artwork, safety, local diversity and project roundtrip',async()=>{
 const app=studio({database:':memory:'})
 try{
  const go=async(tool,args={})=>(await app.call(tool,args)).result
  const config=JSON.parse(await readFile(new URL('variants.json',variants)))
  const ids={},pngs={}
  for(const [material,names] of Object.entries(config)){
   const primary=material==='foreground'?'desert-flagstone':'desert-sand'
   pngs[material]=await b64(base,primary+'.png')
   const main=decode(Buffer.from(pngs[material],'base64'))
   ids[material]=[(await go('image.import',{name:primary,png:pngs[material]})).assetId]
   for(const name of names){
    const art=await b64(variants,name+'.png'),raw=decode(Buffer.from(art,'base64'))
    assert.notDeepEqual(raw.data,main.data)
    for(let y=0;y<32;y++)for(let x=0;x<32;x++)if(x<2||x>=30||y<2||y>=30){
      const off=(y*32+x)*4;assert.equal(raw.data.readUInt32BE(off),main.data.readUInt32BE(off))
    }
    const archive=await b64(variants,name+'.sfasset.zip'),preview=await app.call('editable_asset.preview',{data:archive})
    assert.equal(preview.result.data,art)
    const {assetId}=await go('editable_asset.restore',{data:archive,fingerprint:preview.result.fingerprint,expectedVersion:preview.version})
    assert.equal((await go('render.preview',{assetId})).data,art)
    ids[material].push(assetId)
   }
  }
  const input={foregroundAssetId:ids.foreground[0],backgroundAssetId:ids.background[0],variants:true}
  const multi={...input,foregroundVariantAssetIds:ids.foreground.slice(1),backgroundVariantAssetIds:ids.background.slice(1)}
  const grid=Array.from({length:18},(_,y)=>y>=3&&y<15?'000111111111111111000':'0'.repeat(21))
  const orig=await go('tileset.preview',{baseTiles:input,grid})
  const varied=await go('tileset.preview',{baseTiles:multi,grid})
  assert.equal(varied.validation.seams,0)
  assert.equal(varied.tileset.authored.distribution,'neighbor')
  assert.equal(varied.tileset.authored.variants.length,7)
  assert.equal(varied.tileset.variants.stone.length,3)
  assert.equal(varied.tileset.variants.grass.length,4)
  for(const material of ['grass','stone'])assert.ok(varied.tileset.variants[material].every(id=>varied.map.cells.includes(id)))
  const rep=(preview,material)=>{
   const {width,height,cells}=preview.map,map=preview.map.grid
   const tiles=new Map(preview.tileset.tiles.map(t=>[t.id,t]))
   let same=0,count=0
   for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++){
    const id=cells[y*width+x],a=tiles.get(id)
    if(a.material!==material||a.mask!== (material==='grass'?null:255))continue
    for(const [dx,dy] of [[1,0],[0,1]]){
      const other=cells[(y+dy)*width+x+dx],b=tiles.get(other)
      if(b.material===material&&b.mask===a.mask){count++;same+=Number(id===other)}
    }
   }
   assert.ok(count>10);return same/count
  }
  assert.ok(rep(varied,'grass')<rep(orig,'grass')*.5)
  assert.ok(rep(varied,'stone')<rep(orig,'stone'))
  const {assetId}=await go('tileset.save',{baseTiles:multi,grid})
  const file=await go('project.export_file')
  const imported=(await app.call('project.import_file',{data:file.data})).result.id
  assert.deepEqual((await app.call('tileset.preview',{projectId:imported,assetId})).result,varied)
 }finally{app.close()}
})
