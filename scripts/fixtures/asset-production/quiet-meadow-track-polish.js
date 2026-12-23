import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png} from '../../../core/raster.js'
import {createHash} from 'node:crypto'
const out=resolve(process.argv[2]??'sample/asset-production-pro/pilot10-quiet-materials')
const former=resolve('sample/asset-production-pro/pilot9-forest-materials')
const sha=b=>createHash('sha256').update(b).digest('hex'),read=n=>readFile(join(out,n)),write=(n,b)=>writeFile(join(out,n),b)
const proof=JSON.parse(await read('quiet-material-proof.json'))
const app=studio({database:':memory:'}),projectId=(await app.call('project.import_file',{data:(await read('quiet-materials.spriteforge')).toString('base64')})).result.id
const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
const mb=proof.assets.filter(r=>r.material==='meadow'),tb=proof.assets.filter(r=>r.material==='track')
const args=()=>({foregroundAssetId:tb[0].assetId,backgroundAssetId:mb[0].assetId,foregroundVariantAssetIds:tb.slice(1).map(r=>r.assetId),backgroundVariantAssetIds:mb.slice(1).map(r=>r.assetId),variants:true,boundary:proof.actualMap.settings})
const original=await go('tileset.preview',{baseTiles:args(),grid:proof.actualMap.grid})
assert.equal(sha(Buffer.from(original.data,'base64')),proof.actualMap.afterSha)
const row=(x,y,length,color)=>({x,y,length,color})
const background=color=>Array.from({length:28},(_,i)=>row(2,i+2,28,color))
async function layer(record,name,runs){
 const layerId=(await go('layer.create',{assetId:record.assetId,name})).layerId
 await go('draw.pixel_runs',{assetId:record.assetId,layerId,runs})
 record.operations.push({layerName:name,runs})
}
async function polish(record,base,features){
 const old=decode(await read(record.slug+'.png'))
 await layer(record,'Quiet C open surface',background(base))
 await layer(record,'Elongated patch and rare accent only',features)
 const data=(await go('render.preview',{assetId:record.assetId})).data,b=Buffer.from(data,'base64'),im=decode(b)
 const allowed=new Set(proof.palette.map(x=>x.slice(1).toLowerCase()));let accents=0,edgeChanges=0
 for(let y=0;y<32;y++)for(let x=0;x<32;x++){
  const i=(y*32+x)*4,hex=im.data.subarray(i,i+3).toString('hex');assert.equal(im.data[i+3],255);assert.ok(allowed.has(hex));if(hex!==base.slice(1).toLowerCase())accents++
  if(x<2||y<2||x>=30||y>=30){if(im.data.readUInt32BE(i)!==old.data.readUInt32BE(i))edgeChanges++}
 }
 assert.equal(edgeChanges,0);assert.ok(accents<record.nonBasePixels)
 const archive=await go('editable_asset.export',{assetId:record.assetId}),review=await go('editable_asset.preview',{data:archive.data});assert.equal(review.data,data)
 const dest=(await app.call('project.create',{name:'Verify refined '+record.slug})).result.id
 const restored=await app.call('editable_asset.restore',{projectId:dest,data:archive.data,fingerprint:review.fingerprint,expectedVersion:(await app.call('workspace.inspect',{projectId:dest})).version})
 assert.equal((await app.call('render.preview',{projectId:dest,assetId:restored.result.assetId})).result.data,data)
 const before=record.nonBasePixels;record.nonBasePixels=accents;record.sha256=sha(b);record.exactArchive=true;record.refinement={previousNonBasePixels:before,currentNonBasePixels:accents,edgeChanges:0}
 await write(record.slug+'.png',b);await write(record.slug+'.sfasset.zip',Buffer.from(archive.data,'base64'))
}
try{
 // Elongated, broken near-base planes and one tiny low-contrast tuft. No new hue.
 await polish(mb[2],'#68845A',[
  row(6,10,5,'#6E895D'),row(4,11,12,'#6E895D'),row(6,12,8,'#6E895D'),row(8,13,4,'#6E895D'),
  row(21,23,6,'#647F57'),row(19,24,10,'#647F57'),row(22,25,5,'#647F57'),row(23,26,2,'#647F57'),
  row(8,22,1,'#7C9765'),row(10,22,1,'#6E895D'),row(9,23,2,'#6E895D'),row(9,24,1,'#506F4F')
 ])
 // B's dominant embedded stone moves from y~9 to lower-half y~22.
 // This breaks the repeated horizontal register of the three base forms.
 await polish(tb[1],'#A68A6B',[
  row(15,4,5,'#9D8163'),row(14,5,11,'#9D8163'),row(16,6,8,'#9D8163'),row(18,7,4,'#9D8163'),
  row(4,21,5,'#AF9272'),row(3,22,10,'#AF9272'),row(5,23,9,'#AF9272'),row(7,24,4,'#AF9272'),
  row(19,20,3,'#B1A18B'),row(17,21,5,'#9A9180'),row(17,22,7,'#9A9180'),row(18,23,5,'#9A9180'),
  row(19,24,2,'#7D7C6B'),row(21,24,1,'#94775C'),
  row(6,8,2,'#B69A78'),row(7,9,1,'#9D8163')
 ])
 // Short narrow soft planes, one tiny embedded three-pixel chip, no large stone.
 await polish(tb[2],'#A68A6B',[
  row(5,7,5,'#AF9272'),row(4,8,13,'#AF9272'),row(7,9,8,'#AF9272'),row(10,10,4,'#AF9272'),
  row(23,24,4,'#9D8163'),row(20,25,9,'#9D8163'),row(22,26,5,'#9D8163'),
  row(22,15,2,'#B1A18B'),row(21,16,3,'#9A9180'),row(22,17,1,'#7D7C6B'),row(23,17,1,'#94775C')
 ])
 const newMap=await go('tileset.preview',{baseTiles:args(),grid:proof.actualMap.grid});assert.equal(newMap.validation.seams,0)
 const a=decode(Buffer.from(original.data,'base64')),b=decode(Buffer.from(newMap.data,'base64')),comparison=bitmap(a.w*2+8,a.h);blit(comparison,a,0,0);blit(comparison,b,a.w+8,0)
 await write('quiet-material-refinement-comparison.png',png(comparison));await write('quiet-route-after-native.png',Buffer.from(newMap.data,'base64'))
 const prior=decode(await read('quiet-route-before-native.png')),full=bitmap(prior.w*2+8,prior.h);blit(full,prior,0,0);blit(full,b,prior.w+8,0);await write('quiet-route-comparison.png',png(full))
 const sheet=bitmap(108,70),all=await Promise.all(proof.assets.map(r=>read(r.slug+'.png').then(decode)))
 for(const [i,im] of all.entries())blit(sheet,im,i%3*38,Math.floor(i/3)*38)
 await write('quiet-material-sheet-native.png',png(sheet))
 const compare=(a,b)=>{let n=0;for(let i=0;i<a.data.length;i+=4)if(a.data.readUInt32BE(i)!==b.data.readUInt32BE(i))n++;return n}
 proof.distances={meadow:[compare(all[0],all[1]),compare(all[0],all[2]),compare(all[1],all[2])],track:[compare(all[3],all[4]),compare(all[3],all[5]),compare(all[4],all[5])]}
 const quant=(im)=>{let f=0,g=0,fd=0,gd=0;const gr=new Set(['68845a','647f57','6e895d','506f4f','7c9765']);for(let i=0;i<im.data.length;i+=4){const k=im.data.subarray(i,i+3).toString('hex');if(gr.has(k)){g++;if(k!=='68845a')gd++}else{f++;if(k!=='a68a6b')fd++}}return{grassPixels:g,grassAccentPixels:gd,grassAccentPercent:100*gd/g,trackPixels:f,trackAccentPixels:fd,trackAccentPercent:100*fd/f}}
 proof.actualMap.quietRefinement={initial:proof.actualMap.after,refined:quant(b),initialSha:proof.actualMap.afterSha,comparison:'quiet-material-refinement-comparison.png'}
 proof.actualMap.after=quant(b);proof.actualMap.afterValidation=newMap.validation;proof.actualMap.afterSha=sha(Buffer.from(newMap.data,'base64'))
 const portable=await go('project.export_file');await write('quiet-materials.spriteforge',Buffer.from(portable.data,'base64'))
 const reopened=(await app.call('project.import_file',{data:portable.data})).result.id
 for(const [i,r] of proof.assets.entries()){const p=(await app.call('render.preview',{projectId:reopened,assetId:r.assetId})).result.data;assert.deepEqual(decode(Buffer.from(p,'base64')).data,all[i].data)}
 await write('quiet-material-proof.json',JSON.stringify(proof,null,2)+'\n')
 console.log(JSON.stringify({refined:[mb[2],tb[1],tb[2]].map(({slug,sha256,refinement})=>({slug,sha256,refinement})),distances:proof.distances,actualMap:proof.actualMap.quietRefinement,seams:newMap.validation.seams}))
}finally{app.close()}
