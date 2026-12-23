import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {unzipSync} from 'fflate'
import {studio} from '../sdk.js'
import {baseTileAtlas} from '../core/base-tile-atlas.js'
import {bitmap,png,decode,region,set} from '../core/raster.js'
const bytes=s=>Buffer.from(s,'base64'),b64=b=>png(b).toString('base64')
const extract=(a,id)=>region(a,id%8*32,Math.floor(id/8)*32,32,32)
const boundary={mode:'organic',strength:2,seed:97}
const profile={light:'nw',density:'balanced',foreground:{color:'#d09070',facing:'shadow'},background:{color:'#385f4f',facing:'light'}}
function material(foreground,variant=false){
 const tile=bitmap(32,32)
 for(let i=0;i<1024;i++)tile.data.set(foreground?[180,130,90,255]:[43,78,62,255],i*4)
 set(tile,variant?10:16,16,foreground?[208,144,112,255]:[56,95,79,255])
 return tile
}
const role=(b,i)=>b.data[i*4]>100?1:0
const pairs=[['stone','gravel','#858D7F','#AEA189'],['soil','sand','#8D7057','#CDB593']]
const sample=new URL('../sample/asset-production-pro/pilot11-quiet-materials/',import.meta.url)
test('every Blob47 role and variants keep exact edges/geometry and only local palette-bound directional accents',()=>{
 const fg=material(true),bg=material(false),fgAlt=material(true,true),bgAlt=material(false,true)
 const options={foregroundVariants:[fgAlt],backgroundVariants:[bgAlt],variants:true}
 const before=baseTileAtlas(fg,bg,{...options,boundary})
 const count=[0,0]
 for(const light of ['nw','ne','sw','se'])for(const density of ['sparse','balanced']){
  const after=baseTileAtlas(fg,bg,{...options,boundary:{...boundary,contactProfile:{...profile,light,density}}})
  assert.deepEqual(after.assignments,before.assignments)
  assert.deepEqual(after.variants,before.variants)
  let changes=0
  const lx=light[1]==='w'?-1:1,ly=light[0]==='n'?-1:1
  for(let id=0;id<56;id++){
   const a=extract(before.atlas,id),b=extract(after.atlas,id)
   for(let y=0;y<32;y++)for(let x=0;x<32;x++){
    const i=y*32+x,j=i*4
    assert.equal(a.data[j+3],b.data[j+3])
    if(a.data.readUInt32BE(j)===b.data.readUInt32BE(j))continue
    assert.ok(x>=2&&x<=29&&y>=2&&y<=29)
    assert.equal(role(a,i),role(b,i))
    const side=role(b,i)
    assert.ok([i-1,i+1,i-32,i+32].some(k=>role(a,k)!==side))
    let nx=0,ny=0
    for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if(role(a,i+dy*32+dx)!==side){nx+=dx;ny+=dy}
    assert.ok(side?nx*lx+ny*ly<0:nx*lx+ny*ly>0)
    assert.equal(b.data.readUInt32BE(j),side?0xd09070ff:0x385f4fff)
    assert.equal(b.data[j+3],255)
    changes++;count[side]++
   }
  }
  assert.ok(changes>80&&changes<1900,`bounded accent coverage: ${changes}`)
  assert.deepEqual(baseTileAtlas(fg,bg,{...options,boundary:{...boundary,contactProfile:{...profile,light,density}}}).atlas,after.atlas)
 }
 assert.ok(count.every(n=>n>200))
})
test('native stone/gravel and soil/sand maps preserve seam, alpha, map IDs and baked profile across exports/reopen',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const call=async(tool,args)=>(await app.call(tool,args)).result
 const grid=Array.from({length:18},(_,y)=>Array.from({length:26},(_,x)=>Math.abs(y-(8+3*Math.sin(x*.23)))<2.4||x>9&&x<14&&y>=2&&y<=10||(x-21)**2+(y-13)**2<7?'1':'0').join(''))
 const read=async name=>(await readFile(new URL('quiet-'+name+'.png',sample))).toString('base64')
 for(const [fg,bg,fc,bc] of pairs){
  const base={foregroundPng:await read(fg+'-a'),foregroundVariantPngs:[await read(fg+'-b')],backgroundPng:await read(bg+'-a'),backgroundVariantPngs:[await read(bg+'-b')],variants:true}
  const input={...boundary,contactProfile:{...profile,foreground:{color:fc,facing:'shadow'},background:{color:bc,facing:'light'}}}
  const before=await call('tileset.preview',{baseTiles:{...base,boundary},grid})
  const after=await call('tileset.preview',{baseTiles:{...base,boundary:input},grid})
  assert.equal(after.validation.seams,0)
  assert.deepEqual(after.tileset.lookup,before.tileset.lookup)
  assert.deepEqual(after.map.cells,before.map.cells)
  assert.deepEqual(after.tileset.palette,before.tileset.palette)
  assert.deepEqual(after.tileset.authored.boundary.contactProfile,{...input.contactProfile,foreground:{color:fc.toLowerCase(),facing:'shadow'},background:{color:bc.toLowerCase(),facing:'light'}})
  const a=decode(bytes(before.sourceAtlasData)),b=decode(bytes(after.sourceAtlasData))
  let modified=0
  for(const {tileId} of [...after.tileset.authored.assignments,...after.tileset.authored.variants,{tileId:48}]){
   const x=extract(a,tileId),y=extract(b,tileId)
   for(let i=0;i<1024;i++){
    assert.equal(x.data[i*4+3],y.data[i*4+3])
    if(x.data.readUInt32BE(i*4)!==y.data.readUInt32BE(i*4)){
      assert.ok(i%32>=2&&i%32<=29&&Math.floor(i/32)>=2&&Math.floor(i/32)<=29)
      modified++
    }
   }
  }
  assert.ok(modified>100)
  const {image,sha256,...authored}=after.tileset.authored
  assert.deepEqual(await call('tileset.preview',{grid,authored:{png:after.sourceAtlasData,...authored}}),after)
  const saved=await call('tileset.save',{grid,baseTiles:{...base,boundary:input}})
  const pack=await call('tileset.export',{assetId:saved.assetId})
  assert.deepEqual(JSON.parse(Buffer.from(unzipSync(bytes(pack.data))['tileset.json'])),after.tileset)
  const imported=await call('tileset.import',{data:pack.data})
  assert.deepEqual(await call('tileset.preview',{assetId:imported.assetId}),after)
  const file=await call('project.export_file',{})
  const projectId=(await call('project.import_file',{data:file.data})).id
  assert.deepEqual(await call('tileset.preview',{projectId,assetId:saved.assetId}),after)
 }
})
test('invalid profiles reject atomic save, and old single contact remains optional',async t=>{
 const app=studio({database:':memory:'});t.after(()=>app.close())
 const base={foregroundPng:b64(material(true)),backgroundPng:b64(material(false))}
 const version=(await app.call('workspace.inspect')).version
 for(const contactProfile of [
  {light:'nw',density:'balanced'},
  {...profile,foreground:{color:'#385f4f',facing:'shadow'}},
  {...profile,background:{color:'#ffffff',facing:'light'}},
  {...profile,light:'north'},
  {...profile,density:1},
  {...profile,foreground:{color:'#d09070',facing:'always'}}
 ])await assert.rejects(app.call('tileset.save',{baseTiles:{...base,boundary:{...boundary,contactProfile}}}))
 await assert.rejects(app.call('tileset.save',{baseTiles:{...base,boundary:{...boundary,contactProfile:profile,contact:{color:'#d09070',side:'foreground'}}}}))
 assert.equal((await app.call('workspace.inspect')).version,version)
 const single={...boundary,contact:{color:'#d09070',side:'foreground'}}
 assert.deepEqual((await app.call('tileset.preview',{baseTiles:{...base,boundary:single}})).result.tileset.authored.boundary,single)
})
