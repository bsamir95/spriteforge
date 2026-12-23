import assert from 'node:assert/strict'
import {resolve,dirname} from 'node:path'
import {pathToFileURL,fileURLToPath} from 'node:url'
import {readFile,writeFile} from 'node:fs/promises'
const repo=resolve(process.argv[2]??process.cwd()),src=resolve(process.argv[3]??repo+'/sample/asset-production-pro/pilot10-quiet-materials'),out=resolve(process.argv[4]??'/tmp/p10-fine')
const {studio}=await import(pathToFileURL(repo+'/sdk.js'))
const {decode}=await import(pathToFileURL(repo+'/core/raster.js'))
const app=studio({database:':memory:'})
const read=async name=>await readFile(src+'/'+name+'.png')
const front=await Promise.all(['a','b','c'].map(c=>read('quiet-track-'+c))),back=await Promise.all(['a','b','c'].map(c=>read('quiet-meadow-'+c)))
const palette=new Set
for(const b of [...front,...back]){const im=decode(b);for(let i=0;i<im.data.length;i+=4)palette.add('#'+im.data.subarray(i,i+3).toString('hex'))}
const baseTiles={foregroundPng:front[0].toString('base64'),foregroundVariantPngs:front.slice(1).map(b=>b.toString('base64')),backgroundPng:back[0].toString('base64'),backgroundVariantPngs:back.slice(1).map(b=>b.toString('base64'))}
const recipe=JSON.parse(await readFile(resolve(dirname(fileURLToPath(import.meta.url)),'common-route.json'),'utf8'))
try{
 await app.call('style.update',{patch:{palette:[...palette],locked:true}})
 const result={}
 for(const strength of [0,1,2]){
  const args={recipe:{...recipe,edgeStrength:strength},baseTiles}
  const preview=(await app.call('terrain.path.preview',args)).result
  const exported=(await app.call('terrain.path.export',args)).result
  assert.deepEqual(preview.validation,exported.validation)
  const again=(await app.call('terrain.path.preview',args)).result
  assert.equal(again.data,preview.data)
  await writeFile(out+'/continuous-actual-'+strength+'.png',Buffer.from(preview.data,'base64'))
  await writeFile(out+'/continuous-actual-'+strength+'.zip',Buffer.from(exported.data,'base64'))
  result[strength]={validation:preview.validation,metadata:preview.metadata}
 }
 await writeFile(out+'/continuous-sdk-results.json',JSON.stringify(result,null,2)+'\n')
 console.log('PASS actual SDK continuous preview/export strengths 0,1,2 and deterministic repeat')
}finally{await app.close()}
