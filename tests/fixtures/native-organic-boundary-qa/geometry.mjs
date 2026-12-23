import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdir,writeFile} from 'node:fs/promises'
const repo=resolve(process.argv[2]??process.cwd()),out=resolve(process.argv[3]??'/tmp/p9-geometry')
const {studio}=await import(pathToFileURL(repo+'/sdk.js'))
const {bitmap,png,decode,set}=await import(pathToFileURL(repo+'/core/raster.js'))
const app=studio({database:':memory:'})
const fg=[0xa8,0x75,0x58,255],bg=[0x4e,0x61,0x46,255]
function solid(c){const r=bitmap(32,32);for(let y=0;y<32;y++)for(let x=0;x<32;x++)set(r,x,y,c);return png(r).toString('base64')}
const baseTiles={foregroundPng:solid(fg),backgroundPng:solid(bg),variants:false}
const call=async(tool,args)=>(await app.call(tool,args)).result
function tiles(r){
 const a=decode(Buffer.from(r.atlasData,'base64'))
 const map=new Map()
 for(const t of r.tileset.tiles){
  if(!Number.isInteger(t.mask)||map.has(t.mask))continue
  const data=[]
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){
   const idx=((t.row*32+y)*a.w+t.col*32+x)*4
   const c=[...a.data.subarray(idx,idx+4)]
   assert.ok(c.every((v,i)=>v===fg[i])||c.every((v,i)=>v===bg[i]),'No unrequested contact or off-palette geometry pixel')
   data.push(c[0]===fg[0]?1:0)
  }
  map.set(t.mask,data)
 }
 return map
}
function comps(bits,value){
 const visited=new Set(),sets=[]
 for(let i=0;i<1024;i++)if(bits[i]===value&&!visited.has(i)){
  const q=[i],s=new Set([i]);visited.add(i)
  for(let j=0;j<q.length;j++){
   const a=q[j],x=a%32,y=a>>5
   for(const b of [x>0?a-1:-1,x<31?a+1:-1,y>0?a-32:-1,y<31?a+32:-1])if(b>=0&&bits[b]===value&&!visited.has(b)){visited.add(b);s.add(b);q.push(b)}
  }
  sets.push(s)
 }
 return sets
}
function exactlySameTopology(old,current){
 for(const value of [0,1]){
  const a=comps(old,value),b=comps(current,value)
  assert.equal(a.length,b.length,'component count drift')
  for(const s of a)assert.equal(b.filter(t=>[...s].some(i=>t.has(i))).length,1,'old component split or displaced')
  for(const s of b)assert.equal(a.filter(t=>[...s].some(i=>t.has(i))).length,1,'new component merged or entered')
 }
}
const grid=Array.from({length:20},(_,y)=>Array.from({length:24},(_,x)=>{
 const c=8+Math.round(3*Math.sin(y/4))+(y>10?3:0)
 const w=y%9===0?2:3
 return (x>=c-w&&x<=c+w)||(y>=12&&y<=14&&x>=c&&x<21)?'1':'0'
}).join(''))
try{
 await mkdir(out,{recursive:true})
 await call('style.update',{patch:{palette:['#A87558','#4E6146'],locked:true}})
 const old=await call('tileset.preview',{baseTiles,grid})
 assert.equal(old.map.sha256.png,'811553dbab8b88f334c91044bec4be60d83665034e7251c10e5958fe424e3680','legacy exact d1b8d23 map PNG')
 assert.equal(old.tileset.sha256.png,'97ff32a130964a5b74e2f8e971a4c8ac64b4509d07a9f28d6a84f8ce0ef819b7','legacy exact d1b8d23 atlas PNG')
 const before=tiles(old);assert.equal(before.size,47)
 await writeFile(out+'/legacy.png',Buffer.from(old.data,'base64'))
 const result=[]
 for(const strength of [1,2,3])for(const seed of [0,1,2147483647]){
  const args={baseTiles:{...baseTiles,boundary:{mode:'organic',strength,seed}},grid}
  const current=await call('tileset.preview',args)
  assert.deepEqual(current,await call('tileset.preview',args))
  assert.equal(current.validation.status,'Passed');assert.equal(current.validation.seams,0)
  const after=tiles(current);assert.equal(after.size,47)
  assert.deepEqual(current.tileset.lookup,old.tileset.lookup)
  let changed=0,changedMasks=0,areaDeltas=[],maxChanged=0
  for(const [mask,a] of before){
   const b=after.get(mask);let diff=0
   for(let i=0;i<1024;i++){
     if(a[i]!==b[i])diff++
     if(i%32===0||i%32===31||i<32||i>=992)assert.equal(a[i],b[i],'canonical perimeter mutation')
   }
   exactlySameTopology(a,b)
   if(mask===255)assert.equal(diff,0,'full foreground tile changed')
   changed+=diff;changedMasks+=Number(diff>0);maxChanged=Math.max(maxChanged,diff)
   areaDeltas.push(Math.abs(a.reduce((s,v)=>s+v,0)-b.reduce((s,v)=>s+v,0)))
  }
  assert.ok(changed>0,'no actual contour geometry differences')
  result.push({strength,seed,changedMasks,changedPixels:changed,maxChanged,meanAbsCoverageDelta:Math.round(100*areaDeltas.reduce((s,v)=>s+v,0)/47)/100,all47Topology:true})
  if(seed===0)await writeFile(out+'/organic-'+strength+'.png',Buffer.from(current.data,'base64'))
 }
 console.log(JSON.stringify(result,null,2))
 await writeFile(out+'/geometry.json',JSON.stringify({grid,result},null,2))
}finally{app.close()}
