import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {resolve} from 'node:path'
import {studio} from '../sdk.js'
import {decode,region} from '../core/raster.js'
const src=resolve(process.argv[2]??'sample/asset-production-pro/pilot10-quiet-materials'),out=resolve(process.argv[3]??'output/quiet-distribution')
await mkdir(out,{recursive:true})
const b64=async f=>(await readFile(src+'/'+f+'.png')).toString('base64')
const baseTiles={foregroundPng:await b64('quiet-track-a'),backgroundPng:await b64('quiet-meadow-a'),foregroundVariantPngs:[await b64('quiet-track-b'),await b64('quiet-track-c')],backgroundVariantPngs:[await b64('quiet-meadow-b'),await b64('quiet-meadow-c')],variants:true}
const modes={neighbor:{},balanced:{distribution:'quiet',variantWeights:{foreground:[1,1,1],background:[1,1,1]}},weighted:{distribution:'quiet',variantWeights:{foreground:[1,3,3],background:[1,3,3]}}}
const app=studio({database:':memory:'}),call=async(tool,args={})=>(await app.call(tool,args)).result
const grid=role=>Array.from({length:32},()=>String(role).repeat(32))
const pct=n=>Number(n.toFixed(2))
function metrics(r,front){
 const {cells,width,height}=r.map
 const sheet=decode(Buffer.from(r.atlasData,'base64'))
 const entries=r.tileset.tiles.filter(e=>e.mask===(front?255:null))
 const art=new Map(entries.map(t=>[t.id,region(sheet,t.col*32,t.row*32,32,32)]))
 const ids=[];const colorsByTile=new Map()
 for(const [id,t] of art){
  const freq=new Map()
  for(let i=0;i<t.data.length;i+=4){const c=t.data.readUIntBE(i,3);freq.set(c,(freq.get(c)??0)+1)}
  const center=[...freq].sort((a,b)=>b[1]-a[1])[0][0],rgb=[center>>16,(center>>8)&255,center&255]
  let high=0,quiet=0
  for(let i=0;i<t.data.length;i+=4){const d=Math.hypot(t.data[i]-rgb[0],t.data[i+1]-rgb[1],t.data[i+2]-rgb[2]);high+=d>25;quiet+=d<=15}
  colorsByTile.set(id,{high,quiet})
 }
 for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++)ids.push(cells[y*width+x])
 const counts=Object.fromEntries(entries.map(t=>[t.id,ids.filter(id=>id===t.id).length]))
 const expected=100*Object.values(counts).reduce((sum,c)=>sum+(c/ids.length)**2,0)
 const pairDiff=new Map()
 for(const [i,a] of art)for(const [j,b] of art){let diff=0;for(let k=0;k<a.data.length;k+=4)diff+=a.data.readUInt32BE(k)!==b.data.readUInt32BE(k);pairDiff.set(i+','+j,diff/1024)}
 const lags={}
 for(const lag of [1,2,4,8,16]){
  let identical=0,near=0,n=0
  for(let y=1;y<height-1;y++)for(let x=1;x<width-1;x++)for(const [dx,dy] of [[lag,0],[0,lag]]){
   if(x+dx>=width-1||y+dy>=height-1)continue
   const a=cells[y*width+x],b=cells[(y+dy)*width+x+dx];identical+=a===b;near+=pairDiff.get(a+','+b)<=.03;n++
  }
  lags[lag]={identicalPct:pct(100*identical/n),near3Pct:pct(100*near/n),excessIdentityPct:pct(100*identical/n-expected),pairs:n}
 }
 const sum=k=>Object.entries(counts).reduce((n,[id,c])=>n+colorsByTile.get(Number(id))[k]*c,0)
 return {counts,expectedIndependentIdentityPct:pct(expected),highContrastPct:pct(100*sum('high')/(ids.length*1024)),quietPct:pct(100*sum('quiet')/(ids.length*1024)),lags}
}
try{
 const result={}
 for(const [name,opts] of Object.entries(modes)){
  result[name]={}
  for(const role of [0,1]){
   const r=await call('tileset.preview',{baseTiles:{...baseTiles,...opts},grid:grid(role)})
   assert.equal(r.validation.seams,0)
   const kind=role?'track':'meadow'
   await writeFile(out+'/'+kind+'-'+name+'.png',Buffer.from(r.data,'base64'));result[name][kind]=metrics(r,!!role)
  }
 }
 const pattern=Array.from({length:20},(_,y)=>Array.from({length:24},(_,x)=>Math.abs(x-12-6*Math.sin(y*.27))<=2||y>=10&&y<=12&&x>10?'1':'0').join(''))
 for(const [name,opts] of Object.entries(modes)){
  const r=await call('tileset.preview',{baseTiles:{...baseTiles,...opts},grid:pattern})
  await writeFile(out+'/mixed-'+name+'.png',Buffer.from(r.data,'base64'))
 }
 await writeFile(out+'/metrics.json',JSON.stringify(result,null,2)+'\n')
 console.log(JSON.stringify(result,null,2))
}finally{await app.close()}
