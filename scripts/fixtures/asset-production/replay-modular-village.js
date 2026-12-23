import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {studio} from '../../../sdk.js'
import {decode,region,png} from '../../../core/raster.js'
import {baseTileAtlas} from '../../../core/base-tile-atlas.js'
// Original native modular assets. JSON describes scene positions only, not artwork.
const spec=JSON.parse(await readFile(process.argv[2]??'sample/asset-production-pro/pilot13-village-layout.json','utf8'))
const out=resolve(process.argv[3]??'output/pilot13-village'),sample=resolve('sample/asset-production-pro')
const app=studio({database:':memory:'}),bytes=s=>Buffer.from(s,'base64'),sha=b=>createHash('sha256').update(b).digest('hex')
await mkdir(out,{recursive:true})
try{
 const projectId=(await app.call('project.create',{name:'Hawthorn village · modular native study'})).result.id
 const run=(tool,args={})=>app.call(tool,{projectId,...args}),go=async(tool,args={})=>(await run(tool,args)).result
 await go('style.update',{patch:{name:'Hawthorn Village',primary:'Detailed pixel art',atmosphere:'Cozy village',perspective:'Three-quarter',lighting:'Upper left',shadow:'Lower right',pixelScale:1,worldScale:32,tileSize:32,locked:false}})
 const byRole=new Map(),sourcePixels=new Map()
 async function addArchive(role,data){
   const pre=await run('editable_asset.preview',{data}),restored=await go('editable_asset.restore',{data,fingerprint:pre.result.fingerprint,expectedVersion:pre.version})
   let a=(await go('asset.inspect',{assetId:restored.assetId})).asset
   // The isolated demonstration copies use the declared established 32px
   // world grid; this normalizes synonymous native metadata, not pixels.
   if(a.pixelScale===1&&a.tileSize===32&&(a.worldScale===1||a.perspective==='3/4 top-down')){
     await go('asset.update',{assetId:a.id,patch:{worldScale:32,perspective:'Three-quarter'}})
     a=(await go('asset.inspect',{assetId:a.id})).asset
   }
   assert.equal((await go('render.preview',{assetId:a.id})).data,pre.result.data)
   byRole.set(role,a);sourcePixels.set(a.id,pre.result.data);return a.id
 }
 for(const [role,file] of Object.entries(spec.archives))await addArchive(role,(await readFile(file)).toString('base64'))
 // Existing original trees and vegetation, imported as actual native independent editable assets.
 const old=(await app.call('project.import_file',{data:(await readFile(join(sample,'pilot4/variant-families.spriteforge'))).toString('base64')})).result.id
 const oldArts=(await app.call('workspace.inspect',{projectId:old})).result.assets
 for(const name of ['Meadow broadleaf','Wind-bent alder','Twin-stem alder','Wind-swept alder','Meadow granite','Dwarf juniper']){
  const a=oldArts.find(x=>x.name===name);assert.ok(a,name)
  const archive=(await app.call('editable_asset.export',{projectId:old,assetId:a.id})).result
  await addArchive(name,archive.data)
 }
 for(const n of ['woodland-fern','meadow-tuft','woodland-wildflower','woodland-bush'])await addArchive(n,(await readFile(join(sample,'pilot12-undergrowth',n+'.sfasset.zip'))).toString('base64'))
 const baseTiles={}
 for(const [role,stem] of [['foreground','quiet-track'],['background','quiet-meadow']]){
   const ids=[];for(const k of ['a','b','c'])ids.push(await addArchive(stem+'-'+k,(await readFile(join(sample,'pilot10-quiet-materials',stem+'-'+k+'.sfasset.zip'))).toString('base64')))
   baseTiles[role+'AssetId']=ids[0];baseTiles[role+'VariantAssetIds']=ids.slice(1)
 }
 const grid=spec.grid??Array.from({length:14},()=> '0'.repeat(22))
 let sceneTiles={...baseTiles}
 if(spec.water){
   // Reuse genuine existing native natural-water base atlas slots, no alteration
   // of earlier water renderer/art. This is a new opt-in scene material study.
   const original=await go('tileset.preview',{materialPair:'grass-water',surface:'natural',preset:'project',grid:['00','00']})
   const atlas=decode(bytes(original.atlasData)),choices=original.tileset.tiles.filter(t=>t.mask===null).slice(0,3)
   const ids=[];for(const t of choices){const image=region(atlas,t.col*32,t.row*32,32,32)
     ids.push((await go('image.import',{png:png(image).toString('base64'),name:'Existing natural water slot '+t.id})).assetId)
   }
   sceneTiles={...baseTiles,foregroundAssetId:ids[0],foregroundVariantAssetIds:ids.slice(1)}
 }
 const variantWeights={foreground:[1,3,3],background:[1,3,3]}
 let terrainInput={baseTiles:{...sceneTiles,variants:true,distribution:'quiet',variantWeights}}
 if(spec.water){
   const raster=async assetId=>decode(bytes((await go('render.preview',{assetId})).data))
   const boundary={mode:'organic',strength:2,seed:31,contactProfile:{light:'nw',density:'balanced',foreground:{color:'#4d8791',facing:'light'},background:{color:'#647f57',facing:'shadow'}}}
   const generated=baseTileAtlas(await raster(sceneTiles.foregroundAssetId),await raster(sceneTiles.backgroundAssetId),{variants:true,foregroundVariants:await Promise.all(sceneTiles.foregroundVariantAssetIds.map(raster)),backgroundVariants:await Promise.all(sceneTiles.backgroundVariantAssetIds.map(raster)),distribution:'quiet',variantWeights,boundary})
   terrainInput={authored:{png:png(generated.atlas).toString('base64'),variants:generated.alternatives,distribution:generated.distribution,variantWeights:generated.variantWeights,boundary:generated.boundary,extendEdges:true}}
 }
 const map=await go('tileset.save',{...terrainInput,grid,name:'Hawthorn native terrain'})
 assert.equal(map.validation.seams,0)
 const recipe={width:grid[0].length*32,height:grid.length*32,seed:97,edgeStrength:1,paths:spec.paths}
 const path=await go('terrain.path.save',{recipe,baseTiles,name:'Hawthorn main street and entry trails'})
 const pathOverlay={assetId:path.assetId,layerId:path.asset.layers.find(l=>l.name==='Continuous path').id}
 const files=unzipSync(bytes((await go('terrain.path.export',{assetId:path.assetId})).data)),mask=decode(Buffer.from(files['path.png']))
 const props=[]
 for(const p of spec.placements){
  const a=byRole.get(p.role);assert.ok(a,p.role)
  const anchor=p.anchor??a.pivot.map((n,i)=>Math.round(n*(i?a.height:a.width)))
  const prop={assetId:a.id,x:p.x,y:p.y,anchor,...(p.footprints?{collisionFootprints:p.footprints}:{})}
  // No physics guessed from visual bounds. Explicit authored footprints only.
  for(const f of prop.collisionFootprints??[]){
    for(let y=Math.floor(p.y+f.dy-f.height/2);y<Math.ceil(p.y+f.dy+f.height/2);y++)for(let x=Math.floor(p.x+f.dx-f.width/2);x<Math.ceil(p.x+f.dx+f.width/2);x++){
      assert.ok(x>=0&&x<mask.w&&y>=0&&y<mask.h,p.role+' bounds');assert.equal(mask.data[(y*mask.w+x)*4+3],0,p.role+' footprint overlaps street')
    }
  }
  props.push(prop)
 }
 const blocked=spec.water?grid.flatMap((row,y)=>[...row].flatMap((v,x)=>v==='1'?[[x,y]]:[])):[]
 const scene={mapId:map.assetId,spawn:spec.spawn??[0,7],blocked,props,pathOverlay}
 const pre=await run('scene.stage.preview',{scene});assert.equal(pre.result.scene.props.length,props.length)
 const saved=await go('scene.stage.save',{scene,name:'Hawthorn Village · editable modular building study',expectedVersion:pre.version})
 assert.equal((await go('scene.stage.preview',{assetId:saved.assetId})).data,pre.result.data)
 for(const [id,image] of sourcePixels)assert.equal((await go('render.preview',{assetId:id})).data,image)
 const portable=await go('project.export_file');await writeFile(join(out,'hawthorn-village.spriteforge'),bytes(portable.data))
 const reopened=(await app.call('project.import_file',{data:portable.data})).result.id
 assert.equal((await app.call('scene.stage.preview',{projectId:reopened,assetId:saved.assetId})).result.data,pre.result.data)
 for(const target of ['godot','phaser'])await writeFile(join(out,target+'.zip'),bytes((await go('scene.stage.export',{assetId:saved.assetId,target})).data))
 await writeFile(join(out,'village-native.png'),bytes(pre.result.data))
 const report={sceneId:saved.assetId,mapId:map.assetId,pathOverlay,buildings:spec.buildings,props:props.length,footprints:props.reduce((n,p)=>n+(p.collisionFootprints?.length??0),0),blocked:blocked.length,sourceAssets:sourcePixels.size,portableExact:true,originalsUnchanged:true,renderHash:sha(bytes(pre.result.data)),seams:map.validation.seams}
 await writeFile(join(out,'proof.json'),JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report))
}finally{app.close()}
