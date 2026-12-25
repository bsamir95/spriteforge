// New original native artwork, authored through SpriteForge's existing SDK
// pixel-runs / layer / tileset / tilemap / scene tools. No raster upload.
import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {PNG} from 'pngjs'
import {studio} from '../../sdk.js'
import {bitmap,blit,decode,resize} from '../../core/raster.js'
import {measureReferencePalette} from '../../core/reference-style-fit.js'
const out=resolve(process.argv[2]??'sample/blank-asset-benchmark/wetland')
const profile=JSON.parse(await readFile('scripts/blank-asset-benchmark/profile.json','utf8'))
const sha=b=>createHash('sha256').update(b).digest('hex'),bytes=b=>Buffer.from(b,'base64')
const pngBoard=b=>PNG.sync.write({width:b.w,height:b.h,data:b.data},{filterType:-1,deflateLevel:9})
const color=new Set(profile.palette.map(c=>c.toLowerCase()))
const C={ink:'#342a32',deep:'#28483d',g:'#3e6548',grass:'#3e6548',leaf:'#58804d',light:'#79a15a',bright:'#a9bc72',waterD:'#31535a',water:'#47777c',waterL:'#70a2a0',waterH:'#a4c7b8',mudD:'#694936',mud:'#896047',mudL:'#b47b52',woodH:'#d9a36a',woodL:'#eac58a',gray:'#8a8580',grayD:'#51505b',grayM:'#6b6870',grayL:'#ada49a',snow:'#d1c5b0',pinkD:'#94534d',pink:'#bd7459',pinkL:'#de9b70',yellow:'#e0b969',cream:'#f1d79a'}
// Only color intent commands; each layer is committed with draw.pixel_runs.
// The planning cells are never uploaded as PNG or written into the raster store.
function planner(w,h){
 const cells=Array.from({length:h},()=>Array(w).fill(null))
 const put=(x,y,k)=>{assert.ok(Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&x<w&&y>=0&&y<h);assert.ok(C[k]);cells[y][x]=C[k]}
 const line=(k,...points)=>{if(points.length===1)put(...points[0],k);for(let i=1;i<points.length;i++){const [x,y]=points[i-1],[u,v]=points[i],n=Math.max(Math.abs(u-x),Math.abs(v-y));for(let j=0;j<=n;j++)put(Math.round(x+(u-x)*(j/(n||1))),Math.round(y+(v-y)*(j/(n||1))),k)}}
 const poly=(k,ps)=>{for(let y=0;y<h;y++)for(let x=0;x<w;x++){let yes=false;for(let i=0,j=ps.length-1;i<ps.length;j=i++){const [a,b]=ps[i],[c,d]=ps[j];if((b>y+.5)!==(d>y+.5)&&x+.5<(c-a)*(y+.5-b)/(d-b)+a)yes=!yes}if(yes)put(x,y,k)}}
 const rect=(k,x,y,u,v)=>{for(let j=y;j<=v;j++)for(let i=x;i<=u;i++)put(i,j,k)}
 const runs=()=>{const r=[];for(let y=0;y<h;y++)for(let x=0;x<w;){let e=x+1;const c=cells[y][x];while(e<w&&cells[y][e]===c)e++;if(c)r.push({x,y,length:e-x,color:c});x=e}return r}
 return {p:poly,l:line,r:rect,s:put,runs}
}
const leafPad=(b,dx,dy,scale=1)=>{const t=ps=>ps.map(([x,y])=>[Math.round(x*scale)+dx,Math.round(y*scale)+dy]);b.p('deep',t([[0,6],[2,2],[7,0],[14,0],[19,3],[20,6],[13,6],[18,10],[14,12],[6,12],[1,9]]));b.p('leaf',t([[1,6],[3,3],[8,1],[14,1],[18,4],[19,5],[12,6],[16,9],[13,11],[6,11],[2,8]]));b.p('g',t([[2,8],[7,9],[11,9],[15,8],[16,9],[13,11],[6,11]]));b.l('light',...t([[3,4],[6,2],[10,2],[13,2]]));b.l('g',...t([[8,4],[11,6],[7,8]]));b.l('light',...t([[11,6],[13,4]]))}
const props=[
 {slug:'lily-leaves',w:28,h:20,foot:[14,15],layers:[
 ['Water contact',b=>{b.l('waterL',[3,13],[7,14],[10,14]);b.l('waterL',[18,16],[22,15],[24,14]);b.l('waterD',[7,17],[14,17],[18,16])}],
 ['Overlapping leaves',b=>{leafPad(b,3,2,.75);leafPad(b,8,7,.85)}]
 ]},
 {slug:'lily-flower',w:28,h:23,foot:[14,17],layers:[
 ['Water contact',b=>{b.l('waterL',[3,17],[8,19],[11,19]);b.l('waterL',[18,19],[23,17]);b.l('waterD',[7,20],[14,21],[20,19])}],
 ['Notched leaf',b=>leafPad(b,4,8,1)],
 ['Bloom',b=>{b.p('g',[[10,13],[9,7],[12,7],[14,14]]);b.p('pinkD',[[8,8],[7,5],[10,6],[10,2],[13,4],[15,1],[17,5],[20,4],[19,8],[16,11],[11,11]])
 b.p('pink',[[8,6],[11,8],[11,3],[14,6],[15,2],[16,6],[19,5],[17,9],[13,10],[10,9]])
 b.p('pinkL',[[11,3],[13,5],[12,7],[10,6]]);b.p('snow',[[14,4],[15,3],[16,6],[14,8],[12,6]]);b.l('cream',[13,7],[15,7]);b.s(15,8,'yellow');b.l('pinkD',[11,10],[16,10])}]
 ]},
 {slug:'cattail-reeds',w:30,h:36,foot:[15,31],layers:[
 ['Water contact',b=>{b.l('waterD',[6,31],[11,33],[18,33],[24,31]);b.l('waterL',[5,31],[10,32]);b.l('waterL',[21,32],[25,30])}],
 ['Back blades',b=>{b.p('deep',[[14,31],[10,24],[5,16],[3,10],[4,10],[8,16],[12,23],[15,30]])
 b.p('g',[[16,31],[18,20],[21,13],[25,9],[24,12],[21,17],[20,23],[19,31]])
 b.p('g',[[14,32],[9,26],[2,25],[1,22],[5,22],[11,24],[16,30]])
 b.l('leaf',[5,12],[10,20],[13,28]);b.l('leaf',[24,11],[20,20],[18,28])}],
 ['Cattail stems and heads',b=>{b.l('deep',[10,31],[9,18],[10,9]);b.l('leaf',[11,30],[10,17],[11,9]);b.l('deep',[16,31],[17,15],[17,6]);b.l('leaf',[17,25],[18,7]);b.l('deep',[21,31],[24,22],[23,14]);b.l('leaf',[22,29],[24,16])
 b.p('mudD',[[9,2],[12,2],[13,5],[12,12],[10,14],[8,12],[8,5]]);b.p('mud',[[9,3],[11,3],[12,6],[11,12],[9,12]]);b.l('mudL',[9,4],[9,9])
 b.p('mudD',[[16,1],[19,2],[20,6],[19,11],[16,12],[15,9],[15,3]]);b.p('mud',[[16,2],[18,3],[19,6],[18,10],[16,10]]);b.l('mudL',[16,3],[16,7])
 b.p('mudD',[[22,9],[25,9],[26,13],[25,19],[22,19],[21,17],[21,12]]);b.p('mud',[[22,11],[24,10],[25,13],[24,17],[22,17]]);b.l('mudL',[22,12],[22,15])}],
 ['Front arching blades',b=>{b.p('deep',[[12,32],[9,27],[8,18],[8,14],[10,18],[12,25],[15,31]])
 b.p('leaf',[[13,31],[13,25],[15,17],[17,15],[16,22],[16,29],[16,32]])
 b.l('light',[16,17],[14,25],[15,29])
 b.p('g',[[18,32],[20,27],[25,24],[28,23],[27,26],[23,29],[20,32]])
 b.l('light',[25,25],[22,27],[20,30]);b.p('leaf',[[12,31],[8,29],[4,28],[3,26],[7,26],[12,28],[15,31]])}]
 ]},
 {slug:'driftwood',w:36,h:23,foot:[18,17],layers:[
 ['Contact and submerged wood',b=>{b.p('waterD',[[3,15],[8,13],[16,13],[27,11],[33,13],[34,16],[29,19],[10,20],[4,18]]);b.l('waterL',[5,18],[10,20],[15,20]);b.l('waterL',[25,19],[30,17],[33,16])}],
 ['Timber body',b=>{b.p('mudD',[[2,12],[6,7],[11,8],[15,11],[23,8],[29,6],[33,7],[34,11],[31,15],[24,17],[11,18],[4,16]])
 b.p('mud',[[3,11],[7,8],[11,9],[15,12],[23,9],[29,7],[32,8],[32,11],[28,14],[24,15],[10,16],[4,14]])
 b.p('woodH',[[4,11],[7,9],[10,10],[15,13],[23,10],[28,8],[30,9],[25,11],[18,14],[10,14],[6,13]])
 b.l('mudD',[8,13],[15,15],[23,12],[29,11]);b.l('mudL',[13,13],[18,13],[23,11])
 b.p('mudD',[[19,9],[20,5],[24,2],[25,1],[26,2],[25,4],[24,7],[24,9],[22,11]]);b.p('mudL',[[21,8],[22,5],[24,3],[23,7],[23,9]])
 b.p('mudD',[[10,10],[8,7],[8,3],[6,1],[4,2],[5,5],[6,9]]);b.l('mudL',[5,2],[7,5],[8,8])
 b.p('woodL',[[2,12],[4,10],[7,11],[8,14],[6,17],[3,16]]);b.p('woodH',[[3,12],[5,11],[6,13],[6,15],[4,16],[3,14]])
 b.l('mud',[4,12],[5,13],[5,15]);b.s(3,14,'mudD')}],
 ['Water-worn moss',b=>{b.p('deep',[[12,15],[15,13],[18,14],[20,13],[21,15],[16,16]]);b.p('g',[[13,14],[15,13],[18,14],[19,13],[20,14],[16,15]]);b.l('leaf',[14,14],[16,13])}]
 ]},
 {slug:'shore-stones',w:26,h:18,foot:[13,13],layers:[
 ['Contact',b=>{b.l('waterD',[3,13],[9,15],[16,15],[23,13]);b.l('waterL',[3,15],[8,16]);b.l('waterL',[18,16],[23,14])}],
 ['Stone clusters',b=>{b.p('grayD',[[2,11],[5,5],[10,3],[15,5],[17,11],[14,15],[6,15],[2,13]])
 b.p('gray',[[3,10],[6,5],[10,4],[14,6],[15,10],[13,12],[6,13]])
 b.p('grayM',[[5,12],[8,13],[13,11],[15,9],[16,11],[13,14],[6,14]])
 b.l('grayL',[6,6],[10,5],[12,6]);b.l('grayD',[7,9],[10,7],[12,9])
 b.p('grayD',[[15,11],[17,7],[21,6],[24,9],[24,13],[20,15],[15,14]])
 b.p('gray',[[16,11],[18,8],[21,7],[23,10],[22,12],[18,13]]);b.l('grayL',[18,9],[21,8]);b.l('grayM',[18,13],[22,11],[23,12])
 b.p('g',[[5,11],[8,10],[9,12],[6,13]]);b.s(6,11,'leaf')}]
 ]}
]
const features={
 water:[
  b=>{b.l('waterD',[5,9],[10,8],[14,8],[16,9]);b.l('waterL',[8,7],[11,7])},
  b=>{b.l('waterD',[18,24],[21,23],[24,23]);b.l('waterL',[21,22],[23,22])},
  b=>{b.l('waterD',[12,17],[16,17],[19,16])}],
 mud:[
  b=>{b.l('mudD',[5,10],[7,10],[9,9],[12,9]);b.l('mudL',[7,8],[9,8]);b.p('g',[[7,26],[6,22],[8,24],[9,21],[10,26],[12,23],[13,25],[11,27]]);b.l('leaf',[8,24],[9,25])},
  b=>{b.l('mudD',[20,8],[24,8],[26,7]);b.l('mudL',[22,6],[24,6]);b.l('mudD',[9,21],[13,20],[15,20])},
  b=>{b.l('mudD',[9,6],[13,7],[15,7]);b.l('mudL',[10,5],[12,5]);b.p('g',[[22,21],[20,18],[22,18],[23,20],[25,18],[25,21],[24,22]]);b.s(23,20,'leaf')}],
 snow:[
  b=>{b.p('waterH',[[5,8],[9,7],[14,8],[17,10],[11,12],[7,11]]);b.l('grayL',[7,12],[12,13],[17,11]);b.l('grayL',[23,25],[27,25])},
  b=>{b.p('waterH',[[18,18],[22,17],[28,18],[29,20],[25,22],[19,21]]);b.l('grayL',[19,22],[25,23],[28,22]);b.l('grayL',[7,7],[10,8])},
  b=>{b.l('waterH',[6,15],[10,16],[14,16]);b.l('grayL',[8,17],[13,17]);b.l('waterH',[21,6],[24,6])}],
 grass:[
  b=>{b.p('deep',[[8,14],[5,10],[7,10],[9,12],[10,8],[11,11],[13,10],[12,14]]);b.l('leaf',[7,10],[9,13]);b.s(10,9,'leaf')},
  b=>{b.p('deep',[[21,12],[18,8],[20,9],[21,10],[23,6],[24,10],[26,9],[25,12]]);b.l('leaf',[21,9],[22,10]);b.s(23,8,'leaf')},
  b=>{b.l('deep',[18,19],[22,19],[24,18]);b.l('leaf',[20,18],[21,17])}]
}
const app=studio({database:':memory:'})
await mkdir(out,{recursive:true})
try{
 const projectId=(await app.call('project.create',{name:'Blank Rustwater · wetland benchmark'})).result.id
 const calls=[];const started=performance.now()
 const run=async(tool,args={})=>{const t=performance.now(),r=await app.call(tool,{projectId,...args});calls.push({tool,version:r.version,ms:Math.round(performance.now()-t)});return r}
 const go=async(tool,args={})=>(await run(tool,args)).result
 const empty=await go('workspace.inspect');assert.equal(empty.assets.length,0)
 await go('style.update',{patch:profile})
 const active=(await go('style.get')).style;assert.equal(active.locked,true);assert.deepEqual(active.palette,profile.palette)
 const rows={},write=(n,d)=>writeFile(join(out,n),d)
 async function author(d,category){
  const at=calls.length,t=performance.now();const res=await go('asset.create',{name:d.slug,width:d.w,height:d.h,category})
  const id=res.asset.id,foot=d.foot??[d.w/2,d.h/2],pivot=[foot[0]/d.w,foot[1]/d.h]
  await go('asset.update',{assetId:id,patch:{anchor:pivot,pivot,pixelScale:1,worldScale:32,tileSize:32,perspective:'Three-quarter',description:'Blank Rustwater · original native pixel layers'}})
  const operation=[]
  for(const [i,[name,fn]] of d.layers.entries()){
   const layerId=i?(await go('layer.create',{assetId:id,name})).layerId:res.asset.layers[0].id
   if(!i)await go('layer.update',{assetId:id,layerId,patch:{name}})
   const p=planner(d.w,d.h);fn(p);const runs=p.runs();assert.ok(runs.length)
   const r=await go('draw.pixel_runs',{assetId:id,layerId,runs})
   operation.push({layer:name,runCount:runs.length,changedPixels:r.changedPixels,runSha256:sha(Buffer.from(JSON.stringify(runs)))})
  }
  const rendered=await go('render.preview',{assetId:id}),buf=bytes(rendered.data),im=decode(buf)
  const measured=measureReferencePalette(im,profile.palette)
  assert.equal(measured.palette.outsidePixels,0);assert.equal(measured.partialAlphaPixels,0)
  const archive=await go('editable_asset.export',{assetId:id}),pre=await go('editable_asset.preview',{data:archive.data})
  assert.equal(pre.data,rendered.data)
  const portableAsset=await go('export.reusable_asset',{assetId:id,frame:0});assert.equal(portableAsset.metadata.sha256.rgba,sha(im.data))
  await write(d.slug+'.png',buf);await write(d.slug+'.sfasset.zip',bytes(archive.data))
  rows[d.slug]={id,foot,im,buf,width:d.w,height:d.h,frameCount:1,elapsedMs:Math.round(performance.now()-t),toolCalls:calls.slice(at),layers:d.layers.length,operations:operation,archiveHash:sha(bytes(archive.data)),sha256:sha(buf),opaquePixels:measured.visiblePixels,colors:portableAsset.metadata.palette.colors,bounds:portableAsset.metadata.bounds}
  return id
 }
 for(const d of props)await author(d,'Nature')
 for(const material of ['water','mud','snow','grass'])for(let i=0;i<3;i++)await author({slug:material+'-'+['a','b','c'][i],w:32,h:32,layers:[['Seam-continuous base',b=>b.r(material,0,0,31,31)],['Sparse native clusters',features[material][i]]]},'Terrain')
 const lakeGrid=[
 '1111111111111111','1111111111111111','1111100011111111','1111000000111111',
 '1110000000011111','1100000000001111','1100000000000111','1110000000000111',
 '1111000000001111','1111110000111111','1111111111111111','1111111111111111']
 const snowGrid=['000000000000','001110000000','011111000000','011111100000','001111110000','000111111100','000011111110','000001111100','000000111000','000000000000']
 const pairs=[
  {name:'wetland',foreground:'mud',background:'water',grid:lakeGrid,edit:[8,2],terrain:0,boundary:{mode:'organic',strength:2,seed:67,foregroundGuideColors:[C.g],backgroundGuideColors:[C.waterL],contactProfile:{light:'nw',density:'sparse',foreground:{color:C.mudD,facing:'shadow'},background:{color:C.waterL,facing:'light'}}}},
  {name:'snow-grass',foreground:'snow',background:'grass',grid:snowGrid,edit:[4,1],terrain:0,boundary:{mode:'organic',strength:1,seed:43,foregroundGuideColors:[C.grayL],backgroundGuideColors:[C.leaf],contactProfile:{light:'nw',density:'sparse',foreground:{color:C.grayL,facing:'shadow'},background:{color:C.deep,facing:'shadow'}}}}
 ]
 const reports={},savedMaps={}
 for(const p of pairs){
  const at=calls.length,t=performance.now()
  const ids=m=>['a','b','c'].map(k=>rows[m+'-'+k].id),f=ids(p.foreground),b=ids(p.background)
  const baseTiles={foregroundAssetId:f[0],foregroundVariantAssetIds:f.slice(1),backgroundAssetId:b[0],backgroundVariantAssetIds:b.slice(1),variants:true,boundary:p.boundary,distribution:'neighbor'}
  const generated=await go('tileset.preview',{baseTiles,grid:p.grid})
  assert.ok(generated.sourceAtlasData)
  const authored=generated.tileset.authored
  const input={grid:p.grid,authored:{png:generated.sourceAtlasData,assignments:authored.assignments,backgroundTileId:authored.backgroundTileId,
   variants:authored.variants,distribution:authored.distribution,boundary:authored.boundary,extendEdges:p.name==='wetland'}}
  const before=await run('tileset.preview',input),repeat=await run('tileset.preview',input)
  assert.equal(repeat.version,before.version);assert.deepEqual(repeat.result,before.result)
  const r=before.result;assert.equal(r.validation.status,'Passed');assert.equal(r.validation.unique,47);assert.equal(r.validation.combinations,256);assert.equal(r.validation.seams,0)
  const saved=await go('tileset.save',{...input,name:p.name+' · native original'});assert.deepEqual(saved.map.grid,p.grid)
  assert.equal((await go('tileset.preview',{assetId:saved.assetId})).data,r.data)
  const edit=await go('tilemap.paint',{assetId:saved.assetId,terrain:p.terrain,points:[p.edit]})
  const edited=await go('tileset.preview',{assetId:saved.assetId});assert.notEqual(edited.data,r.data)
  const grid=p.grid.map((row,y)=>y===p.edit[1]?row.slice(0,p.edit[0])+p.terrain+row.slice(p.edit[0]+1):row)
  assert.deepEqual(edited.map.grid,grid);assert.equal(edited.validation.seams,0)
  await go('tilemap.paint',{assetId:saved.assetId,terrain:Number(p.grid[p.edit[1]][p.edit[0]]),points:[p.edit]})
  const restored=await go('tileset.preview',{assetId:saved.assetId});assert.equal(restored.data,r.data)
  const zip=await go('tileset.export',{assetId:saved.assetId})
  const files=unzipSync(bytes(zip.data));assert.deepEqual(Buffer.from(files['preview.png']),bytes(r.data))
  const raster=decode(bytes(r.data)),atlas=decode(bytes(r.atlasData)),palette=measureReferencePalette(raster,profile.palette).palette
  assert.equal(palette.outsidePixels,0)
  // Native variant recurrence on same binary material, actual resolved atlas
  // cells, not a visual quality score. Ignore unlike mask categories.
  const entry=new Map(r.tileset.tiles.map(t=>[t.id,t.mask])),counts={},lags={}
  for(const lag of [1,2,4]){
   let same=0,n=0
   for(let y=0;y<r.map.height;y++)for(let x=0;x<r.map.width;x++)for(const [dx,dy] of [[lag,0],[0,lag]]){
    if(x+dx>=r.map.width||y+dy>=r.map.height)continue
    const a=r.map.cells[y*r.map.width+x],b=r.map.cells[(y+dy)*r.map.width+x+dx]
    if(entry.get(a)!==entry.get(b)||![null,255].includes(entry.get(a)))continue
    n++;same+=a===b
   }lags[lag]={pairs:n,identical:n?same/n:null}
  }
  for(const id of r.map.cells)counts[id]=(counts[id]??0)+1
  await write(p.name+'-map.png',bytes(r.data));await write(p.name+'-atlas.png',bytes(r.atlasData));await write(p.name+'-tileset.zip',bytes(zip.data));await write(p.name+'-brush-edit.png',bytes(edited.data))
  savedMaps[p.name]={saved,r}
  reports[p.name]={elapsedMs:Math.round(performance.now()-t),toolCalls:calls.slice(at),width:raster.w,height:raster.h,frameCount:1,mapId:saved.assetId,atlasId:saved.atlasId,grid:p.grid,mapHash:sha(bytes(r.data)),atlasHash:sha(bytes(r.atlasData)),validation:r.validation,palette,variantCounts:counts,lags,brushEdit:{cell:p.edit,terrain:p.terrain,hash:sha(bytes(edited.data)),reverseExact:true,changedTileIds:r.map.cells.filter((v,i)=>v!==edited.map.cells[i]).length},exportEntries:Object.keys(files),semantics:'Authored rev4 generic foreground/background, not built-in named material or three-material gameplay.'}
 }
 // Wetland scene: transparent independent plant/wood/stone decor, explicit
 // blocked water cells for walkable land; no fake material collision inference.
 const sceneAt=calls.length,sceneT=performance.now();const draft={mapId:savedMaps.wetland.saved.assetId,spawn:[1,1],blocked:[],props:[]}
 for(let y=0;y<lakeGrid.length;y++)for(let x=0;x<lakeGrid[y].length;x++)if(lakeGrid[y][x]==='0')draft.blocked.push([x,y])
 const placements=[
 ['cattail-reeds',116,160],['cattail-reeds',147,116],['lily-leaves',145,157],['lily-flower',167,181],['lily-leaves',180,205],
 ['driftwood',116,213],['shore-stones',111,241],
 ['lily-leaves',255,280],['lily-flower',279,284],['cattail-reeds',307,302],
 ['lily-flower',359,226],['lily-leaves',377,246],['cattail-reeds',364,169],['shore-stones',397,209]
 ]
 for(const [name,x,y] of placements)draft.props.push({assetId:rows[name].id,x,y,anchor:rows[name].foot})
 await assert.rejects(()=>run('scene.stage.preview',{scene:{...draft,spawn:draft.blocked[0]}}),/blocked/i)
 const scene=await run('scene.stage.preview',{scene:draft});const savedScene=await go('scene.stage.save',{scene:draft,name:'Rustwater wetland · native decor',expectedVersion:scene.version})
 assert.equal((await go('scene.stage.preview',{assetId:savedScene.assetId})).data,scene.result.data)
 const game={}
 for(const target of ['godot','phaser']){
  const e=await go('scene.stage.export',{assetId:savedScene.assetId,target}),z=unzipSync(bytes(e.data)),manifest=JSON.parse(Buffer.from(z[target==='godot'?'scene.json':'assets/scene.json']))
  assert.deepEqual(manifest.blocked,draft.blocked);assert.equal(manifest.props.length,draft.props.length)
  assert.ok(manifest.props.every(p=>!p.collision&&!p.collisionFootprints))
  await write('wetland-'+target+'.zip',bytes(e.data));game[target]={entries:Object.keys(z).length,runtimeExecuted:false,manualWaterBlockedCells:manifest.blocked.length}
 }
 await write('wetland-scene-native.png',bytes(scene.result.data))
 const extra=(await app.call('project.create',{name:'Wetland independent archive proof'})).result.id
 const extraRun=(tool,args={})=>app.call(tool,{projectId:extra,...args})
 await extraRun('style.update',{patch:profile})
 const ar=await readFile(join(out,'cattail-reeds.sfasset.zip')),p=await extraRun('editable_asset.preview',{data:ar.toString('base64')})
 const restoredAsset=(await extraRun('editable_asset.restore',{data:ar.toString('base64'),fingerprint:p.result.fingerprint,expectedVersion:p.version})).result
 assert.equal(sha(bytes((await extraRun('render.preview',{assetId:restoredAsset.assetId})).result.data)),rows['cattail-reeds'].sha256)
 for(const p of pairs){const pkg=await readFile(join(out,p.name+'-tileset.zip')),i=await extraRun('tileset.import',{data:pkg.toString('base64')});assert.equal((await extraRun('tileset.preview',{assetId:i.result.assetId})).result.data,savedMaps[p.name].r.data)}
 const project=await go('project.export_file');await write('rustwater-wetland.spriteforge',bytes(project.data))
 const restored=(await app.call('project.import_file',{data:project.data})).result.id
 for(const [name,row] of Object.entries(rows)){const check=(await app.call('render.preview',{projectId:restored,assetId:row.id})).result;assert.equal(sha(bytes(check.data)),row.sha256)}
 const re=(await app.call('scene.stage.preview',{projectId:restored,assetId:savedScene.assetId})).result;assert.equal(re.data,scene.result.data)
 for(const [,v] of Object.entries(savedMaps))assert.equal((await app.call('tileset.preview',{projectId:restored,assetId:v.saved.assetId})).result.data,v.r.data)
 const strip=bitmap(5*44,42);props.forEach((d,i)=>{const b=rows[d.slug].im;blit(strip,b,i*44+Math.floor((44-b.w)/2),39-b.h)})
 await write('decor-native-sheet.png',pngBoard(strip));await write('decor-nearest-3x.png',pngBoard(resize(strip,strip.w*3,strip.h*3)))
 const materialSheet=bitmap(3*36,4*36)
 ;['water','mud','snow','grass'].forEach((m,y)=>['a','b','c'].forEach((k,x)=>blit(materialSheet,rows[m+'-'+k].im,x*36+2,y*36+2)))
 await write('material-native-sheet.png',pngBoard(materialSheet))
 const proof={profile:active,blankStart:true,independentCattailArchiveRoundtrip:true,independentTilesetZipRoundtrip:true,originalAssets:Object.fromEntries(Object.entries(rows).map(([n,{im,buf,...v}])=>[n,v])),
 terrain:reports,scene:{id:savedScene.assetId,hash:sha(bytes(scene.result.data)),size:[scene.result.width,scene.result.height],elapsedMs:Math.round(performance.now()-sceneT),toolCalls:calls.slice(sceneAt),props:placements,manualBlocked:draft.blocked.length,blockedSpawnRejected:true,game},portableExact:true,elapsedMs:Math.round(performance.now()-started),callCounts:Object.fromEntries([...new Set(calls.map(c=>c.tool))].map(k=>[k,calls.filter(c=>c.tool===k).length])),runtimeExecuted:false}
 await write('proof.json',JSON.stringify(proof,null,2)+'\n')
 console.log(JSON.stringify({assets:Object.keys(rows).length,terrain:Object.fromEntries(Object.entries(reports).map(([k,v])=>[k,{validation:v.validation,brush:v.brushEdit,lags:v.lags}])),scene:proof.scene,portableExact:true}))
}finally{app.close()}
