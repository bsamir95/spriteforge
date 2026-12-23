import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {studio} from '../../../sdk.js'
import {decode} from '../../../core/raster.js'
const out=resolve(process.argv[2]??'/tmp/pilot16-game-ready');await mkdir(out,{recursive:true})
const app=studio({database:':memory:'}),results=[]
const items=[
 ['copper-watering-can','sample/asset-production-pro/pilot16-drawing'],
 ['linen-trader-banner','sample/asset-production-pro/pilot16-drawing'],
 ['stump','sample/asset-production-pro/pilot16-stump'],
]
try{
 for(const [slug,folder] of items){
  const projectId=(await app.call('project.create',{name:'Blank archive restore '+slug})).result.id
  const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
  const expected=await readFile(join(folder,slug+'.png')),data=(await readFile(join(folder,slug+'.sfasset.zip'))).toString('base64')
  const preview=await go('editable_asset.preview',{data})
  assert.equal(preview.data,expected.toString('base64'))
  const restored=await go('editable_asset.restore',{data,fingerprint:preview.fingerprint,expectedVersion:(await app.call('workspace.inspect',{projectId})).version})
  const assetId=restored.assetId,arc=await go('export.reusable_asset',{assetId}),bytes=Buffer.from(arc.data,'base64'),pack=unzipSync(bytes)
  const metadata=JSON.parse(Buffer.from(pack['asset.json']).toString('utf8'))
  assert.deepEqual(Buffer.from(pack['asset.png']),expected)
  const image=decode(expected)
  assert.equal(metadata.width,image.w);assert.equal(metadata.height,image.h);assert.equal(metadata.sha256.png,createHash('sha256').update(expected).digest('hex'))
  assert.equal(metadata.palette.outsidePalettePixels,0);assert.equal(metadata.alpha.partial,0)
  assert.deepEqual(metadata.pivot,(await go('asset.inspect',{assetId})).asset.pivot.map((v,i)=>v*[image.w,image.h][i]))
  await writeFile(join(out,slug+'.game-ready.zip'),bytes)
  results.push({slug,width:metadata.width,height:metadata.height,pivot:metadata.pivot,rgbaSha256:metadata.sha256.rgba,pngSha256:metadata.sha256.png,paletteColors:metadata.palette.colors.length,partialAlpha:metadata.alpha.partial,editableRoundTrip:true,gameReadyArchiveExact:true})
 }
 await writeFile(join(out,'export-proof.json'),JSON.stringify(results,null,2));console.log(results)
}finally{app.close()}
