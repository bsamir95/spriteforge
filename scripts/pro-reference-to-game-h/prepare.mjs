import assert from 'node:assert/strict'
import fs from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {Engine} from '../../core/index.js'
import {bitmap,blit,bounds,decode,png,region,resize} from '../../core/raster.js'
const root='sample/pro-reference-to-game-h/source',out=process.argv[2]??'sample/pro-reference-to-game-h/prepared'
fs.mkdirSync(out,{recursive:true})
const profile=JSON.parse(fs.readFileSync('sample/pro-style-world-f/style-profile.json'))
const e=new Engine(':memory:'),sha=b=>createHash('sha256').update(b).digest('hex')
const call=(t,args={})=>{const r=e.call(t,args);assert.ok(r.ok,t+': '+r.error?.message);return r}
try {
 const pid=call('project.create',{name:'Misli Meşə · Reference-to-game H'}).result.id
 const go=(t,a={})=>call(t,{projectId:pid,...a})
 const reviewed=go('style_profile.preview',{profile});go('style_profile.apply',{profile,fingerprint:reviewed.result.fingerprint,expectedVersion:reviewed.version})
 const report=[],sheet=decode(fs.readFileSync(join(root,'original-asset-sheet.png')))
 assert.deepEqual([sheet.w,sheet.h],[2172,724])
 for(const [key,w,h,threshold,x0,x1] of [['winnower',64,64,230,0,724],['smokehouse',96,96,230,724,1444],['pear-trellis',80,80,230,1444,2172]]){
  const original=region(sheet,x0,0,x1-x0,sheet.h),source=png(original),data=source.toString('base64'),args={data,width:w,height:h,padding:2}
  const trials=[128,190,210,threshold].map(alphaThreshold=>{const r=go('reference.prepare_preview',{...args,alphaThreshold}).result; return {alphaThreshold,r,img:decode(Buffer.from(r.data,'base64'))}})
  const chosen=trials[3], before=go('reference.prepare_preview',{...args,alphaThreshold:threshold})
  const saved=go('reference.prepare_asset',{...args,alphaThreshold:threshold,name:key+' H prepared',expectedVersion:before.version,fingerprint:before.result.fingerprint}).result
  const a=e.store.load(pid).p.assets[saved.assetId],native=e.store.render(a)
  assert.deepEqual(native.data,chosen.img.data)
  const exact=go('pixel_refinement.grid_inspect',{data}).result,approx=go('pixel_refinement.approx_grid_inspect',{data}).result
  const board=bitmap(w*4+12,h);trials.forEach((row,i)=>blit(board,row.img,i*(w+4),0))
  fs.writeFileSync(join(out,key+'-threshold-review.png'),png(resize(board,board.w*3,board.h*3)))
  fs.writeFileSync(join(out,key+'-native.png'),png(native))
  fs.writeFileSync(join(out,key+'-4x.png'),png(resize(native,w*4,h*4)))
  report.push({key,sourceSha256:sha(source),sourceSize:[original.w,original.h],assetId:a.id,hash:sha(native.data),size:[w,h],chosenThreshold:threshold,grid:{exact:exact.status,approx:approx.status},trials:trials.map(({r,img,alphaThreshold})=>({alphaThreshold,bounds:bounds(img),opaque:img.data.filter((v,i)=>i%4===3&&v===255).length,palette:r.metrics.paletteUsed.length,thresholded:r.metrics.thresholdedPixels})),noExactGridClaim:true})
 }
 const portable=Buffer.from(go('project.export_file').result.data,'base64');fs.writeFileSync(join(out,'reference-to-game-h.spriteforge'),portable)
 const rpid=call('project.import_file',{data:portable.toString('base64')}).result.id,p=e.store.load(rpid).p
 for(const row of report)assert.equal(sha(e.store.render(p.assets[row.assetId]).data),row.hash)
 fs.writeFileSync(join(out,'proof.json'),JSON.stringify({report,portableExact:report.length,sourceSheetSha256:sha(fs.readFileSync(join(root,'original-asset-sheet.png')))},null,2)+'\n')
 console.log(JSON.stringify(report,null,2))
}finally{e.store.db.close()}
