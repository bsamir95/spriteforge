import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
const repo=resolve(process.argv[2]??process.cwd()),proofDir=resolve(process.argv[3]),out=resolve(process.argv[4]??'/tmp/p9-independent-atlas')
const {studio}=await import(pathToFileURL(repo+'/sdk.js'))
const app=studio({database:':memory:'})
const file=async p=>(await readFile(p)).toString('base64')
const p=repo+'/sample/asset-production-pro'
const forest=p+'/pilot9-forest-materials'
const proof=JSON.parse(await readFile(proofDir+'/proof.json','utf8'))
try{
 await mkdir(out,{recursive:true})
 for(const name of ['desert','forest']){
  const id=(await app.call('project.import_file',{data:await file(proofDir+'/'+name+'-organic.spriteforge')})).result.id
  const c=async(tool,args)=>(await app.call(tool,{projectId:id,...args})).result
  const baseTiles=name==='desert'?{
    foregroundPng:await file(p+'/pilot7-terrain/desert-flagstone.png'),backgroundPng:await file(p+'/pilot7-terrain/desert-sand.png'),variants:true,
    foregroundVariantPngs:await Promise.all(['b','c'].map(k=>file(p+'/pilot8-terrain-variants/desert-flagstone-'+k+'.png'))),
    backgroundVariantPngs:await Promise.all(['ripple-b','ripple-c','quiet-d'].map(k=>file(p+'/pilot8-terrain-variants/desert-sand-'+k+'.png'))),
  }:{
    foregroundPng:await file(forest+'/forest-rocky-path-a.png'),backgroundPng:await file(forest+'/forest-grass-a.png'),variants:true,
    foregroundVariantPngs:await Promise.all(['b','c'].map(k=>file(forest+'/forest-rocky-path-'+k+'.png'))),
    backgroundVariantPngs:await Promise.all(['b','c'].map(k=>file(forest+'/forest-grass-'+k+'.png'))),
  }
  const r=await c('tileset.preview',{baseTiles,grid:proof[name].before.grid})
  assert.deepEqual(r.map,proof[name].before)
  assert.deepEqual(Buffer.from(r.data,'base64'),await readFile(proofDir+'/'+name+'-before.png'))
  await writeFile(out+'/'+name+'-atlas.png',Buffer.from(r.atlasData,'base64'))
  await writeFile(out+'/'+name+'-tileset.json',JSON.stringify(r.tileset,null,2))
  // Also confirm exported organic project reopened exact with saved map & source contract.
  const organic=await c('tileset.preview',{assetId:proof[name].assetId})
  assert.deepEqual(organic.map,proof[name].after);assert.deepEqual(organic.tileset.authored,proof[name].contract)
  assert.deepEqual(Buffer.from(organic.data,'base64'),await readFile(proofDir+'/'+name+'-after.png'))
  console.log(name,'old atlas recreated exact; actual final project reopened exact')
 }
}finally{app.close()}
