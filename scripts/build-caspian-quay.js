import assert from 'node:assert/strict'
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join,resolve } from 'node:path'
import { unzipSync } from 'fflate'
import { Engine } from '../core/index.js'
import { decode, bounds, blit, png } from '../core/raster.js'
import { baseTileAtlas } from '../core/base-tile-atlas.js'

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
  'customs-house':'Customs House','rope-warehouse':'Rope Warehouse','dye-shop':'Dye Shop','wind-tower':'Wind Tower',sailboat:'Lateen Skiff',olive:'Saltwind Olive',
  'fish-stall':'Fish Stall',ceramics:'Glazed Ceramics',rug:'Woven Quay Rug',lantern:'Quay Lantern',jetty:'Timber Jetty','sea-wall':'Dressed Limestone Wall'
}
const places=[
  ['customs-house',116,139,55,12],['wind-tower',232,101,30,12],
  ['olive',37,105,16,11],['olive',191,108,16,11],['fish-stall',179,173,46,9],
  ['ceramics',81,157,21,9],['ceramics',200,188,22,9],['rug',122,169],
  ['lantern',160,148,6,6],['lantern',251,163,6,6],['lantern',76,192,6,6],
  ['jetty',300,137],['sailboat',346,150],['sailboat',310,215],['sea-wall',267,188,60,9],['olive',216,245,16,10],
  ['dye-shop',74,242,50,9],['ceramics',36,261,21,9],['rug',80,262],['lantern',134,236,6,6],['sea-wall',160,49,60,9],['rope-warehouse',160,282,64,9],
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
  const facades=new Set(['customs-house','rope-warehouse','dye-shop'])
  const layerNames=['Ground shadow','Wall shell','Roof and cornice','Doors, windows and shelves','Awning and signs']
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
    let result
    if(facades.has(slug)){
      result=go('asset.create',{name,category:'Caspian Facades',width:pixels.w,height:pixels.h})
      const assetId=result.assetId, first=go('asset.inspect',{assetId}).asset.layers[0].id
      go('layer.update',{assetId,layerId:first,patch:{name:layerNames[0]}})
      for(const [i,name] of layerNames.entries()){
        const layerId=i===0?first:go('layer.create',{assetId,name}).layerId
        const {w,h,data}=decode(await readFile(join(path,'facades',slug+'-'+i+'.png')))
        go('canvas.write_region',{assetId,layerId,x:0,y:0,width:w,height:h,rgba:data.toString('base64')})
      }
      assert.equal(go('asset.inspect',{assetId}).asset.layers.length,5)
      const {rgba}=go('canvas.read_region',{assetId:result.assetId,x:0,y:0,width:pixels.w,height:pixels.h})
      assert.ok(Buffer.from(rgba,'base64').equals(pixels.data),slug+' layer stack differs from the rendered source')
      if(slug==='customs-house'){
        const roof=go('asset.inspect',{assetId}).asset.layers.find(l=>l.name==='Roof and cornice')
        go('layer.update',{assetId,layerId:roof.id,patch:{visible:false}})
        assert.notEqual(go('canvas.read_region',{assetId,x:0,y:0,width:pixels.w,height:pixels.h}).rgba,rgba)
        go('history.undo',{})
        assert.equal(go('canvas.read_region',{assetId,x:0,y:0,width:pixels.w,height:pixels.h}).rgba,rgba)
      }
    }else result=go('image.import',{name,category:'Caspian Quay',png:data,
      provenance:'Original SpriteForge sample / authored pixel coordinates / '+theme,license:'MIT'})
    ids[slug]=result.assetId
    const pos=[.5,1]
    go('asset.update',{assetId:result.assetId,patch:{pivot:pos,anchor:pos,perspective:'Top-down 3/4',
      description:facades.has(slug)?'Original Caspian Quay modular sample, five editable pixel layers':undefined,license:'MIT',tags:['caspian-quay',theme,'authored-pixels']}})
    original[slug]={width:pixels.w,height:pixels.h,pivot:pos}
  }
  const {atlas}=baseTileAtlas(decode(Buffer.from(await read('sand'),'base64')),
    decode(Buffer.from(await read('water'),'base64')))
  const variants=[]
  for(let i=1;i<=6;i++){
    const tileId=48+i
    const variant=decode(Buffer.from(await read('sand-'+i),'base64'))
    assert.equal(variant.w,32)
    assert.equal(variant.h,32)
    blit(atlas,variant,tileId%8*32,Math.floor(tileId/8)*32)
    variants.push({mask:255,tileId})
  }
  const authored={png:png(atlas).toString('base64'),variants}
  const qa=go('tileset.preview',{grid,authored})
  assert.equal(qa.validation.status,'Passed')
  assert.equal(qa.validation.seams,0)
  const terrain=go('tileset.save',{name:'Limestone and Caspian Water',grid,authored})
  const terrainZip=unzipSync(Buffer.from(go('tileset.export',{assetId:terrain.assetId}).data,'base64'))
  const authoredMap=JSON.parse(Buffer.from(terrainZip['map.json']))
  const used=new Set(authoredMap.cells)
  assert.ok(variants.every(v=>used.has(v.tileId)),'All six alternatives should actually appear on this map')
  await writeFile(join(path,'terrain-atlas.png'),Buffer.from(terrainZip['atlas.png']))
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
  assert.equal(pack.count,12)
  await writeFile(join(path,'caspian-'+theme+'-assets.zip'),Buffer.from(pack.data,'base64'))
  const {id:roundtrip}=call('woodland','project.create',{name:theme+' replay scratch'})
  assert.equal(call(roundtrip,'import.reusable_pack',{data:pack.data}).count,12)
  const file=go('project.export_file')
  const {id:reopened}=call('woodland','project.import_file',{data:file.data})
  assert.equal(call(reopened,'scene.stage.preview',{assetId:stage.assetId}).data,preview.data)
  await writeFile(join(path,'caspian-'+theme+'.spriteforge'),Buffer.from(file.data,'base64'))
  info[theme]={source:'Original authored pixel coordinates; no imported third-party art',original,placed:manifest.props.length,mode:manifest.terrainMode,terrainVariants:7,terrainSeams:qa.validation.seams}
}
await mkdir(output,{recursive:true})
await writeFile(join(output,'verification.json'),JSON.stringify(info,null,2)+'\n')
console.log('12 assets × 2 palettes, 3 five-layer buildings and 7 limestone variations; identical silhouette, 22 props per map; native Godot export, reusable ZIP, exact portable SpriteForge reopen.')
