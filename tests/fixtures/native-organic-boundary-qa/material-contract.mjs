import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFile} from 'node:fs/promises'
const repo=resolve(process.argv[2]??process.cwd()),forest=resolve(process.argv[3]??repo+'/sample/asset-production-pro/pilot9-forest-materials')
const {studio}=await import(pathToFileURL(repo+'/sdk.js'))
const {decode}=await import(pathToFileURL(repo+'/core/raster.js'))
const app=studio({database:':memory:'})
const file=async p=>(await readFile(p)).toString('base64')
const def=JSON.parse(await readFile(forest+'/forest-material-proof.json','utf8'))
const B=x=>Buffer.from(x,'base64')
function cropTile(im,id){const pixels=Buffer.alloc(4096);for(let y=0;y<32;y++){const at=((Math.floor(id/8)*32+y)*im.w+id%8*32)*4;im.data.copy(pixels,y*128,at,at+128)}return pixels}
function edges(a,b){for(let y=0;y<32;y++)for(let x=0;x<32;x++)if(x===0||y===0||x===31||y===31){let i=(y*32+x)*4;assert.equal(a.readUInt32BE(i),b.readUInt32BE(i))}}
try{
 const projectId=(await app.call('project.create',{name:'Independent organic actual material QA'})).result.id
 const call=(tool,args={})=>app.call(tool,{projectId,...args})
 const c=async(tool,args)=>(await call(tool,args)).result
 await c('style.update',{patch:{palette:def.palette,locked:true,perspective:'Three-quarter',lighting:'Upper left',pixelScale:1,tileSize:32,worldScale:32}})
 const baseTiles={
  foregroundPng:await file(forest+'/forest-rocky-path-a.png'),backgroundPng:await file(forest+'/forest-grass-a.png'),
  foregroundVariantPngs:await Promise.all(['b','c'].map(x=>file(forest+'/forest-rocky-path-'+x+'.png'))),
  backgroundVariantPngs:await Promise.all(['b','c'].map(x=>file(forest+'/forest-grass-'+x+'.png'))),variants:true
 }
 const grid=def.map.grid
 const before=await c('tileset.preview',{baseTiles,grid})
 const boundary={mode:'organic',strength:3,seed:2,foregroundGuideColors:['#9A9180','#7D7C6B','#B1A18B'],backgroundGuideColors:['#506F4F','#7C9765'],contact:{side:'foreground',color:'#94775C'}}
 const next=await c('tileset.preview',{baseTiles:{...baseTiles,boundary},grid})
 assert.equal(next.validation.status,'Passed');assert.equal(next.validation.seams,0);assert.deepEqual(next.map.grid,before.map.grid)
 const old=decode(B(before.sourceAtlasData)),now=decode(B(next.sourceAtlasData))
 for(let id=0;id<47;id++)edges(cropTile(old,id),cropTile(now,id))
 assert.deepEqual(before.tileset.lookup,next.tileset.lookup)
 assert.deepEqual(cropTile(old,before.tileset.lookup[255]),cropTile(now,next.tileset.lookup[255]))
 assert.deepEqual(cropTile(old,48),cropTile(now,48))
 const oldFull=before.tileset.authored.variants.filter(v=>v.mask===255||v.mask===null)
 const newFull=next.tileset.authored.variants.filter(v=>v.mask===255||v.mask===null)
 assert.deepEqual(oldFull,newFull)
 for(const {tileId} of newFull)assert.deepEqual(cropTile(old,tileId),cropTile(now,tileId))
 const allowed=new Set(def.palette.map(x=>parseInt(x.slice(1),16)))
 for(let i=0;i<now.data.length;i+=4)if(now.data[i+3]){assert.equal(now.data[i+3],255);assert.ok(allowed.has(now.data.readUIntBE(i,3)))}
 const a=next.tileset.authored
 assert.equal(a.boundary.mode,'organic');assert.deepEqual(a.boundary.foregroundGuideColors,['#7d7c6b','#9a9180','#b1a18b']);assert.equal(a.boundary.contact.color,'#94775c')
 assert.deepEqual(await c('tileset.preview',{authored:{png:next.sourceAtlasData,assignments:a.assignments,backgroundTileId:a.backgroundTileId,variants:a.variants,distribution:a.distribution,boundary:a.boundary},grid}),next)
 console.log('PASS actual forest palette, solid textures/4 explicit variants byte exact, all canonical perimeters, normalized provenance, baked source replay same')
 // Independent atomic input rejection.
 const baseline=await call('workspace.inspect')
 const cases=[
  {...boundary,strength:0},{...boundary,strength:4},{...boundary,seed:-1},{...boundary,seed:2147483648},
  {...boundary,mode:'curved'},{...boundary,foregroundGuideColors:['#9A9180','#9a9180']},
  {...boundary,foregroundGuideColors:['#506F4F']},{...boundary,backgroundGuideColors:['#94775C']},
  {...boundary,contact:{side:'background',color:'#94775C'}},{...boundary,contact:{side:'foreground',color:'#FFFFFF'}},
  {...boundary,foregroundGuideColors:Array(9).fill('#9A9180')},{...boundary,contact:{side:'bad',color:'#94775C'}},
 ]
 for(const b of cases){
   await assert.rejects(call('tileset.save',{baseTiles:{...baseTiles,boundary:b},grid}))
   const a=await call('workspace.inspect');assert.equal(a.version,baseline.version);assert.deepEqual(a.result,baseline.result)
 }
 console.log('PASS 12 malformed boundary/guide/contact input classes atomically rejected')
}finally{app.close()}
