import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {pathToFileURL, fileURLToPath} from 'node:url'
const repo=resolve(process.argv[2]??process.cwd())
const fixtureDir=fileURLToPath(new URL('.',import.meta.url))
const outputDir=resolve(process.argv[3]??'/tmp/spriteforge-native-variants-qa')
const {studio}=await import(pathToFileURL(repo+'/sdk.js'))
const {decode,png,set,bitmap}=await import(pathToFileURL(repo+'/core/raster.js'))
const {unzipSync,zipSync}=await import(pathToFileURL(repo+'/node_modules/fflate/esm/index.mjs'))
const B=x=>Buffer.from(x,'base64')
const rgb=(x)=>png(x).toString('base64')
const app=studio({database:':memory:'})
const src=repo+'/sample/asset-production-pro/pilot7-terrain/'
const v=repo+'/sample/asset-production-pro/pilot8-terrain-variants/'
const file=async p=>(await readFile(p)).toString('base64')
const palette='382A32 5C3E3D 845748 A87558 D09B6B ECD0A0 F9E5BD 864940 AE6250 D38966 E6AA78 6B5B52 9B826A C3A17B E0C293 28494B 3D6664 658A79 9DB49A 4E6146 747C49 A3A05E C4BA7D 695B68 9D8A8A CDB99C'.split(' ').map(x=>'#'+x)
const mapExpected=r=>Buffer.from(r.data,'base64')
function validateMap(r,grid){
 const sheet=decode(B(r.atlasData)),render=decode(B(r.data)),ts=r.tileset,map=r.map
 assert.equal(r.validation.status,'Passed');assert.equal(r.validation.seams,0)
 assert.deepEqual(grid,map.grid);assert.equal(map.cells.length,grid.length*grid[0].length)
 const width=grid[0].length,height=grid.length
 const neighbors=[[0,-1],[1,0],[0,1],[-1,0],[1,-1],[1,1],[-1,1],[-1,-1]]
 const masks=(x,y)=>{let m=neighbors.reduce((mask,[dx,dy],i)=>grid[y+dy]?.[x+dx]==='1'?mask|(1<<i):mask,0);return (m&15)|([[3,16],[6,32],[12,64],[9,128]].reduce((n,[owners,d])=>n|((m&owners)===owners?m&d:0),0))}
 const lookup=new Map(ts.tiles.map(o=>[o.id,o]))
 const pixel=(im,x,y)=>im.data.readUInt32BE((y*im.w+x)*4)
 let pairs=0
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const id=map.cells[y*width+x],item=lookup.get(id)
  assert.ok(item, 'map ID must reference active tile')
  assert.equal(item.material,grid[y][x]==='1'?ts.recipe.foreground:ts.recipe.background)
  assert.equal(item.mask,grid[y][x]==='1'?masks(x,y):null)
  for(let yy=0;yy<32;yy++)for(let xx=0;xx<32;xx++)assert.equal(pixel(render,x*32+xx,y*32+yy),pixel(sheet,item.col*32+xx,item.row*32+yy))
  if(x+1<width)for(let k=0;k<32;k++){
   assert.equal(pixel(render,x*32+31,y*32+k),pixel(render,(x+1)*32,y*32+k),'observed horizontal seam');pairs++
  }
  if(y+1<height)for(let k=0;k<32;k++){
   assert.equal(pixel(render,x*32+k,y*32+31),pixel(render,x*32+k,(y+1)*32),'observed vertical seam');pairs++
  }
 }
 return pairs
}
try{
 const projectId=(await app.call('project.create',{name:'Independent map stress'})).result.id
 const call=(tool,args={})=>app.call(tool,{projectId,...args})
 const c=async(tool,args)=>(await call(tool,args)).result
 await call('style.update',{patch:{name:'Desert QA',palette,locked:true,perspective:'Three-quarter',lighting:'Upper left',shadow:'Lower right',pixelScale:1,worldScale:32,tileSize:32,outline:1,outlineColor:palette[0]}})
 const legacy={foregroundPng:await file(src+'desert-flagstone.png'),backgroundPng:await file(src+'desert-sand.png'),variants:true}
 const variants=await Promise.all(['desert-flagstone-b.png','desert-flagstone-c.png','desert-sand-ripple-b.png','desert-sand-ripple-c.png'].map(s=>file(v+s)))
 const baseTiles={...legacy,foregroundVariantPngs:variants.slice(0,2),backgroundVariantPngs:variants.slice(2)}
 const oldMeta=JSON.parse(await readFile(resolve(fixtureDir,'legacy-mixed-proof.json'),'utf8'))
 const mixed=oldMeta.grid
 const old=await c('tileset.preview',{baseTiles:legacy,grid:mixed})
 assert.deepEqual(old.map,oldMeta.map);assert.deepEqual(old.tileset,oldMeta.tileset)
 assert.equal((await import('node:crypto')).createHash('sha256').update(mapExpected(old)).digest('hex'),oldMeta.map.sha256.png)
 console.log('PASS legacy exact mixed preview/cells/atlas metadata')
 // Avoid developer internals: expected masks recomputed mathematically; tile pixels compared to real PNG.
 const cases={
  mixed,
  solid0:Array(32).fill('0'.repeat(32)),
  solid1:Array(32).fill('1'.repeat(32)),
  checker:Array.from({length:32},(_,y)=>Array.from({length:32},(_,x)=>String((x+y)%2)).join('')),
  striped:Array.from({length:32},(_,y)=>Array.from({length:32},(_,x)=>String(Math.floor(x/3)%2)).join('')),
  odd:Array.from({length:27},(_,y)=>Array.from({length:31},(_,x)=>String((x*13+y*7+x*y)%11<6?1:0)).join('')),
 }
 let totalPairs=0
 for(const [name,grid] of Object.entries(cases)){
  const r=await c('tileset.preview',{baseTiles,grid})
  assert.deepEqual(r,await c('tileset.preview',{baseTiles,grid}))
  totalPairs+=validateMap(r,grid)
  for(const m of [r.tileset.recipe.foreground,r.tileset.recipe.background])assert.equal(r.tileset.variants[m].length,3)
 }
 console.log('PASS six adversarial 32×32/odd maps; all masks/material, actual RGBA reconstructed, '+totalPairs+' observed edge pixel pairs exact')
 // Explicit capacity: three alternatives per material should consume 6 slots even with auto variants enabled.
 function modified(p,k){const im=decode(B(p));set(im,15,15, k?[0xc3,0xa1,0x7b,255]:[0xd0,0x9b,0x6b,255]);set(im,16,15,[0xec,0xd0,0xa0,255]);return rgb(im)}
 for(const n of [2,4]){
  const fo=n===2?baseTiles.foregroundVariantPngs.slice(0,1):[...baseTiles.foregroundVariantPngs,modified(legacy.foregroundPng,0)]
  const ba=n===2?baseTiles.backgroundVariantPngs.slice(0,1):[...baseTiles.backgroundVariantPngs,modified(legacy.backgroundPng,1)]
  const r=await c('tileset.preview',{baseTiles:{...legacy,foregroundVariantPngs:fo,backgroundVariantPngs:ba},grid:mixed})
  assert.equal(r.tileset.variants[r.tileset.recipe.background].length,n);assert.equal(r.tileset.variants[r.tileset.recipe.foreground].length,n)
  assert.ok(r.tileset.authored.variants.length<=7); validateMap(r,mixed)
 }
 console.log('PASS alternative count 2/4, exact active counts, no overflow, all mixed edges')
 // No-mutation rejection matrix.
 const before=await call('workspace.inspect')
 const invalid=decode(B(baseTiles.backgroundVariantPngs[0]));for(const [x,y] of [[5,0],[5,31]])set(invalid,x,y,[0x38,0x2a,0x32,255])
 const alpha=decode(B(baseTiles.foregroundVariantPngs[0])); const a=alpha.data.readUInt32BE((15*32+15)*4);alpha.data.writeUInt32BE((a&0xffffff00)>>>0,(15*32+15)*4)
 for(const args of [
   {...baseTiles,foregroundVariantPngs:[legacy.foregroundPng]},
   {...baseTiles,backgroundVariantPngs:[...baseTiles.backgroundVariantPngs,...baseTiles.backgroundVariantPngs]},
   {...baseTiles,backgroundVariantPngs:[rgb(invalid)]},
   {...baseTiles,foregroundVariantPngs:[rgb(alpha)]},
   {...baseTiles,foregroundVariantPngs:[rgb(bitmap(16,16))]},
 ]){
  await assert.rejects(call('tileset.save',{baseTiles:args,grid:mixed}))
  const after=await call('workspace.inspect'); assert.equal(after.version,before.version);assert.deepEqual(after.result,before.result)
 }
 console.log('PASS 5 malformed candidate classes reject atomically')
 // Actual native archive sources -> identical assetID API.
 const ids=[]
 for(const f of [src+'desert-flagstone.sfasset.zip',src+'desert-sand.sfasset.zip',
  ...['desert-flagstone-b','desert-flagstone-c','desert-sand-ripple-b','desert-sand-ripple-c'].map(s=>v+s+'.sfasset.zip')]){
  const data=await file(f),preview=await call('editable_asset.preview',{data})
  ids.push((await c('editable_asset.restore',{data,fingerprint:preview.result.fingerprint,expectedVersion:preview.version})).assetId)
 }
 const args={baseTiles:{foregroundAssetId:ids[0],backgroundAssetId:ids[1],foregroundVariantAssetIds:ids.slice(2,4),backgroundVariantAssetIds:ids.slice(4),variants:true},grid:mixed}
 const expected=await c('tileset.preview',{baseTiles,grid:mixed})
 assert.deepEqual(await c('tileset.preview',args),expected)
 const saved=await c('tileset.save',args)
 assert.deepEqual(await c('tileset.preview',{assetId:saved.assetId}),expected)
 const points=[[0,0],[1,1],[4,5],[14,12],[15,12],[31,31]]
 await c('tilemap.paint',{assetId:saved.assetId,terrain:1,points})
 const painted=await c('tileset.preview',{assetId:saved.assetId})
 validateMap(painted,painted.map.grid)
 assert.deepEqual(painted,await c('tileset.preview',{...args,grid:painted.map.grid}))
 for(let y=0;y<32;y++)for(let x=0;x<32;x++)if(!points.some(([px,py])=>Math.abs(px-x)<=1&&Math.abs(py-y)<=1))assert.equal(painted.map.cells[y*32+x],expected.map.cells[y*32+x])
 await c('history.undo');assert.deepEqual(await c('tileset.preview',{assetId:saved.assetId}),expected)
 await c('history.redo');assert.deepEqual(await c('tileset.preview',{assetId:saved.assetId}),painted)
 console.log('PASS native editable archive assetIDs equal actual PNG inputs; incremental paint equals fresh preview, unaffected cell IDs stable, undo/redo exact')
 const exp=await c('tileset.export',{assetId:saved.assetId})
 const zip=B(exp.data),files=unzipSync(zip)
 assert.deepEqual(Buffer.from(files['preview.png']),B(painted.data));assert.deepEqual(Buffer.from(files['atlas.png']),B(painted.atlasData))
 const tiled=JSON.parse(Buffer.from(files['tiled.tmj']));assert.deepEqual(tiled.layers[0].data,painted.map.cells.map(id=>id+1))
 const wang=new Set(tiled.tilesets[0].wangsets[0].wangtiles.map(t=>t.tileid))
 for(const m of [painted.tileset.recipe.background,painted.tileset.recipe.foreground])for(const id of painted.tileset.variants[m])assert.ok(wang.has(id))
 const out=await c('tileset.import',{data:exp.data});assert.deepEqual(await c('tileset.preview',{assetId:out.assetId}),painted)
 const meta=JSON.parse(Buffer.from(files['tileset.json']));delete meta.authored.distribution
 const tampered={...files,'tileset.json':Buffer.from(JSON.stringify(meta))}
 const s=await call('workspace.inspect');await assert.rejects(call('tileset.import',{data:zipSync(tampered).toString('base64')}));const ss=await call('workspace.inspect');assert.equal(ss.version,s.version)
 const project=await c('project.export_file');const imported=(await app.call('project.import_file',{data:project.data})).result.id;assert.deepEqual((await app.call('tileset.preview',{projectId:imported,assetId:saved.assetId})).result,painted)
 await mkdir(outputDir,{recursive:true});await writeFile(resolve(outputDir,'pilot8-adversarial.zip'),zip)
 await writeFile(resolve(outputDir,'pilot8-adversarial.spriteforge'),B(project.data))
 console.log('PASS actual native Tiled GIDs and Wang variants, export/import, tampered distribution rejected, full project reopen exact')
}finally{app.close()}
