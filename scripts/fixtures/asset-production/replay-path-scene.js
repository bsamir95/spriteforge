import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {studio} from '../../../sdk.js'
import {decode,bitmap,blit,png} from '../../../core/raster.js'
const out=resolve(process.argv[2]??'output/pilot11-path-scene')
const sample=resolve('sample/asset-production-pro')
const quiet=join(sample,'pilot10-quiet-materials')
const bytes=s=>Buffer.from(s,'base64'),sha=b=>createHash('sha256').update(b).digest('hex')
await mkdir(out,{recursive:true})
const app=studio({database:':memory:'})
try{
 const projectId=(await app.call('project.import_file',{data:(await readFile(join(sample,'pilot4/variant-families.spriteforge'))).toString('base64')})).result.id
 const run=(tool,args={})=>app.call(tool,{projectId,...args}), go=async(tool,args={})=>(await run(tool,args)).result
 const byName=new Map((await go('workspace.inspect')).assets.map(a=>[a.name,a]))
 const baseTiles={}
 for(const [role,stem] of [['foreground','quiet-track'],['background','quiet-meadow']]){
  const ids=[]
  for(const k of ['a','b','c']){
   const data=(await readFile(join(quiet,stem+'-'+k+'.sfasset.zip'))).toString('base64')
   const x=await run('editable_asset.preview',{data})
   const a=await go('editable_asset.restore',{data,fingerprint:x.result.fingerprint,expectedVersion:x.version})
   ids.push(a.assetId)
  }
  baseTiles[role+'AssetId']=ids[0];baseTiles[role+'VariantAssetIds']=ids.slice(1)
 }
 const recipe=JSON.parse(await readFile(join(quiet,'route.json'),'utf8'))
 recipe.paths.push([{x:260,y:205,width:23},{x:289,y:174,width:21},{x:310,y:151,width:19},{x:321,y:129,width:16}])
 const grid=Array.from({length:14},()=> '0'.repeat(20))
 const native=(await go('tileset.save',{baseTiles:{...baseTiles,variants:true},grid,name:'Alder glade · native grass'})).assetId
 const autoMap=(await go('tileset.preview',{assetId:native})).map
 const autoTile=autoMap.cells[0]
 const alternatives=(await go('tileset.preview',{assetId:native})).tileset.tiles.filter(t=>t.mask===null&&t.id!==autoTile)
 assert.ok(alternatives.length)
 const manualTile=alternatives[0].id
 await go('tilemap.set_variant',{assetId:native,x:0,y:0,tileId:manualTile})
 const manualMap=(await go('tileset.preview',{assetId:native})).map
 assert.equal(manualMap.cells[0],manualTile)
 assert.deepEqual(manualMap.variantOverrides,[{x:0,y:0,tileId:manualTile}])
 const pathId=(await go('terrain.path.save',{recipe,baseTiles,name:'Alder glade · continuous trail'})).assetId
 const pathAsset=(await go('workspace.inspect')).assets.find(a=>a.id===pathId)
 const layer=pathAsset.layers?.find(l=>l.name==='Continuous path')??(await go('asset.inspect',{assetId:pathId})).asset.layers.find(l=>l.name==='Continuous path')
 assert.ok(layer)
 const pathOverlay={assetId:pathId,layerId:layer.id}
 const pack=unzipSync(bytes((await go('terrain.path.export',{assetId:pathId})).data))
 const path=decode(Buffer.from(pack['path.png']))
 const placement=[
 ['Meadow broadleaf',50,102,12,10],['Wind-bent alder',103,124,12,10],['Twin-stem alder',155,90,15,10],['Wind-swept alder',181,196,12,10],
 ['Dwarf juniper',265,122,16,6],['Meadow granite',353,151,17,9],['Hearthstone workshop',321,121,62,32],['Dwarf juniper',375,113,16,6],
 ['Twin-stem alder',448,78,15,10],['Wind-bent alder',402,78,12,10],
 ['Meadow broadleaf',54,431,12,10],['Wind-swept alder',119,403,12,10],['Dwarf juniper',164,417,16,6],['Shattered Slate Shards',192,367,22,9],
 ['Twin-stem alder',286,383,15,10],['Wind-bent alder',339,428,12,10],['Meadow granite',405,410,21,12],
 ['Wind-swept alder',466,233,12,10],['Meadow broadleaf',583,270,12,10],['Dwarf juniper',594,311,16,6],['Leaning Slate Fault Ridge',421,234,25,13]
 ]
 const props=[]
 for(const [name,x,y,w,h] of placement){
  const a=byName.get(name);assert.ok(a,name)
  const anchor=a.pivot.map((v,i)=>Math.round(v*(i?a.height:a.width)))
  const collisionFootprints=[{dx:0,dy:-Math.round(h/2),width:w,height:h}]
  // Footprints stay away from the continuous path; canopy may naturally overlap.
  let hit=false;for(let py=y-h;py<y;py++)for(let px=Math.floor(x-w/2);px<Math.ceil(x+w/2);px++)if(path.data[(py*path.w+px)*4+3])hit=true
  assert.equal(hit,false,`${name} footprint overlaps path`)
  props.push({assetId:a.id,x,y,anchor,collisionFootprints})
 }
 const scene={mapId:native,spawn:[1,10],blocked:[[0,0],[19,13]],props}
 const baseline=await go('scene.stage.preview',{scene});await writeFile(join(out,'without-path.png'),bytes(baseline.data));const draft={...scene,pathOverlay}
 // The first render and save must be real production tool calls, not mock output.
 const pre=await run('scene.stage.preview',{scene:draft})
 assert.notEqual(pre.result.data,baseline.data)
 assert.deepEqual(pre.result.scene.props,baseline.scene.props)
 assert.deepEqual(pre.result.scene.blocked,baseline.scene.blocked)
 const {assetId:sceneId}=await go('scene.stage.save',{scene:draft,name:'Alder Glade · woodland trail',expectedVersion:pre.version})
 assert.equal((await go('scene.stage.preview',{assetId:sceneId})).data,pre.result.data)
 assert.equal((await go('scene.stage.preview',{scene})).data,baseline.data)
 const composite=decode(bytes(pre.result.data)),old=decode(bytes(baseline.data)),base=decode(bytes((await go('render.preview',{assetId:native})).data))
 let changed=0,overlap=0
 for(let i=0;i<composite.data.length;i+=4){
   if(composite.data.readUInt32BE(i)!==old.data.readUInt32BE(i)) {changed++;assert.equal(path.data[i+3],255,'changed off layer')}
   else if(path.data[i+3]&&old.data.readUInt32BE(i)!==base.data.readUInt32BE(i))overlap++
 }
 assert.ok(changed>20000&&overlap>0)
 await writeFile(join(out,'native-scene.png'),bytes(pre.result.data));await writeFile(join(out,'without-path.png'),bytes(baseline.data))
 const board=bitmap(composite.w*2+8,composite.h);blit(board,old,0,0);blit(board,composite,old.w+8,0)
 await writeFile(join(out,'scene-comparison.png'),png(board))
 for(const target of ['godot','phaser'])await writeFile(join(out,target+'.zip'),bytes((await go('scene.stage.export',{assetId:sceneId,target})).data))
 const portable=await go('project.export_file');await writeFile(join(out,'alder-glade.spriteforge'),bytes(portable.data))
 const re=(await app.call('project.import_file',{data:portable.data})).result.id
 assert.equal((await app.call('scene.stage.preview',{projectId:re,assetId:sceneId})).result.data,pre.result.data)
 assert.equal((await app.call('tileset.preview',{projectId:re,assetId:native})).result.map.cells[0],manualTile)
 const report={sceneId,mapId:native,pathId,pathOverlay,manualTile,changed,overlap,props:props.length,collisionRectangles:props.length,sourcePreserved:true,portableExact:true,renderHash:sha(bytes(pre.result.data))}
 await writeFile(join(out,'scene-proof.json'),JSON.stringify(report,null,2)+'\n');console.log(report)
}finally{app.close()}
