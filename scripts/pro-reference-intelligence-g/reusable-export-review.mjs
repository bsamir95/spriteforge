// Explicitly reviewed G draft export with no claim of automatic game geometry.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {unzipSync} from 'fflate'
import {Engine} from '../../core/index.js'
import {decode,png} from '../../core/raster.js'
const root='sample/pro-reference-intelligence-g/visible-parts',out=process.argv[2]??join(root,'export-review')
fs.mkdirSync(out,{recursive:true})
const bytes=fs.readFileSync(join(root,'reference-intelligence-review.spriteforge')),sha=b=>createHash('sha256').update(b).digest('hex')
const e=new Engine(':memory:'),call=(t,a={})=>{const r=e.call(t,a);assert.ok(r.ok,t+': '+r.error?.message);return r.result}
try{
 const pid=call('project.import_file',{data:bytes.toString('base64')}).id,go=(t,a={})=>call(t,{projectId:pid,...a}),p=()=>e.store.load(pid).p
 const profile=go('style_profile.export').profile
 const reviewPid=call('project.create',{name:'G · reusable PNG imports'}).id
 const report=[]
 for(const [name,key,anchor] of [['Spinning wheel · reviewed thread connectivity','wheel',[28,54]],['greenhouse · detailed role review candidate','greenhouse',[40,70]]]){
  const src=Object.values(p().assets).find(a=>a.name===name)
  assert.ok(src);const original=structuredClone(src),image=e.store.render(src)
  const id=go('asset.duplicate',{assetId:src.id,name:key+' · manual anchor export review'}).assetId
  const normalized=[anchor[0]/src.width,anchor[1]/src.height]
  go('asset.update',{assetId:id,patch:{anchor:normalized,pivot:normalized,pixelScale:1,worldScale:32,tileSize:32,category:'Props',status:'Under Review'}})
  const result=go('export.reusable_asset',{assetId:id}),zip=Buffer.from(result.data,'base64'),files=unzipSync(zip),meta=JSON.parse(Buffer.from(files['asset.json']))
  assert.deepEqual(meta.pivot,anchor);assert.equal(meta.sha256.rgba,sha(image.data));assert.deepEqual(decode(Buffer.from(files['asset.png'])).data,image.data)
  assert.deepEqual(meta.alpha.partial,0)
  assert.equal(meta.palette.outsidePalettePixels,0)
  const imported=call('import.reusable_asset',{projectId:reviewPid,data:result.data}).assetId,copy=e.store.load(reviewPid).p.assets[imported]
  assert.equal(copy.layers.length,1);assert.deepEqual(e.store.render(copy).data,image.data)
  assert.deepEqual(p().assets[src.id],original)
  fs.writeFileSync(join(out,key+'-review.sfasset.zip'),zip)
  report.push({key,sourceId:src.id,sourceLayerCount:src.layers.length,reviewId:id,canvas:[src.width,src.height],explicitPivot:anchor,collision:'not authored/inferred',rgba:meta.sha256.rgba,paletteOutside:meta.palette.outsidePalettePixels,alpha:meta.alpha,exportAndImportExact:true,gameScaleAutomaticallyInferred:false})
 }
 assert.deepEqual(go('style_profile.export').profile,profile)
 fs.writeFileSync(join(out,'proof.json'),JSON.stringify({sourceSha256:sha(bytes),reviewOnly:true,report},null,2)+'\n')
 console.log(JSON.stringify(report,null,2))
}finally{e.store.db.close()}
