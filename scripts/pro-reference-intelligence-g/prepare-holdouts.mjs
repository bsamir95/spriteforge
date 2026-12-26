import assert from 'node:assert/strict'
import fs from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {Engine} from '../../core/index.js'
import {decode,png,resize,bounds} from '../../core/raster.js'
const root='sample/pro-reference-intelligence-g/source', out=process.argv[2]??'sample/pro-reference-intelligence-g/prepared'
const profile=JSON.parse(fs.readFileSync('sample/pro-style-world-f/style-profile.json'))
fs.mkdirSync(out,{recursive:true})
const e=new Engine(':memory:'),sha=b=>createHash('sha256').update(b).digest('hex')
const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r}
try{
 const projectId=call('project.create',{name:'Misli Meşə · new AI reference holdouts'}).result.id
 const go=(t,a={})=>call(t,{projectId,...a})
 const review=go('style_profile.preview',{profile});go('style_profile.apply',{profile,fingerprint:review.result.fingerprint,expectedVersion:review.version})
 const report=[]
 for(const [key,width,height] of [['spinning-wheel',56,56],['greenhouse',80,72]]){
  const source=fs.readFileSync(join(root,key+'.png')), raw=decode(source), data=source.toString('base64')
  const args={data,width,height,padding:2,alphaThreshold:128}
  const before=go('reference.prepare_preview',args),saved=go('reference.prepare_asset',{...args,name:key+' · native prepared baseline',expectedVersion:before.version,fingerprint:before.result.fingerprint}).result
  const a=e.store.load(projectId).p.assets[saved.assetId],r=e.store.render(a);assert.deepEqual(png(r),Buffer.from(before.result.data,'base64'))
  const exact=go('pixel_refinement.grid_inspect',{data}).result,approx=go('pixel_refinement.approx_grid_inspect',{data}).result
  fs.writeFileSync(join(out,key+'-native.png'),png(r));fs.writeFileSync(join(out,key+'-4x.png'),png(resize(r,r.w*4,r.h*4)))
  report.push({key,sourceSha256:sha(source),sourceDimensions:[raw.w,raw.h],assetId:a.id,baselineSha256:sha(r.data),width,height,grid:{exact:{status:exact.status,reason:exact.reason},approx:{status:approx.status,reason:approx.reason}},metrics:before.result.metrics,bounds:bounds(r)})
 }
 const archive=Buffer.from(go('project.export_file').result.data,'base64');fs.writeFileSync(join(out,'reference-holdouts.spriteforge'),archive)
 const restored=call('project.import_file',{data:archive.toString('base64')}).result.id, p=e.store.load(restored).p
 for(const row of report)assert.equal(sha(e.store.render(p.assets[row.assetId]).data),row.baselineSha256)
 fs.writeFileSync(join(out,'proof.json'),JSON.stringify({profile,report,sourceUnmodified:true,portableExact:report.length},null,2)+'\n')
 console.log(JSON.stringify(report,null,2))
}finally{e.store.db.close()}
