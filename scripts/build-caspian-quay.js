import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join,resolve } from 'node:path'
import { unzipSync } from 'fflate'
import { Engine } from '../core/index.js'
import { decode, bounds } from '../core/raster.js'

const output=resolve(process.argv[2]??'output/caspian-pixels')
const e=new Engine(':memory:')
const call=(projectId,name,args={})=>{
  const r=e.call(name,{projectId,...args})
  assert.ok(r.ok,name+': '+JSON.stringify(r.error))
  return r.result
}
const grid=[
  '1111111100000','1111111110000','1111111110000','1111111111000',
  '1111111110000','1111111110000','1111111000000','1111111000000','1111111100000',
]
const names={
  'quay-house':'Quay House','wind-tower':'Wind Tower',sailboat:'Lateen Skiff',olive:'Saltwind Olive',
  'fish-stall':'Fish Stall',ceramics:'Glazed Ceramics',rug:'Woven Quay Rug',lantern:'Quay Lantern',jetty:'Timber Jetty','sea-wall':'Dressed Limestone Wall'
}
const places=[
  ['quay-house',116,139,59,12],['wind-tower',232,101,30,12],
  ['olive',37,105,16,11],['olive',191,108,16,11],['fish-stall',179,173,46,9],
  ['ceramics',81,157,21,9],['ceramics',200,188,22,9],['rug',122,169],
  ['lantern',160,148,6,6],['lantern',251,163,6,6],['lantern',76,192,6,6],
  ['jetty',300,137],['sailboat',346,150],['sailboat',310,215],['sea-wall',267,188,60,9],['olive',214,238,16,10],
  ['fish-stall',79,242,46,9],['ceramics',45,251,21,9],['rug',111,248],['lantern',134,236,6,6],['sea-wall',160,49,60,9],['sea-wall',179,256,60,9],
]
const blocked=grid.flatMap((row,y)=>Array.from(row).flatMap((v,x)=>v==='0'?[ [x,y] ]:[]))
const info={}
let dayImages={}
for(const theme of ['day','dusk']){
  const path=join(output,theme)
  const read=async slug=>(await readFile(join(path,slug+'.png'))).toString('base64')
  const {id:projectId}=call('woodland','project.create',{name:'Caspian Quay / '+theme})
  const go=(action,args)=>call(projectId,action,args)
  const ids={}
  const palette=JSON.parse(await readFile(join(output,'palette.json'),'utf8'))
  const allowed=new Set(Object.values(palette).map(row=>row[theme].toLowerCase()))
  const original={}
  for(const [slug,name] of Object.entries(names)){
    const data=await read(slug), pixels=decode(Buffer.from(data,'base64'))
    assert.ok(bounds(pixels),slug)
    const occupied=[]
    for(let i=0;i<pixels.data.length;i+=4){
      const alpha=pixels.data[i+3]
      assert.ok(alpha===0||alpha===255,'Pixel art source is binary alpha')
      if(alpha){
        occupied.push(i)
        assert.ok(allowed.has('#'+pixels.data.subarray(i,i+3).toString('hex')),slug+' palette')
      }
    }
    if(theme==='day')dayImages[slug]=occupied
    else assert.deepEqual(occupied,dayImages[slug],slug+' theme changed the silhouette')
    const result=go('image.import',{name,category:'Caspian Quay',png:data,
      provenance:'Original SpriteForge sample / authored pixel coordinates / '+theme,license:'MIT'})
    ids[slug]=result.assetId
    const pos=[.5,1]
    go('asset.update',{assetId:result.assetId,patch:{pivot:pos,anchor:pos,perspective:'Top-down 3/4',
      tags:['caspian-quay',theme,'authored-pixels']}})
    original[slug]={width:pixels.w,height:pixels.h,pivot:pos}
  }
  const terrain=go('tileset.save',{name:'Limestone and Caspian Water',grid,
    baseTiles:{foregroundPng:await read('sand'),backgroundPng:await read('water'),variants:true}})
  const scene={mapId:terrain.assetId,spawn:[4,6],props:places.map(([slug,x,y,width,height])=>({
      assetId:ids[slug],x,y,...(width?{collision:{width,height}}:{})})),blocked}
  const preview=go('scene.stage.preview',{scene})
  await writeFile(join(path,'quay.png'),Buffer.from(preview.data,'base64'))
  const stage=go('scene.stage.save',{scene,name:'Caspian Quay'})
  const sceneBytes=go('scene.stage.export',{assetId:stage.assetId,target:'godot'}).data
  const files=unzipSync(Buffer.from(sceneBytes,'base64'))
  const manifest=JSON.parse(Buffer.from(files['scene.json']))
  assert.equal(manifest.terrainMode,'tilemap')
  assert.equal(manifest.props.length,places.length)
  assert.deepEqual(manifest.blocked,blocked)
  assert.equal(manifest.props.filter(x=>x.collision).length,17)
  await writeFile(join(path,'caspian-'+theme+'-godot.zip'),Buffer.from(sceneBytes,'base64'))
  const pack=go('export.reusable_pack',{assetIds:Object.values(ids)})
  assert.equal(pack.count,10)
  await writeFile(join(path,'caspian-'+theme+'-assets.zip'),Buffer.from(pack.data,'base64'))
  const {id:roundtrip}=call('woodland','project.create',{name:theme+' replay scratch'})
  assert.equal(call(roundtrip,'import.reusable_pack',{data:pack.data}).count,10)
  const file=go('project.export_file')
  const {id:reopened}=call('woodland','project.import_file',{data:file.data})
  assert.equal(call(reopened,'scene.stage.preview',{assetId:stage.assetId}).data,preview.data)
  await writeFile(join(path,'caspian-'+theme+'.spriteforge'),Buffer.from(file.data,'base64'))
  info[theme]={source:'Original authored pixel coordinates; no imported third-party art',original,placed:manifest.props.length,mode:manifest.terrainMode}
}
await mkdir(output,{recursive:true})
await writeFile(join(output,'verification.json'),JSON.stringify(info,null,2)+'\n')
console.log('10 assets × 2 palettes; identical silhouette, 22 props per map; native Godot export, reusable ZIP, exact portable SpriteForge reopen.')
