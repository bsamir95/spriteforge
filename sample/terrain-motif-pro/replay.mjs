import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {studio} from '../../sdk.js'
import {captureTerrainMotif,terrainMotifPoints} from '../../public/draw-geometry.js'
import {bitmap,blit,decode,png,region} from '../../core/raster.js'
import {layout,maskAt} from '../../core/terrain.js'
import {unzipSync} from 'fflate'
import {digest} from '../../core/store.js'
const fixture=JSON.parse(readFileSync('tests/fixtures/terrain-motif-road.json'))
const out=resolve(process.argv[2]??'output/terrain-motif-pro')
mkdirSync(out,{recursive:true});const write=(name,data)=>writeFileSync(join(out,name),data)
const grid=Array.from({length:16},()=>Array(16).fill('0'))
for(let y=0;y<fixture.sourceRows.length;y++)for(let x=0;x<fixture.sourceRows[y].length;x++)grid[y+1][x+1]=fixture.sourceRows[y][x]
for(const [x,y] of fixture.linkCells)grid[y][x]='1'
const beforeGrid=grid.map(r=>r.join('')),motif=captureTerrainMotif(beforeGrid,[1,1],[5,6],true)
const next=grid.map(r=>[...r]);terrainMotifPoints(beforeGrid,motif,fixture.origins,(x,y,bit)=>next[y][x]=String(bit))
const afterGrid=next.map(r=>r.join(''))
const b64=n=>readFileSync('sample/asset-production-pro/pilot10-quiet-materials/'+n+'.png').toString('base64')
const app=studio({database:':memory:'}),go=async(tool,args={})=>(await app.call(tool,args)).result
const version=async()=>(await app.call('workspace.inspect')).version
try{
 const baseTiles={foregroundPng:b64('quiet-track-a'),backgroundPng:b64('quiet-meadow-a'),foregroundVariantPngs:[b64('quiet-track-b'),b64('quiet-track-c')],backgroundVariantPngs:[b64('quiet-meadow-b'),b64('quiet-meadow-c')],variants:true}
 const map=await go('tileset.save',{name:'Forest road junctions',baseTiles,grid:beforeGrid})
 const uniqueAssets=new Map(),props=[]
 const botany='sample/blank-asset-benchmark/botany/',ground='sample/asset-production-pro/pilot12-undergrowth/'
 const placements=[
   ['sample/python-structural-rock-pilot/candidate.sfasset.zip',316,448,12,8],
   [botany+'summer.sfasset.zip',61,224,16,8],[botany+'birch.sfasset.zip',180,190,8,8],
   [botany+'willow.sfasset.zip',280,233,16,8],[botany+'birch.sfasset.zip',450,211,8,8],
   [botany+'summer.sfasset.zip',83,333,16,8],[botany+'birch.sfasset.zip',178,348,8,8],
   [botany+'willow.sfasset.zip',440,458,16,8],[botany+'summer.sfasset.zip',229,487,16,8],
   [ground+'woodland-bush.sfasset.zip',74,172],[ground+'woodland-fern.sfasset.zip',150,280],
   [ground+'meadow-tuft.sfasset.zip',315,260],[ground+'woodland-bush.sfasset.zip',480,276],
   [ground+'woodland-wildflower.sfasset.zip',289,478],[ground+'woodland-fern.sfasset.zip',48,460],
 ]
 for(const [path,x,y,w,h] of placements){
   if(!uniqueAssets.has(path)){
     const data=readFileSync(path).toString('base64'),p=await go('editable_asset.preview',{data})
     const restored=await go('editable_asset.restore',{data,fingerprint:p.fingerprint,expectedVersion:await version()})
     uniqueAssets.set(path,(await go('asset.inspect',{assetId:restored.assetId})).asset)
   }
   const a=uniqueAssets.get(path),anchor=a.anchor?[Math.round(a.anchor[0]*a.width),Math.round(a.anchor[1]*a.height)]:[Math.floor(a.width/2),a.height]
   props.push({assetId:a.id,x,y,anchor,...(w?{collision:{width:w,height:h}}:{})})
 }
 const scene={mapId:map.assetId,spawn:[6,2],props,blocked:[]}
 const savedScene=(await go('scene.stage.save',{scene,name:'Quiet forest three junctions'})).assetId
 const before=await go('tileset.preview',{assetId:map.assetId}),beforeScene=await go('export.asset',{assetId:savedScene,format:'png'})
 const steps=[{tool:'tilemap.paint',args:{assetId:map.assetId,points:fixture.origins,terrain:{motif}},as:'motif'}],v=await version()
 const review=await go('workflow.preview',{steps})
 assert.ok(review.reviewToken);assert.equal(await version(),v)
 await go('workflow.batch',{steps,reviewToken:review.reviewToken,expectedVersion:v})
 assert.equal(await version(),v+1)
 const after=await go('tileset.preview',{assetId:map.assetId}),afterScene=await go('export.asset',{assetId:savedScene,format:'png'})
 assert.equal(review.data,after.data);assert.deepEqual(after.map.grid,afterGrid)
 assert.equal((await go('scene.stage.preview',{assetId:savedScene})).data,afterScene.data)
 assert.equal(after.validation.seams,0)
 const tiles=decode(Buffer.from(after.atlasData,'base64')),image=decode(Buffer.from(after.data,'base64')),blob=layout('blob47')
 for(let y=0;y<16;y++)for(let x=0;x<16;x++){
   const role=after.tileset.tiles.find(t=>t.id===after.map.cells[y*16+x])
   assert.equal(role.mask,afterGrid[y][x]==='1'?blob.masks[blob.lookup[maskAt(afterGrid,x,y,after.tileset.recipe.extend)]]:null)
   assert.deepEqual(region(image,x*32,y*32,32,32).data,region(tiles,role.col*32,role.row*32,32,32).data)
 }
 const board=(a,b)=>{const r=bitmap(1024,512);blit(r,decode(Buffer.from(a,'base64')),0,0);blit(r,decode(Buffer.from(b,'base64')),512,0);return png(r)}
 write('map-before-after-native.png',board(before.data,after.data))
 write('scene-before-after-native.png',board(beforeScene.data,afterScene.data))
 write('scene-native.png',Buffer.from(afterScene.data,'base64'))
 const atlas=await go('tileset.export',{assetId:map.assetId}),files=unzipSync(Buffer.from(atlas.data,'base64'))
 assert.deepEqual(JSON.parse(Buffer.from(files['tiled.tmj'])).layers[0].data,after.map.cells.map(id=>id+1))
 write('tileset.zip',Buffer.from(atlas.data,'base64'))
 for(const target of ['godot','phaser']){
   const r=await go('scene.stage.export',{assetId:savedScene,target})
   const pack=unzipSync(Buffer.from(r.data,'base64')),pre=target==='phaser'?'assets/':''
   assert.deepEqual(JSON.parse(Buffer.from(pack[pre+'map.json'])).cells,after.map.cells)
   assert.equal(JSON.parse(Buffer.from(pack[pre+'scene.json'])).props.length,props.length)
   write(target+'.zip',Buffer.from(r.data,'base64'))
 }
 const archive=await go('project.export_file',{assetIds:[savedScene]})
 const project=(await go('project.import_file',{data:archive.data})).id
 assert.equal((await app.call('scene.stage.preview',{projectId:project,assetId:savedScene})).result.data,afterScene.data)
 write('scene.spriteforge',Buffer.from(archive.data,'base64'))
 let changed=0
 for(let y=0;y<16;y++)for(let x=0;x<16;x++)if(beforeGrid[y][x]!==afterGrid[y][x])changed++
 const components=rows=>{
   const remaining=new Set(rows.flatMap((r,y)=>[...r].map((v,x)=>v==='1'?y*16+x:-1)).filter(n=>n>=0))
   const sizes=[]
   while(remaining.size){
     const first=remaining.values().next().value,q=[first];remaining.delete(first)
     for(let i=0;i<q.length;i++){
       const n=q[i],x=n%16,y=Math.floor(n/16)
       for(const [u,v] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(u>=0&&u<16&&v>=0&&v<16&&remaining.delete(v*16+u))q.push(v*16+u)
     }
     sizes.push(q.length)
   }
   return sizes.sort((a,b)=>b-a)
 }
 const roadComponentsBefore=components(beforeGrid),roadComponentsAfter=components(afterGrid)
 assert.deepEqual(roadComponentsAfter,[roadComponentsBefore.reduce((n,m)=>n+m,0)+changed])
 const report={nativeSize:[512,512],roadComponentsBefore,roadComponentsAfter,motif,origins:fixture.origins,changedCells:changed,canonicalCells:256,seams:after.validation.seams,
   decorationInstances:props.length,editableUniqueAssets:uniqueAssets.size,collisionInstances:props.filter(p=>p.collision).length,
   mapBefore:digest(Buffer.from(before.data,'base64')),mapAfter:digest(Buffer.from(after.data,'base64')),
   sceneBefore:digest(Buffer.from(beforeScene.data,'base64')),sceneAfter:digest(Buffer.from(afterScene.data,'base64')),
   atlasUnchanged:before.atlasData===after.atlasData,reviewExact:true,linkedSceneExact:true,portableReopenExact:true}
 assert.equal(report.atlasUnchanged,true)
 write('proof.json',JSON.stringify(report,null,2)+'\n')
 console.log(report)
}finally{await app.close()}
