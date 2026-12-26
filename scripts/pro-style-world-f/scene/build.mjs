// Original native terrain authoring for Misli Meşə, not a new renderer.
// Uses existing SDK drawing, authored Blob47 map and linked continuous path.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {studio} from '../../../sdk.js'
import {bitmap,decode,png,blit,resize} from '../../../core/raster.js'
const out=resolve(process.argv[2]??'sample/pro-style-world-f/scene')
mkdirSync(out,{recursive:true})
const style=JSON.parse(readFileSync(new URL('../../../sample/pro-style-world-f/style-profile.json',import.meta.url)))
const allowed=new Set(style.style.palette.map(c=>c.toLowerCase()))
const sha=b=>createHash('sha256').update(b).digest('hex'),bytes=r=>Buffer.from(r.data,'base64'),put=(name,b)=>writeFileSync(join(out,name),b)
// Each interior cluster explicitly authored. The common edge is untouched.
// Rare small accents, uneven rhythm; no noise, hue shifts or random dithering.
const grassSpecs=[
 [[8,9,[[0,0],[1,0],[2,1]],0],[9,8,[[0,0],[1,-1]],2],[25,23,[[0,0],[1,-1]],2]],
 [[20,7,[[0,0],[1,0],[2,-1]],0],[21,6,[[0,0],[1,-1]],2],[6,23,[[0,0],[1,0],[1,-1]],2]],
 [[15,19,[[0,0],[1,0],[2,0],[3,1],[4,0]],0],[15,18,[[0,0],[1,-1],[2,0],[3,-2],[4,-1]],2],[17,17,[[0,0]],3],[4,5,[[0,0],[1,-1]],2],[26,25,[[0,0],[1,0]],0]]
]
const soilSpecs=[
 [[6,7,[[0,0],[1,0],[2,1]],2],[7,8,[[0,0],[1,0]],0],[24,24,[[0,0],[1,0]],0]],
 [[23,6,[[0,0],[1,0],[2,-1]],0],[24,5,[[0,0]],2],[10,24,[[0,0],[1,0],[2,-1],[3,-1]],2]],
 [[8,13,[[0,0],[1,0],[2,-1],[3,-1]],0],[9,12,[[0,0],[1,0],[2,-1]],2],[22,27,[[0,0],[1,-1]],2]]
]
const dimensions=[640,448],grid=Array(14).fill('0'.repeat(20))
const recipe={width:640,height:448,seed:1821,edgeStrength:2,contact:{color:style.style.materials.soil[0]},paths:[
 [{x:0,y:245,width:40},{x:86,y:232,width:46},{x:160,y:220,width:48},{x:246,y:240,width:58},{x:304,y:244,width:59},{x:408,y:224,width:47},{x:511,y:235,width:51},{x:639,y:261,width:37}],
 [{x:116,y:166,width:32},{x:115,y:194,width:35},{x:126,y:226,width:43}],
 [{x:312,y:165,width:36},{x:304,y:205,width:40},{x:304,y:244,width:48}],
 [{x:512,y:165,width:30},{x:508,y:195,width:35},{x:511,y:235,width:44}],
 [{x:357,y:238,width:42},{x:365,y:293,width:32},{x:391,y:340,width:28},{x:382,y:402,width:22},{x:389,y:447,width:23}]
]}
const layout={dimensions,coordinatePolicy:'Native world pixel anchors; envelopes are proposed reservations, not assets or collisions. Verify actual source dimensions/anchors and intersection before placement.',building:[{label:'Cottage',x:116,y:172,maxWidth:145,maxHeight:135},{label:'Workshop',x:312,y:172,maxWidth:145,maxHeight:135},{label:'Barn/store',x:512,y:172,maxWidth:145,maxHeight:135}],trees:[{label:'Broadleaf',x:83,y:390,maxWidth:110,maxHeight:110},{label:'Conifer',x:561,y:396,maxWidth:95,maxHeight:130}],props:[{label:'Well/fountain',x:210,y:324,maxWidth:64,maxHeight:70},{label:'Wood/stone prop',x:470,y:321,maxWidth:64,maxHeight:65},{label:'Small bench/container',x:87,y:312,maxWidth:54,maxHeight:46},{label:'Small cart/container',x:286,y:397,maxWidth:65,maxHeight:50}],spawn:[9,7]}
const app=studio({database:':memory:'})
const stats=encoded=>{
 const b=decode(encoded),palette=new Set(),outside=new Set();let opaque=0,partial=0,transparent=0
 for(let i=0;i<b.data.length;i+=4){const a=b.data[i+3];if(!a){transparent++;continue}if(a===255)opaque++;else partial++;const c='#'+b.data.subarray(i,i+3).toString('hex');palette.add(c);if(!allowed.has(c))outside.add(c)}
 return {width:b.w,height:b.h,opaque,partial,transparent,colors:[...palette].sort(),outside:[...outside].sort(),rgbaSha256:sha(b.data)}
}
try{
 const projectId=(await app.call('project.create',{name:'Misli Meşə · village landscape'})).result.id
 const run=async(tool,args={})=>app.call(tool,{projectId,...args})
 const go=async(...args)=>(await run(...args)).result
 const sp=await run('style_profile.preview',{profile:style});await go('style_profile.apply',{profile:style,expectedVersion:sp.version,fingerprint:sp.result.fingerprint})
 assert.deepEqual((await go('style_profile.export')).profile.style.palette,style.style.palette)
 const sourceAssets=[]
 // First inspect existing procedural path atlas honestly: project palette guard
 // is measured independently but not used if the look is unsuitable.
 let procedural
 try{
  const p=await go('tileset.preview',{materialPair:'grass-soil-organic',preset:'project',system:'blob47',seed:1821,grid:['0000','0110','0110','0000']})
  procedural={status:p.validation.status,map:stats(Buffer.from(p.data,'base64')),atlas:stats(Buffer.from(p.atlasData,'base64')),reason:'Procedural preview only; selected authored quiet base tiles for final scene.'}
 }catch(e){procedural={status:'failed',error:e.message}}
 for(const [role,specs] of [['grass',grassSpecs],['soil',soilSpecs]]){
  const ramp=style.style.materials[role]
  for(const [i,clusters] of specs.entries()){
   const {asset}=await go('asset.create',{name:'Misli Meşə '+role+' tile '+(i+1),width:32,height:32,category:'Terrain'})
   const {id:assetId,layers:[layer]}=asset
   const draw=[{kind:'rectangle',filled:true,points:[[0,0],[31,31]],color:ramp[1]}]
   for(const [x,y,points,shade] of clusters)for(const [dx,dy] of points)draw.push({kind:'pencil',points:[[x+dx,y+dy]],color:ramp[shade]})
   await go('workflow.batch',{steps:draw.map(s=>({tool:'draw.stroke',args:{...s,assetId,layerId:layer.id}}))})
   await go('asset.update',{assetId,patch:{tileSize:32,pixelScale:1,worldScale:32,perspective:style.style.perspective,description:'Original quiet seamless native authored '+role+' base variant.'}})
   const b=bytes(await go('render.preview',{assetId})),s=stats(b)
   assert.equal(s.opaque,1024);assert.equal(s.partial,0);assert.deepEqual(s.outside,[]);assert.ok(s.colors.every(c=>ramp.includes(c)))
   const im=decode(b)
   for(let n=0;n<32;n++)for(const [x,y] of [[n,0],[n,31],[0,n],[31,n]])assert.equal(im.data.readUInt32BE((y*32+x)*4),im.data.readUInt32BE(0))
   const file=role+'-'+(i+1)+'.png';put(file,b)
   sourceAssets.push({role,assetId,file,stats:s,strokes:draw.length})
  }
 }
 const [g0,g1,g2,s0,s1,s2]=sourceAssets.map(r=>r.assetId)
 const baseTiles={backgroundAssetId:g0,backgroundVariantAssetIds:[g1,g2],foregroundAssetId:s0,foregroundVariantAssetIds:[s1,s2]}
 const tileArgs={baseTiles:{...baseTiles,variants:true,distribution:'quiet',variantWeights:{background:[8,7,2],foreground:[8,7,2]}},grid}
 const mapPreview=await go('tileset.preview',tileArgs)
 assert.equal(mapPreview.validation.status,'Passed',JSON.stringify(mapPreview.validation))
 const map=await go('tileset.save',{...tileArgs,name:'Misli Meşə · native meadow tiles'}),mapId=map.assetId
 const mapAgain=await go('tileset.preview',{assetId:mapId})
 assert.equal(mapAgain.data,mapPreview.data);assert.equal(mapAgain.atlasData,mapPreview.atlasData)
 const pathPreview=await go('terrain.path.preview',{recipe,baseTiles})
 const path=await go('terrain.path.save',{recipe,baseTiles,name:'Misli Meşə · curved village lanes'})
 const pathOverlay={assetId:path.assetId,layerId:path.asset.layers[1].id}
 const pathReplay=await go('terrain.path.preview',{assetId:path.assetId})
 assert.equal(pathReplay.data,pathPreview.data)
 const terrain=bytes(await go('render.preview',{assetId:mapId})),overlay=bytes(await go('render.preview',pathOverlay))
 // Ground is the existing linked native map. Never flatten over it.
 const scene={mapId,pathOverlay,spawn:layout.spawn,blocked:[],props:[]}
 const v=(await run('workspace.inspect')).version,preview=await go('scene.stage.preview',{scene})
 assert.equal((await run('workspace.inspect')).version,v)
 const expected=blit(decode(terrain),decode(overlay))
 assert.deepEqual(decode(bytes(preview)).data,expected.data)
 const saved=await go('scene.stage.save',{scene,name:'Misli Meşə · village base',expectedVersion:v})
 const sceneId=saved.assetId
 assert.equal((await go('scene.stage.preview',{assetId:sceneId})).data,preview.data)
 const rasters={map:terrain,atlas:Buffer.from(mapPreview.atlasData,'base64'),path:overlay,scene:bytes(preview)}
 const rasterStats=Object.fromEntries(Object.entries(rasters).map(([k,b])=>[k,stats(b)]))
 for(const s of Object.values(rasterStats)){assert.deepEqual(s.outside,[]);assert.equal(s.partial,0)}
 assert.deepEqual([rasterStats.scene.width,rasterStats.scene.height],dimensions)
 const tileMeta=mapAgain.map
 // Actual neighbor-distributed tile IDs; publish repetition count, not a beauty score.
 const rows=tileMeta.cells??[]
 const tileIds=Array.isArray(rows)?rows.flat():[]
 assert.equal(tileIds.length,280)
 const tileCounts=Object.fromEntries([...new Set(tileIds)].sort((a,b)=>a-b).map(id=>[id,tileIds.filter(v=>v===id).length]))
 const sourceBoard=bitmap(96,64)
 for(const [i,a] of sourceAssets.entries())blit(sourceBoard,decode(readFileSync(join(out,a.file))),(i%3)*32,Math.floor(i/3)*32)
 put('native-texture-board.png',png(sourceBoard));put('base-native.png',bytes(preview))
 // 1x placement plan uses logical envelopes, not painted fictional assets.
 put('placement-plan.json',JSON.stringify(layout,null,2)+'\n')
 put('path-recipe.json',JSON.stringify(recipe,null,2)+'\n')
 put('path-overlay.png',overlay)
 const portable=bytes(await go('project.export_file'))
 put('village-base.spriteforge',portable)
 const reopened=(await app.call('project.import_file',{data:portable.toString('base64')})).result.id
 assert.equal((await app.call('scene.stage.preview',{projectId:reopened,assetId:sceneId})).result.data,preview.data)
 for(const a of sourceAssets)assert.equal((await app.call('render.preview',{projectId:reopened,assetId:a.assetId})).result.data,readFileSync(join(out,a.file)).toString('base64'))
 const godot=unzipSync(bytes(await go('scene.stage.export',{assetId:sceneId,target:'godot'}))),phaser=unzipSync(bytes(await go('scene.stage.export',{assetId:sceneId,target:'phaser'})))
 const m=JSON.parse(Buffer.from(godot['scene.json']))
 assert.deepEqual(m,JSON.parse(Buffer.from(phaser['assets/scene.json'])))
 for(const name of ['atlas.png','tileset.json','map.json','path-overlay.png'])assert.deepEqual(godot[name],phaser['assets/'+name])
 assert.deepEqual(Buffer.from(godot['preview.png']),bytes(preview));assert.deepEqual(Buffer.from(godot['path-overlay.png']),overlay)
 const versionAfter=(await run('workspace.inspect')).version
 const report={scope:'New original native village terrain and live curved path overlay. Proposed asset envelopes are not yet placements. No runtime/collision test or art score.',styleName:style.style.name,paletteLocked:true,projectPaletteColors:allowed.size,proceduralProbe:procedural,sourceAssets,mapId,pathAssetId:path.assetId,sceneId,rasterStats,
  mapValidation:mapPreview.validation,pathValidation:pathPreview.validation,uniqueTileIds:new Set(tileIds).size,tileCounts,
  enginePackageParity:true,basePreviewExact:true,portableReopenExact:true,portableSha256:sha(portable),versionAfter,layout,
  limitations:['Continuous road is editable raster overlay over native 32px tilemap; it is not a semantic per-cell collision/autotile map. All current cells passable.','No automatic seasonal terrain changes. Terrain texture uses explicitly authored palette-role clusters, not automatic material inference.']}
 put('base-proof.json',JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify({palette:report.projectPaletteColors,procedural,rasters:Object.fromEntries(Object.entries(rasterStats).map(([k,v])=>[k,{opaque:v.opaque,colors:v.colors.length,outside:v.outside}])),map:mapPreview.validation,path:pathPreview.validation,portable:report.portableSha256,sceneId},null,2))
}finally{await app.close()}
