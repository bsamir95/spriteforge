// Actual 32px SDK outputs plus native-pixel experimental comparison. Never exports 16px atlas.
import assert from 'node:assert/strict'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { readFile,writeFile } from 'node:fs/promises'
const repo=resolve(process.argv[2]??process.cwd())
const src=resolve(process.argv[3]??repo+'/sample/asset-production-pro/pilot10-quiet-materials')
const out=resolve(process.argv[4]??'/tmp/p10-fine')
const {studio}=await import(pathToFileURL(repo+'/sdk.js'))
const {decode,bitmap,png,set}=await import(pathToFileURL(repo+'/core/raster.js'))
const {terrainSurfaceNeighborChoice}=await import(pathToFileURL(repo+'/core/terrain.js'))
const app=studio({database:':memory:'})
const paths=kind=>['a','b','c'].map(c=>src+'/quiet-'+kind+'-'+c+'.png')
const get=async path=>await readFile(path)
const front=await Promise.all(paths('track').map(get)),back=await Promise.all(paths('meadow').map(get))
const materials=[front.map(b=>decode(b)),back.map(b=>decode(b))]
const palette=new Set()
for(const family of materials)for(const im of family){assert.equal(im.w,32);assert.equal(im.h,32);for(let i=0;i<im.data.length;i+=4){assert.equal(im.data[i+3],255);palette.add('#'+im.data.subarray(i,i+3).toString('hex'))}}
const b64=b=>b.toString('base64')
const call=async(tool,args)=>(await app.call(tool,args)).result
const baseTiles={foregroundPng:b64(front[0]),backgroundPng:b64(back[0]),foregroundVariantPngs:front.slice(1).map(b64),backgroundVariantPngs:back.slice(1).map(b64),variants:true}
const boundary={mode:'organic',strength:2,seed:97}
const readGrid=async name=>JSON.parse(await readFile(out+'/'+name+'.json','utf8'))
function mask(path){return get(path).then(decode)}
function solid(c){const b=bitmap(32,32);for(let y=0;y<32;y++)for(let x=0;x<32;x++)set(b,x,y,c);return b64(png(b))}
const colors=[[255,255,255,255],[0,0,0,255]]
const nativeMask={foregroundPng:solid(colors[0]),backgroundPng:solid(colors[1]),variants:false}
const results={}
try{
 await call('style.update',{patch:{palette:[...palette],locked:true}})
 for(const label of ['grid32','grid32-coverage15']){
  const grid=await readGrid(label)
  for(const [mode,extra] of [['legacy',{}],['organic',{boundary}]]){
   const r=await call('tileset.preview',{baseTiles:{...baseTiles,...extra},grid})
   assert.equal(r.validation.seams,0);await writeFile(out+'/'+label+'-actual-'+mode+'.png',Buffer.from(r.data,'base64'))
   results[label+'-'+mode]={png:r.map.sha256.png,validation:r.validation.status,seams:r.validation.seams}
  }
 }
 await call('style.update',{patch:{palette:['#FFFFFF','#000000'],locked:true}})
 for(const label of ['grid32','grid32-coverage15']){
  const grid=await readGrid(label)
  for(const [mode,extra] of [['legacy',{}],['organic',{boundary}]]){
   const r=await call('tileset.preview',{baseTiles:{...nativeMask,...extra},grid});assert.equal(r.validation.seams,0)
   const im=decode(Buffer.from(r.data,'base64'))
   if(mode==='legacy'){
    const expected=await mask(out+'/'+label+'-mask.png')
    assert.equal(im.w,expected.w);assert.equal(im.h,expected.h)
    for(let i=0;i<im.data.length;i+=4)assert.equal(im.data[i],expected.data[i],'independent mask != actual SDK 32')
   }
   await writeFile(out+'/'+label+'-actual-'+mode+'-mask.png',png(im))
  }
 }
 for(const label of ['grid32','grid16','grid32-coverage15','grid16-coverage15','ideal','grid32-coverage15-actual-organic']){
  const m=await mask(out+'/'+label+'-mask.png'),im=bitmap(m.w,m.h)
  // Fixed world texture anchor and role salt: every path comparison has the exact same source art at same world coordinate.
  // No pixel resampling and no synthetic texture. Variant distribution is world32 even in grid16.
  for(let y=0;y<m.h;y++)for(let x=0;x<m.w;x++){
   const at=(y*m.w+x)*4;const role=m.data[at]>127?0:1
   const variant=terrainSurfaceNeighborChoice(Math.floor(x/32),Math.floor(y/32),97^(role===0?0x6a09e667:0xbb67ae85),materials[role].length)
   const tex=materials[role][variant]
   const off=((y%32)*32+x%32)*4
   tex.data.copy(im.data,at,off,off+4)
  }
  await writeFile(out+'/'+label+'-same-art.png',png(im))
 }
 await writeFile(out+'/actual-sdk-checks.json',JSON.stringify(results,null,2)+'\n')
 console.log('PASS native actual 32 legacy/organic, seam checker; raw legacy masks are pixel-identical to independent geometry. World sampling same-art variants unscaled. Experimental fine-grid only.')
}finally{await app.close()}
