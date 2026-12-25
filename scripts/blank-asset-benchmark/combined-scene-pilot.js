// Context-only combined project: no new artwork, recolor, generator or source edits.
// Reuse final benchmark native editable archives and the exact wetland authored atlas.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {studio} from '../../sdk.js'
import {decode} from '../../core/raster.js'
const root='sample/blank-asset-benchmark',out=resolve(process.argv[2]??root+'/combined-scene')
const profile=JSON.parse(await readFile('scripts/blank-asset-benchmark/profile.json','utf8'))
const bytes=s=>Buffer.from(s,'base64'),hash=b=>createHash('sha256').update(b).digest('hex')
const app=studio({database:':memory:'})
// Ordinary scene footprints require <=64 dimensions and integer center offsets.
// A source integer rectangle with odd extent is exactly representable by two
// even segments overlapping 1 native pixel. Cross product <=4 rectangles.
function axis(start,size){
 assert.ok(Number.isInteger(start)&&Number.isInteger(size)&&size>0&&size<=127)
 if(size%2===0&&size<=64)return [{start,size}]
 const first=Math.ceil(size/4)*2,second=size-first+(size%2)
 assert.ok(first<=64&&second<=64&&second>0&&!(first%2)&&!(second%2))
 return [{start,size:first},{start:start+first-(size%2),size:second}]
}
function exactFootprints(c,anchor){
 if(!c)return []
 const pieces=axis(c.x,c.width).flatMap(x=>axis(c.y,c.height).map(y=>({dx:x.start+x.size/2-anchor[0],dy:y.start+y.size/2-anchor[1],width:x.size,height:y.size})))
 assert.ok(pieces.length<=4&&pieces.every(p=>Number.isInteger(p.dx)&&Number.isInteger(p.dy)))
 const union=new Set()
 for(const f of pieces)for(let y=anchor[1]+f.dy-f.height/2;y<anchor[1]+f.dy+f.height/2;y++)for(let x=anchor[0]+f.dx-f.width/2;x<anchor[0]+f.dx+f.width/2;x++)union.add(x+','+y)
 const source=new Set();for(let y=c.y;y<c.y+c.height;y++)for(let x=c.x;x<c.x+c.width;x++)source.add(x+','+y)
 assert.deepEqual(union,source)
 return pieces
}
await mkdir(out,{recursive:true})
try{
 const projectId=(await app.call('project.create',{name:'Rustwater · gatehouse marsh garden'})).result.id
 const run=(tool,args={})=>app.call(tool,{projectId,...args}),go=async(tool,args={})=>(await run(tool,args)).result
 assert.equal((await go('workspace.inspect')).assets.length,0)
 await go('style.update',{patch:profile})
 const originalTerrain=await readFile(join(root,'wetland','wetland-tileset.zip')),originalTerrainHash=hash(originalTerrain),files=unzipSync(originalTerrain)
 const imported=(await go('tileset.import',{data:originalTerrain.toString('base64')}))
 const baseline=await go('tileset.preview',{assetId:imported.assetId});assert.deepEqual(bytes(baseline.data),Buffer.from(files['preview.png']))
 const waterRows={5:[10,12],6:[9,14],7:[8,15],8:[8,16],9:[8,16],10:[9,16],11:[10,15],12:[12,14]}
 const grid=Array.from({length:14},(_,y)=>Array.from({length:20},(_,x)=>waterRows[y]&&x>=waterRows[y][0]&&x<=waterRows[y][1]?'0':'1').join(''))
 const stagedMap=await go('tileset.preview',{assetId:imported.assetId,grid})
 assert.equal(stagedMap.validation.seams,0);assert.equal(stagedMap.validation.unique,47)
 assert.deepEqual(stagedMap.tileset.lookup,baseline.tileset.lookup)
 assert.equal(stagedMap.atlasData,baseline.atlasData)
 const savedMap=await go('tileset.save',{assetId:imported.assetId,grid,name:'Rustwater · original wetland atlas / garden map'})
 assert.equal((await go('tileset.preview',{assetId:savedMap.assetId})).data,stagedMap.data)
 const specs=[
  ['architecture','castle'],['architecture','greenhouse'],['architecture','anvil-tongs'],
  ['botany','willow'],['botany','birch'],
  ['wetland','cattail-reeds'],['wetland','lily-leaves'],['wetland','lily-flower'],['wetland','driftwood'],['wetland','shore-stones']
 ]
 const assets={}
 const allowed=new Set(profile.palette)
 for(const [dir,name] of specs){
  const sourcePath=join(root,dir,name+'.sfasset.zip'),zip=await readFile(sourcePath),data=zip.toString('base64')
  const pre=await run('editable_asset.preview',{data})
  // Authored archive's SDK preview and saved native PNG are exact RGBA.
  const img=bytes(pre.result.data),raster=decode(img),native=decode(await readFile(join(root,dir,name+'.png')))
  assert.deepEqual(raster,native)
  const r=await go('editable_asset.restore',{data,fingerprint:pre.result.fingerprint,expectedVersion:pre.version})
  const a=(await go('asset.inspect',{assetId:r.assetId})).asset
  const restored=bytes((await go('render.preview',{assetId:a.id})).data);assert.deepEqual(decode(restored),raster)
  assert.equal(a.pixelScale,1);assert.equal(a.worldScale,32);assert.equal(a.tileSize,32)
  assert.equal(a.frames.length,1)
  const anchor=a.anchor.map((v,i)=>Math.round(v*(i?a.height:a.width)))
  assert.deepEqual(a.pivot.map((v,i)=>Math.round(v*(i?a.height:a.width))),anchor)
  const contract=(await go('export.reusable_asset',{assetId:a.id})).metadata
  assert.equal(contract.palette.outsidePalettePixels,0)
  assets[name]={id:a.id,anchor,footprints:exactFootprints(a.collision,anchor),sourceCollision:a.collision??null,sourcePath,sourceSha256:hash(zip),rgbaHash:hash(raster.data),canvas:[a.width,a.height],raster}
 }
 const locations=[
  ['castle',172,151],['greenhouse',486,143],
  ['anvil-tongs',105,204],['willow',214,285],['birch',569,223],
  ['cattail-reeds',280,220],['lily-leaves',291,246],['lily-flower',312,264],
  ['shore-stones',258,293],['driftwood',350,374],
  ['lily-leaves',447,326],['lily-flower',473,347],['cattail-reeds',518,325],['shore-stones',532,285]
 ]
 const props=locations.map(([name,x,y])=>{const a=assets[name];return {assetId:a.id,x,y,anchor:a.anchor,...(a.footprints.length?{collisionFootprints:a.footprints}:{})}})
 const blocked=[]
 for(let y=0;y<grid.length;y++)for(let x=0;x<grid[y].length;x++)if(grid[y][x]==='0')blocked.push([x,y])
 const scene={mapId:savedMap.assetId,spawn:[1,7],blocked,props}
 const closed=new Set(blocked.map(p=>p.join(',')))
 // All collider cells are dry ground, and every native artwork stays in frame.
 for(const [i,p] of props.entries()){
  const a=assets[locations[i][0]],r=a.raster
  assert.ok(p.x-p.anchor[0]>=0&&p.y-p.anchor[1]>=0&&p.x-p.anchor[0]+r.w<=640&&p.y-p.anchor[1]+r.h<=448)
  for(const f of p.collisionFootprints??[])for(let y=p.y+f.dy-f.height/2;y<p.y+f.dy+f.height/2;y++)for(let x=p.x+f.dx-f.width/2;x<p.x+f.dx+f.width/2;x++)assert.ok(!closed.has(Math.floor(x/32)+','+Math.floor(y/32)),'collision footprint crosses manual water cell')
 }
 const before=await run('scene.stage.preview',{scene})
 const saved=await go('scene.stage.save',{scene,name:'Rustwater · gatehouse marsh garden',expectedVersion:before.version})
 const after=await go('scene.stage.preview',{assetId:saved.assetId});assert.equal(after.data,before.result.data)
 const engine={}
 for(const target of ['godot','phaser']){
  const exported=await go('scene.stage.export',{assetId:saved.assetId,target}),zip=bytes(exported.data),entries=unzipSync(zip)
  const prefix=target==='phaser'?'assets/':'',manifest=JSON.parse(Buffer.from(entries[prefix+'scene.json']))
  assert.deepEqual(manifest.blocked,blocked);assert.deepEqual(manifest.spawn,scene.spawn)
  assert.equal(manifest.props.length,props.length)
  for(const [i,p] of manifest.props.entries()){
   assert.deepEqual(p.anchor,props[i].anchor);assert.deepEqual(p.collisionFootprints,props[i].collisionFootprints)
   assert.equal(hash(decode(Buffer.from(entries[prefix+p.image])).data),assets[locations[i][0]].rgbaHash)
  }
  await writeFile(join(out,'garden-'+target+'.zip'),zip);engine[target]={entries:Object.keys(entries).length,sha256:hash(zip),nativeFootprints:manifest.props.reduce((n,p)=>n+(p.collisionFootprints?.length??0),0),runtimeExecuted:false}
 }
 const portable=await go('project.export_file'),project=bytes(portable.data)
 const reopened=(await app.call('project.import_file',{data:portable.data})).result.id
 assert.equal((await app.call('scene.stage.preview',{projectId:reopened,assetId:saved.assetId})).result.data,after.data)
 assert.equal((await app.call('tileset.preview',{projectId:reopened,assetId:savedMap.assetId})).result.data,stagedMap.data)
 for(const a of Object.values(assets))assert.equal(hash(decode(bytes((await app.call('render.preview',{projectId:reopened,assetId:a.id})).result.data)).data),a.rgbaHash)
 assert.equal(hash(await readFile(join(root,'wetland','wetland-tileset.zip'))),originalTerrainHash)
 for(const a of Object.values(assets))assert.equal(hash(await readFile(a.sourcePath)),a.sourceSha256)
 await writeFile(join(out,'garden.spriteforge'),project)
 await writeFile(join(out,'garden-native.png'),bytes(after.data))
 const report={blankStart:true,profile:profile.name,pixelScale:1,tileSize:32,sourceTerrainSha256:originalTerrainHash,sameAuthoredAtlas:true,
  sceneId:saved.assetId,mapId:savedMap.assetId,mapSize:[640,448],grid,spawn:scene.spawn,blockedWaterCells:blocked.length,propCount:props.length,locations,sceneSha256:hash(bytes(after.data)),
  sourceAssets:Object.fromEntries(Object.entries(assets).map(([name,{raster,...a}])=>[name,a])),validation:stagedMap.validation,engine,portableExact:true,sourceUnchanged:true,footprintUnionsExact:true,newArtwork:false}
 await writeFile(join(out,'proof.json'),JSON.stringify(report,null,2)+'\n')
 console.log(JSON.stringify({scene:report.sceneId,size:report.mapSize,propCount:report.propCount,blocked:report.blockedWaterCells,engine,validation:report.validation}))
}finally{app.close()}
