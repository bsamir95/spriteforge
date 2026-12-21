import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import {decode} from '../core/raster.js'
import {studio} from '../sdk.js'

const dir='scripts/fixtures/reference-part-efficiency', out=process.argv[2]
const fixture=JSON.parse(await readFile(join(dir,'fixture.json'),'utf8')).cases.find(x=>x.id==='BronzePan')
const gold=decode(await readFile(join(dir,fixture.target)))
const extra=decode(await readFile(join(dir,fixture.forbidden)))
const original=await readFile(join(dir,fixture.source)), originalPixels=decode(original)
const engine=studio({database:':memory:'})
try{
 const run=(tool,args)=>engine.call(tool,args)
 const {assetId}=(await run('image.import',{name:'Bronze pan transparency check',png:original.toString('base64')})).result
 const sprite=(await run('render.preview',{assetId})).result.data
 await run('selection.polygon',{assetId,points:fixture.lasso})
 await run('selection.polygon',{assetId,combine:'subtract',points:[[15,18],[21,17],[30,17],[33,19],[32,21],[28,23],[19,24],[14,22],[13,21]]})
 const get=async()=>(await run('render.preview',{assetId,selection:true})).result.data
 const mask=await get()
 const measure=bytes=>{
  const img=decode(Buffer.from(bytes,'base64'))
  let wanted=0,extraPixels=0,forbidden=0,blank=0
  for(let i=3;i<img.data.length;i+=4){
   if(!img.data[i])continue
   if(gold.data[i])wanted++;else extraPixels++
   if(extra.data[i])forbidden++
   if(!originalPixels.data[i])blank++
  }
  return {wanted,extraPixels,forbidden,blank}
 }
 const before=measure(mask), v=(await run('workspace.inspect',{})).version
 const trim=await run('selection.trim_transparent',{assetId})
 assert.equal(trim.version,v+1)
 const trimmed=await get(), after=measure(trimmed)
 assert.equal(trim.result.removedPixels,before.blank)
 assert.equal(after.blank,0)
 assert.equal(after.wanted,before.wanted)
 assert.equal(after.forbidden,before.forbidden)
 assert.equal(after.extraPixels,before.extraPixels-before.blank)
 assert.equal((await run('render.preview',{assetId})).result.data,sprite)
 await run('history.undo',{})
 assert.equal(await get(),mask)
 const stats={fixture:'BronzePan',method:'Same outer and inner lasso as before, then one alpha-intersection; not a speed or semantic test.',before,after}
 if(out){
  await mkdir(out,{recursive:true})
  await writeFile(join(out,'bronze-mask-before.png'),Buffer.from(mask,'base64'))
  await writeFile(join(out,'bronze-mask-after.png'),Buffer.from(trimmed,'base64'))
  await writeFile(join(out,'bronze-trim-metrics.json'),JSON.stringify(stats,null,2)+'\n')
 }
 console.log(JSON.stringify(stats,null,2))
}finally{engine.close()}
