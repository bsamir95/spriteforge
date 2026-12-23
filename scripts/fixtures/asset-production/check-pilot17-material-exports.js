import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {studio} from '../../../sdk.js'
const out=resolve(process.argv[2]??'/tmp/pilot17-export');await mkdir(out,{recursive:true})
const rows=[
 ['marker','pilot17-native-warm','marker-brushed.sfasset.zip','marker-brush-after.png',1],
 ['shelter','pilot17-native-warm','shelter-brushed.sfasset.zip','shelter-brush-after.png',1],
 ['bellows','pilot17-bellows','bellows.sfasset.zip','bellows-textured.png',2]
]
const s=studio({database:':memory:'}),proof=[]
try{
 for(const [slug,folder,zip,filename,count] of rows){
  const dir=join('sample/asset-production-pro',folder),png=await readFile(join(dir,filename)),data=(await readFile(join(dir,zip))).toString('base64')
  const projectId=(await s.call('project.create',{name:'Restore '+slug})).result.id
  const go=async(tool,args={})=>(await s.call(tool,{projectId,...args})).result
  const prev=await go('editable_asset.preview',{data})
  assert.equal(prev.data,png.toString('base64'))
  const restored=await go('editable_asset.restore',{data,fingerprint:prev.fingerprint,expectedVersion:(await s.call('workspace.inspect',{projectId})).version})
  const assetId=restored.assetId,masks=(await go('material_masks.list',{assetId})).masks
  assert.equal(masks.length,count)
  for(const m of masks){const active=await go('material_masks.activate',{assetId,maskId:m.id});assert.equal(active.selectedPixels,m.pixels)}
  assert.equal((await go('render.preview',{assetId})).data,png.toString('base64'))
  const pkg=Buffer.from((await go('export.reusable_asset',{assetId})).data,'base64'),parts=unzipSync(pkg),meta=JSON.parse(Buffer.from(parts['asset.json']).toString('utf8'))
  assert.deepEqual(Buffer.from(parts['asset.png']),png);assert.equal(meta.sha256.png,createHash('sha256').update(png).digest('hex'));assert.equal(meta.alpha.partial,0)
  await writeFile(join(out,slug+'.game-ready.zip'),pkg)
  proof.push({slug,maskCount:masks.length,maskPixels:masks.map(m=>m.pixels),imageHash:meta.sha256.png,pivot:meta.pivot,editableExact:true,reusableExact:true})
 }
 await writeFile(join(out,'export-proof.json'),JSON.stringify(proof,null,2));console.log(proof)
}finally{s.close()}
