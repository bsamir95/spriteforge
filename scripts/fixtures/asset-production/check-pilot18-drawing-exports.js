import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {studio} from '../../../sdk.js'
const out=resolve(process.argv[2]??'/tmp/pilot18-export');await mkdir(out,{recursive:true})
const app=studio({database:':memory:'}),rows=[]
try{
 for(const slug of ['cart','lantern']){
  const dir='sample/asset-production-pro/pilot18-'+slug
  const archive=await readFile(join(dir,slug==='cart'?'cart.sfasset.zip':'lantern-editable.sfasset.zip'))
  const projectId=(await app.call('project.create',{name:'Native export '+slug})).result.id
  const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result,rev=async()=>(await app.call('workspace.inspect',{projectId})).version
  const data=archive.toString('base64'),preview=await go('editable_asset.preview',{data})
  const restored=await go('editable_asset.restore',{data,fingerprint:preview.fingerprint,expectedVersion:await rev()})
  const assetId=restored.assetId
  let inspect=(await go('asset.inspect',{assetId})).asset,layer=inspect.layers.find(l=>l.hasNativeContour)
  assert.ok(layer)
  assert.equal((await go('native_contour.inspect',{assetId,layerId:layer.id})).editable,true)
  if(slug==='lantern'){
   const original=JSON.parse(await readFile(join(dir,'proof.json'),'utf8')).roofRecipe
   const req={assetId,layerId:layer.id,contours:original.contours,fill:'#51505B',stroke:{color:'#342A32',startWidth:1,endWidth:1},expectedVersion:await rev()}
   const p=await go('native_contour.preview',req);await go('native_contour.apply',{...req,fingerprint:p.fingerprint})
   const png=Buffer.from((await go('render.preview',{assetId})).data,'base64');assert.deepEqual(png,await readFile(join(dir,'lantern.png')))
  }
  const expected=await readFile(join(dir,slug==='cart'?'cart-final.png':'lantern.png'))
  assert.equal((await go('render.preview',{assetId})).data,expected.toString('base64'))
  const editable=Buffer.from((await go('editable_asset.export',{assetId})).data,'base64')
  await writeFile(join(out,slug+'.preferred.sfasset.zip'),editable)
  const pack=Buffer.from((await go('export.reusable_asset',{assetId})).data,'base64'),files=unzipSync(pack),metadata=JSON.parse(Buffer.from(files['asset.json']).toString('utf8'))
  assert.deepEqual(Buffer.from(files['asset.png']),expected);assert.equal(metadata.sha256.png,createHash('sha256').update(expected).digest('hex'));assert.equal(metadata.alpha.partial,0)
  await writeFile(join(out,slug+'.game-ready.zip'),pack)
  rows.push({slug,editableNativeContour:true,preferredExactPng:true,sha256:metadata.sha256.png,pivot:metadata.pivot})
 }
 await writeFile(join(out,'export-proof.json'),JSON.stringify(rows,null,2));console.log(rows)
}finally{app.close()}
