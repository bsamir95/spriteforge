import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {bitmap,blit,bounds,decode,hex,map,nearest,png,region,resize} from '../../../core/raster.js'
import {Engine} from '../../../core/index.js'
import {resampleNative} from './reference-resample.mjs'
const [manifestPath,output]=process.argv.slice(2)
const manifest=JSON.parse(readFileSync(manifestPath))
mkdirSync(output,{recursive:true})
const hash=b=>createHash('sha256').update(b).digest('hex')
const rows=[],engine=new Engine(':memory:')
const call=(tool,args={})=>{const r=engine.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r}
const singleton=(b)=>{let n=0;for(let y=0;y<b.h;y++)for(let x=0;x<b.w;x++){
 const i=(y*b.w+x)*4;if(!b.data[i+3])continue
 let count=0
 for(let yy=Math.max(0,y-1);yy<=Math.min(b.h-1,y+1);yy++)for(let xx=Math.max(0,x-1);xx<=Math.min(b.w-1,x+1);xx++)
   if(b.data.readUInt32BE((yy*b.w+xx)*4)===b.data.readUInt32BE(i))count++
 if(count===1)n++
 }return n}
try{for(const row of manifest.inputs){
 const palette=row.palette??manifest.palette,snap=nearest(palette)
 call('style.update',{patch:{palette}})
 const bytes=readFileSync(row.path),src=decode(bytes)
 const cut=map(src,c=>c[3]>=128?[...c.slice(0,3),255]:null)
 const ext=bounds(cut);assert.ok(ext)
 const crop=region(cut,ext.x,ext.y,ext.w,ext.h)
 const fit=Math.min((row.width-4)/crop.w,(row.height-4)/crop.h,1)
 const w=Math.round(crop.w*fit),h=Math.round(crop.h*fit)
 const center=map(resize(crop,w,h),c=>c[3]?snap(c):null)
 const majority=resampleNative(crop,w,h,palette)
 const details=resampleNative(crop,w,h,palette,row.detailColors??[])
 const variants=[center,majority.image,details.image].map(a=>blit(bitmap(row.width,row.height),a,Math.floor((row.width-w)/2),Math.floor((row.height-h)/2)))
 for(const a of variants)for(let i=0;i<a.data.length;i+=4){
   assert.equal(a.data[i+3],variants[0].data[i+3]);if(a.data[i+3])assert.ok(palette.includes(hex(a.data.subarray(i,i+4))))
 }
 const state=engine.store.load('woodland')
 const legacy=call('reference.prepare_preview',{data:bytes.toString('base64'),width:row.width,height:row.height,padding:2,alphaThreshold:128})
 assert.deepEqual(decode(Buffer.from(legacy.result.data,'base64')).data,variants[0].data)
 assert.deepEqual(engine.store.load('woodland'),state)
 const detailSwatchOutputCounts=Object.fromEntries((row.detailColors??[]).map(ink=>[ink,variants.map(v=>{let n=0;for(let i=0;i<v.data.length;i+=4)if(v.data[i+3]&&hex(v.data.subarray(i,i+4))===ink)n++;return n})]))
 const board=bitmap(row.width*3+12,row.height)
 variants.forEach((a,i)=>{blit(board,a,i*(row.width+6),0);writeFileSync(join(output,row.name+'-'+['nearest','vote','details'][i]+'.png'),png(a))})
 writeFileSync(join(output,row.name+'-1x.png'),png(board))
 writeFileSync(join(output,row.name+'-4x.png'),png(resize(board,board.w*4,board.h*4)))
 assert.equal(hash(readFileSync(row.path)),hash(bytes))
 rows.push({name:row.name,sourceSha256:hash(bytes),size:[src.w,src.h],canvas:[row.width,row.height],crop:[crop.w,crop.h],fitted:[w,h],
  legacyActualApiExact:true,detailSwatchOutputCounts,isolated8NeighborPixels:variants.map(singleton),majority:majority.metrics,details:details.metrics,alphaExact:true})
}}finally{engine.store.db.close()}
writeFileSync(join(output,'benchmark.json'),JSON.stringify(rows,null,2)+'\n');console.log(JSON.stringify(rows,null,2))
