import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {studio} from '../../../sdk.js'
import {decode} from '../../../core/raster.js'
import {createHash} from 'node:crypto'
const output=resolve(process.argv[2]??'sample/asset-production-pro/pilot8-terrain-variants')
const sourceDir=resolve('sample/asset-production-pro/pilot7-terrain')
await mkdir(output,{recursive:true})
const app=studio({database:':memory:'}),projectId=(await app.call('project.create',{name:'Quiet open desert sand'})).result.id
const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
const sha=b=>createHash('sha256').update(b).digest('hex')
const colors={sand:'#E0C293',light:'#ECD0A0',shadow:'#C3A17B'}
try{
 const canonical=await readFile(join(sourceDir,'desert-sand.png'))
 const source=(await readFile(join(sourceDir,'desert-sand.sfasset.zip'))).toString('base64')
 const review=await go('editable_asset.preview',{data:source});assert.equal(review.data,canonical.toString('base64'))
 const {assetId}=await go('editable_asset.restore',{data:source,fingerprint:review.fingerprint,expectedVersion:(await app.call('workspace.inspect',{projectId})).version})
 const layers=[]
 async function paint(name,runs){
  const layerId=(await go('layer.create',{assetId,name})).layerId
  await go('draw.pixel_runs',{assetId,layerId,runs});layers.push({name,runs})
 }
 await paint('Quiet interior sand bed',Array.from({length:28},(_,i)=>({x:2,y:i+2,length:28,color:colors.sand})))
 // Four spatially separated groups. Avoid another long continuous ripple.
 const clusters=[
  [[2,8,2,'light'],[4,9,1,'light'],[28,8,2,'light'],[27,9,1,'light']],
  [[11,4,3,'light'],[10,5,2,'light'],[11,6,1,'shadow']],
  [[22,14,2,'light'],[20,15,3,'light'],[20,16,1,'shadow'],[21,17,1,'shadow']],
  [[7,24,2,'light'],[8,25,1,'light'],[14,26,1,'light'],[25,27,1,'light']]
 ]
 await paint('Sparse naturally clustered grains',clusters.flat().map(([x,y,length,c])=>({x,y,length,color:colors[c]})))
 await go('asset.update',{assetId,patch:{name:'Sun-baked sand · quiet open grains',description:'Original native edited sand alternative, open ground with sparse clustered grains and no extended ripple. The outer two-pixel band remains canonical.'}})
 const data=(await go('render.preview',{assetId})).data,b=Buffer.from(data,'base64'),a=decode(canonical),img=decode(b)
 let n=0,band=0,nonSand=0
 const allowed=new Set(Object.values(colors).map(x=>x.slice(1).toLowerCase()))
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){
  const i=(y*32+x)*4
  assert.equal(img.data[i+3],255)
  const hex=img.data.subarray(i,i+3).toString('hex');assert.ok(allowed.has(hex));if(hex!=='e0c293')nonSand++
  if(img.data.readUInt32BE(i)!==a.data.readUInt32BE(i)){n++;if(x<2||x>29||y<2||y>29)band++}
 }
 assert.equal(band,0);assert.ok(n>=31)
 const archive=await go('editable_asset.export',{assetId})
 const r=await go('editable_asset.preview',{data:archive.data});assert.equal(r.data,data)
 const verifyId=(await app.call('project.create',{name:'Validate quiet archive'})).result.id
 const reopened=(await app.call('editable_asset.restore',{projectId:verifyId,data:archive.data,fingerprint:r.fingerprint,expectedVersion:(await app.call('workspace.inspect',{projectId:verifyId})).version})).result.assetId
 assert.equal((await app.call('render.preview',{projectId:verifyId,assetId:reopened})).result.data,data)
 const result={name:'Quiet open sand grains',changed:n,notBaseColorPixels:nonSand,edgeBandDifferences:band,sha256:sha(b),sourceSHA256:sha(canonical),exactArchiveRestore:true,layers}
 await writeFile(join(output,'desert-sand-quiet-d.png'),b)
 await writeFile(join(output,'desert-sand-quiet-d.sfasset.zip'),Buffer.from(archive.data,'base64'))
 await writeFile(join(output,'quiet-sand-variant-proof.json'),JSON.stringify(result,null,2)+'\n')
 console.log(JSON.stringify({...result,layers:undefined}))
}finally{app.close()}
