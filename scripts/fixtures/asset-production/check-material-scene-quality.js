// Independent terrain integration and quantitative diagnostics, not art grade.
// CHROMIUM=/tmp/chromium node scripts/fixtures/asset-production/check-material-scene-quality.js [output-dir]
import assert from 'node:assert/strict'
import {mkdir,mkdtemp,readFile,writeFile} from 'node:fs/promises'
import {resolve,join,dirname} from 'node:path'
import {tmpdir} from 'node:os'
import {createHash} from 'node:crypto'
import {spawn,spawnSync} from 'node:child_process'
import {unzipSync} from 'fflate'
import {studio} from '../../../sdk.js'
import {decode} from '../../../core/raster.js'
import {chromium} from 'playwright'
import {watchProofServer,cleanupSceneProof} from '../../scene-proof-cleanup.js'

const out=resolve(process.argv[2]??'output/pilot12-material-qa')
const bytes=s=>Buffer.from(s,'base64'),sha=b=>createHash('sha256').update(b).digest('hex')
const unpack=r=>unzipSync(bytes(r.data)),json=b=>JSON.parse(Buffer.from(b))
const bg='background',native=32
const dirs=[[0,-1],[1,0],[0,1],[-1,0],[1,-1],[1,1],[-1,1],[-1,-1]]
// Independent role translation: diagonals valid only with both cardinal sides.
// Completely separate from terrain.maskAt/layout/validateTiles.
function role(grid,x,y){
 if(grid[y]?.[x]!=='1')return bg
 let m=0
 for(let k=0;k<4;k++)if(grid[y+dirs[k][1]]?.[x+dirs[k][0]]==='1')m|=1<<k
 for(let k=0;k<4;k++)if((m&(1<<k))&&(m&(1<<((k+1)%4)))&&grid[y+dirs[k+4][1]]?.[x+dirs[k+4][0]]==='1')m|=16<<k
 return m
}
function rolePairs(){
 const unique=new Map()
 // 4x3 horizontal and 3x4 vertical local neighborhoods are complete.
 for(const [w,h,dx,dy] of [[4,3,1,0],[3,4,0,1]])for(let n=0;n<4096;n++){
   const g=Array.from({length:h},(_,y)=>Array.from({length:w},(_,x)=>String((n>>(y*w+x))&1)).join(''))
   const a=role(g,1,1),b=role(g,1+dx,1+dy)
   unique.set([a,b,dx,dy].join(','),{a,b,dx,dy})
 }
 return [...unique.values()]
}
const compatibility=rolePairs()
const get=(im,x,y)=>im.data.readUInt32BE((y*im.w+x)*4)
const cropPixel=(im,t,x,y)=>get(im,t.col*native+x,t.row*native+y)
const itemRole=t=>t.mask===null?bg:t.mask
function atlasSeams(result){
 const atlas=decode(bytes(result.atlasData)),tiles=result.tileset.tiles,groups=new Map()
 for(const tile of tiles){
  const key=itemRole(tile)
  groups.set(key,[...(groups.get(key)??[]),tile])
  for(let y=0;y<32;y++)for(let x=0;x<32;x++)assert.equal(cropPixel(atlas,tile,x,y)&255,255,'Active tile alpha')
 }
 assert.equal(groups.size,48,'47 foreground roles + background')
 const uniqueMasks=new Set(compatibility.flatMap(p=>[p.a,p.b]))
 assert.equal(uniqueMasks.size,48)
 let pairs=0
 for(const {a,b,dx} of compatibility)for(const l of groups.get(a))for(const r of groups.get(b)){
  for(let k=0;k<32;k++){
   const A=cropPixel(atlas,l,dx?31:k,dx?k:31),B=cropPixel(atlas,r,dx?0:k,dx?k:0)
   assert.equal(A,B,'Incompatible native atlas edge: '+[a,b,dx,l.id,r.id,k].join(','))
  }
  pairs++
 }
 return {legalRolePairs:compatibility.length,nativeVariantJoins:pairs,edgePixels:pairs*32}
}
function nativeMap(result,grid){
 const im=decode(bytes(result.data)),atlas=decode(bytes(result.atlasData)),tiles=new Map(result.tileset.tiles.map(t=>[t.id,t]))
 assert.deepEqual([im.w,im.h],[grid[0].length*32,grid.length*32])
 assert.deepEqual(result.map.grid,grid)
 const idAt=(x,y)=>result.map.cells[y*grid[0].length+x]
 let actualSeams=0
 for(let y=0;y<grid.length;y++)for(let x=0;x<grid[0].length;x++){
  const selected=tiles.get(idAt(x,y));assert.ok(selected);assert.equal(itemRole(selected),role(grid,x,y))
  for(let i=0;i<32;i++)for(let j=0;j<32;j++)assert.equal(get(im,x*32+i,y*32+j),cropPixel(atlas,selected,i,j))
  for(const [dx,dy] of [[1,0],[0,1]])if(grid[y+dy]?.[x+dx]!==undefined){
   for(let k=0;k<32;k++)assert.equal(get(im,x*32+(dx?31:k),y*32+(dx?k:31)),get(im,(x+dx)*32+(dx?0:k),(y+dy)*32+(dx?k:0)),'Visible map seam')
   actualSeams++
  }
 }
 return actualSeams
}
const luma=(v)=>.2126*((v>>>24)&255)+.7152*((v>>>16)&255)+.0722*((v>>>8)&255)
const round=v=>Math.round(v*100000)/100000
function materialStats(result){
 const im=decode(bytes(result.data)),map=result.map,byId=new Map(result.tileset.tiles.map(t=>[t.id,t]))
 const stats={}
 // Compare only interior material roles, not mixed edge tiles or unrelated
 // regions. Lags compare same phase of actual art, after removing global means.
 for(const m of [bg,255]){
  const matches=(x,y)=>x>=0&&y>=0&&x<map.width&&y<map.height&&itemRole(byId.get(map.cells[y*map.width+x]))===m
  const idAt=(x,y)=>map.cells[y*map.width+x], counts={}
  let n=0,contrastSum=0,edges=0,edgeHigh=0,mean=0,m2=0
  const lag={}
  for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++)if(matches(x,y)){
   counts[idAt(x,y)]=(counts[idAt(x,y)]??0)+1
   // Ignore two-pixel seam band for local interior contrast.
   for(let v=2;v<30;v++)for(let u=2;u<30;u++){
    const a=luma(get(im,x*32+u,y*32+v));n++;const delta=a-mean;mean+=delta/n;m2+=delta*(a-mean)
    for(const [dx,dy] of [[1,0],[0,1]])if(u+dx<30&&v+dy<30){
     const diff=Math.abs(a-luma(get(im,x*32+u+dx,y*32+v+dy)))
     contrastSum+=diff;edges++;if(diff>=12)edgeHigh++
    }
   }
  }
  for(const d of [1,2,4,8]){
   let pairs=0,same=0,samples=0,ma=0,mb=0,sa=0,sb=0,co=0,diff=0
   for(let y=0;y<map.height;y++)for(let x=0;x<map.width;x++)if(matches(x,y)){
    for(const [dx,dy] of [[d,0],[0,d]])if(matches(x+dx,y+dy)){
     pairs++;same+=Number(idAt(x,y)===idAt(x+dx,y+dy))
     for(let v=2;v<30;v++)for(let u=2;u<30;u++){
      const A=get(im,x*32+u,y*32+v),B=get(im,(x+dx)*32+u,(y+dy)*32+v)
      diff+=Number(A!==B)
      const a=luma(A),b=luma(B);samples++
      const da=a-ma,db=b-mb;ma+=da/samples;mb+=db/samples
      sa+=da*(a-ma);sb+=db*(b-mb);co+=da*(b-mb)
     }
    }
   }
   if(pairs)lag[d*32]={pairs,identicalTileShare:round(same/pairs),differentPixelShare:round(diff/samples),lumaCorrelation:sa&&sb?round(co/Math.sqrt(sa*sb)):null}
  }
  if(n)stats[m]={counts,pixels:n,meanLuma:round(mean),stdLuma:round(Math.sqrt(m2/n)),meanInteriorEdgeContrast:round(contrastSum/edges),highContrastEdgeShare:round(edgeHigh/edges),lags:lag}
 }
 return stats
}
const testPairs=[
 {name:'track-meadow',dir:'pilot10-quiet-materials',fg:'track',bg:'meadow',n:3,fgInk:'#94775C',bgInk:'#7C9765'},
 {name:'stone-gravel',dir:'pilot11-quiet-materials',fg:'stone',bg:'gravel',n:2,fgInk:'#858D7F',bgInk:'#AEA189'},
 {name:'soil-sand',dir:'pilot11-quiet-materials',fg:'soil',bg:'sand',n:2,fgInk:'#8D7057',bgInk:'#CDB593'},
]
const grid=Array.from({length:32},(_,y)=>Array.from({length:32},(_,x)=>{
 const c=16+5*Math.sin(y*.24)
 return Math.abs(x-c)<3.2+.6*Math.cos(y*.46)||x<c+1&&Math.abs(y-(9+x*.19))<1.8||((x-24)**2+(y-22)**2<14&&(x-24)**2+(y-22)**2>2)?'1':'0'
}).join(''))
const solid=c=>Array(32).fill(c.repeat(32))
const materialBoundary={mode:'organic',strength:2,seed:97}
async function runFixture(){
 const app=studio({database:':memory:'})
 try{
  const call=async(tool,args={})=>(await app.call(tool,args)).result
  const metrics={}
  let integration
  for(const cfg of testPairs){
   const source=async (kind,i)=>(await readFile('sample/asset-production-pro/'+cfg.dir+'/quiet-'+kind+'-'+'abc'[i]+'.png')).toString('base64')
   const primary={foregroundPng:await source(cfg.fg,0),backgroundPng:await source(cfg.bg,0)}
   const real={...primary,foregroundVariantPngs:await Promise.all(Array.from({length:cfg.n-1},(_,i)=>source(cfg.fg,i+1))),backgroundVariantPngs:await Promise.all(Array.from({length:cfg.n-1},(_,i)=>source(cfg.bg,i+1))),variants:true}
   const contactProfile={light:'nw',density:'balanced',foreground:{color:cfg.fgInk,facing:'shadow'},background:{color:cfg.bgInk,facing:'light'}}
   const contacted={...materialBoundary,contactProfile}
   const weights={foreground:[1,...Array(cfg.n-1).fill(3)],background:[1,...Array(cfg.n-1).fill(3)]}
   const quiet={...real,boundary:contacted,distribution:'quiet',variantWeights:weights}
   const r={}
   for(const [label,g] of [['mixed',grid],['full-background',solid('0')],['full-foreground',solid('1')]]){
    // No original procedural shader and no fabricated color: three actual
    // user-authored material categories plus independent map geometry.
    const values={}
    for(const [mode,baseTiles] of [['single',{...primary,boundary:materialBoundary}],['neighbor',{...real,boundary:contacted}],['quiet-balanced',{...quiet,variantWeights:{foreground:Array(cfg.n).fill(1),background:Array(cfg.n).fill(1)}}],['quiet-weighted',quiet]]){
     const version=(await app.call('workspace.inspect')).version
     const p=await app.call('tileset.preview',{baseTiles,grid:g})
     assert.equal(version,p.version)
     assert.equal(p.result.validation.seams,0)
     values[mode]=p.result
     const seams=nativeMap(p.result,g)
     assert.equal(seams,1984)
     ;(r[label]??={})[mode]={actualMapJoinsChecked:seams,metrics:materialStats(p.result),pngSha256:sha(bytes(p.result.data))}
     if(label==='mixed'||cfg.name==='track-meadow')await writeFile(join(out,cfg.name+'-'+label+'-'+mode+'.png'),bytes(p.result.data))
    }
    assert.equal(values.neighbor.atlasData,values['quiet-weighted'].atlasData,'distribution must not change atlas pixels')
    assert.equal(values['quiet-balanced'].atlasData,values['quiet-weighted'].atlasData)
    if(label==='mixed'){
     const noContact=await call('tileset.preview',{baseTiles:{...quiet,boundary:materialBoundary},grid:g})
     const opposite=await call('tileset.preview',{baseTiles:{...quiet,boundary:{...contacted,contactProfile:{...contactProfile,light:'se'}}},grid:g})
     const final=values['quiet-weighted']
     assert.deepEqual(noContact.map.cells,final.map.cells,'contact profile cannot alter map variant ids')
     assert.deepEqual(opposite.map.cells,final.map.cells,'direction cannot alter map variant ids')
     assert.notEqual(noContact.atlasData,final.atlasData);assert.notEqual(opposite.atlasData,final.atlasData)
     const before=decode(bytes(noContact.atlasData)),after=decode(bytes(final.atlasData)),flip=decode(bytes(opposite.atlasData))
     const allowed=new Set([cfg.fgInk,cfg.bgInk].map(x=>parseInt(x.slice(1),16)*256+255))
     let n=0,flipped=0
     for(const tile of final.tileset.tiles)for(let y=0;y<32;y++)for(let x=0;x<32;x++){
      const a=cropPixel(before,tile,x,y),b=cropPixel(after,tile,x,y),c=cropPixel(flip,tile,x,y)
      if(a!==b){assert.ok(x>=2&&x<=29&&y>=2&&y<=29);assert.ok(itemRole(tile)!==bg&&itemRole(tile)!==255);assert.ok(allowed.has(b));n++}
      if(b!==c)flipped++
     }
     assert.ok(n>50&&flipped>50)
     r.contacts={changedActiveAtlasPixels:n,oppositeDirectionPixels:flipped,allLegalJoins:atlasSeams(final)}
     r.noContactSeams=atlasSeams(noContact)
     if(cfg.name==='track-meadow')integration={baseTiles:quiet,initial:final}
    }
   }
   metrics[cfg.name]=r
  }
  // One large real candidate, actual variant pin, portable project and
  // native engine exporters all share exact pixels/metadata.
  const {baseTiles,initial}=integration,saved=await call('tileset.save',{baseTiles,grid,name:'Large material integration QA'})
  const mapId=saved.assetId
  const original=await call('tileset.preview',{assetId:mapId})
  assert.deepEqual(original,initial)
  const byId=new Map(original.tileset.tiles.map(t=>[t.id,t]))
  const used=original.map.cells.findIndex((id,i)=>i>34&&i<950&&[255,bg].includes(itemRole(byId.get(id)))&&original.tileset.tiles.some(t=>itemRole(t)===itemRole(byId.get(id))&&t.id!==id))
  assert.ok(used>=0)
  const sourceId=original.map.cells[used],target=original.tileset.tiles.find(t=>itemRole(t)===itemRole(byId.get(sourceId))&&t.id!==sourceId).id
  const override={x:used%32,y:Math.floor(used/32),tileId:target}
  const beforeVersion=(await app.call('workspace.inspect')).version
  await call('tilemap.set_variant',{assetId:mapId,...override,expectedVersion:beforeVersion})
  const pinned=await call('tileset.preview',{assetId:mapId})
  assert.deepEqual(pinned.map.variantOverrides,[override])
  assert.equal(pinned.map.cells[used],target)
  assert.equal(pinned.atlasData,original.atlasData)
  assert.deepEqual(pinned.map.cells.map((id,i)=>id!==original.map.cells[i]?i:-1).filter(i=>i>=0),[used])
  nativeMap(pinned,grid)
  const portable=await call('project.export_file')
  const projectId=(await app.call('project.import_file',{data:portable.data})).result.id
  assert.deepEqual((await app.call('tileset.preview',{projectId,assetId:mapId})).result,pinned)
  const tilesetBundle=await call('tileset.export',{assetId:mapId}),files=unpack(tilesetBundle)
  assert.deepEqual(json(files['map.json']),pinned.map)
  const imported=await call('tileset.import',{data:tilesetBundle.data})
  assert.deepEqual(await call('tileset.preview',{assetId:imported.assetId}),pinned)
  const tiled=json(files['tiled.tmj'])
  assert.deepEqual(tiled.layers[0].data,pinned.map.cells.map(id=>id+1))
  await writeFile(join(out,'native-large-tileset.zip'),bytes(tilesetBundle.data))
  const scene={mapId,spawn:[0,0],blocked:[[3,0]],props:[]}
  const runtime={}
  for(const target of ['godot','phaser']){
   const pack=unpack(await call('scene.stage.export',{scene,target})),prefix=target==='godot'?'':'assets/'
   assert.deepEqual(json(pack[prefix+'map.json']),pinned.map)
   assert.deepEqual(json(pack[prefix+'tileset.json']),pinned.tileset)
   assert.deepEqual(Buffer.from(pack[prefix+'atlas.png']),bytes(pinned.atlasData))
   runtime[target]=pack
  }
  await writeFile(join(out,'pinned-large-map.png'),bytes(pinned.data))
  metrics.integrated={mapId,override,originalTileId:sourceId,nativeMapSha256:sha(bytes(pinned.data)),atlasSha256:sha(bytes(pinned.atlasData)),TiledJSONExact:true,portableProjectExact:true,tilesetZipExact:true}
  await writeFile(join(out,'material-qa.json'),JSON.stringify(metrics,null,2)+'\n')
  return {pinned,metrics,runtime}
 }finally{app.close()}
}
async function phaserProof(data){
 const work=await mkdtemp(join(tmpdir(),'pilot12-terrain-qa-'))
 let browser,stopServer
 try{
  for(const [name,raw] of Object.entries(data.runtime.phaser)){
   const full=join(work,name);await mkdir(dirname(full),{recursive:true});await writeFile(full,raw)
  }
  const server=spawn(process.execPath,['serve.mjs'],{cwd:work,env:{...process.env,PORT:'0'},stdio:['ignore','pipe','inherit']});stopServer=watchProofServer(server)
  const url=await new Promise((ok,no)=>{const timeout=setTimeout(()=>no(Error('Server timeout')),6000);server.stdout.once('data',d=>{clearTimeout(timeout);ok(d.toString().trim())})})
  browser=await chromium.launch({executablePath:process.env.CHROMIUM||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage']})
  const page=await browser.newPage({viewport:{width:1152,height:1152},deviceScaleFactor:1})
  const errors=[];page.on('pageerror',e=>errors.push(String(e)));await page.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
  await page.goto(url+'?proof=1');await page.waitForFunction(()=>!!window.spriteforgeProof)
  const actual=await page.evaluate(()=>window.spriteforgeProof.sample())
  const ids=new Map(data.pinned.tileset.tiles.map(t=>[t.id,t.row*data.pinned.tileset.columns+t.col]))
  assert.ok(actual.tilemap&&actual.physics)
  assert.deepEqual(actual.cells,data.pinned.map.cells.map(id=>ids.get(id)))
  assert.equal(actual.blocks.length,1)
  await page.evaluate(()=>window.spriteforgeProof.terrainOnly(true))
  await page.waitForTimeout(100)
  const shaActual=await page.evaluate(async()=>{
   const c=document.querySelector('canvas')
   const d=c.getContext('2d').getImageData(0,0,c.width,c.height).data
   const h=await crypto.subtle.digest('SHA-256',d)
   return [...new Uint8Array(h)].map(n=>n.toString(16).padStart(2,'0')).join('')
  })
  assert.equal(shaActual,sha(decode(bytes(data.pinned.data)).data))
  await page.evaluate(()=>window.spriteforgeProof.terrainOnly(false))
  await page.locator('canvas').focus();await page.keyboard.down('ArrowRight');await page.waitForTimeout(400);await page.keyboard.up('ArrowRight')
  assert.ok((await page.evaluate(()=>window.spriteforgeProof.sample())).x>16)
  assert.deepEqual(errors,[])
  await page.screenshot({path:join(out,'large-phaser-runtime.png')})
  return {nativeCells:actual.cells.length,rgbaFramebufferPixels:1024*1024,sha256:shaActual,blockers:actual.blocks.length}
 }finally{await cleanupSceneProof({browser,stopServer,work})}
}
await mkdir(out,{recursive:true})
const result=await runFixture()
console.log('PASS independent 4096×2 neighborhoods and material maps, projected exact one pinned cell/portable and native export. Runtime follows.')
if(!process.argv.includes('--sdk-only')){
 const godot=spawnSync(process.execPath,['scripts/check-native-godot-terrain.js',join(out,'native-large-tileset.zip')],{encoding:'utf8',timeout:150000})
 assert.ok(!godot.error,godot.error?.message);assert.equal(godot.status,0,godot.stdout+'\n'+godot.stderr)
 console.log(godot.stdout.trim())
 result.metrics.integrated.godot=godot.stdout.trim()
 result.metrics.integrated.phaser=await phaserProof(result)
 console.log('PASS Phaser 1024 exact tile IDs + 1,048,576 actual native framebuffer pixels')
}else result.metrics.integrated.runtime='not run (--sdk-only)'
await writeFile(join(out,'material-qa.json'),JSON.stringify(result.metrics,null,2)+'\n')
