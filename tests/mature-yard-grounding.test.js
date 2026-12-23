import assert from 'node:assert/strict'
import test from 'node:test'
import {readFile} from 'node:fs/promises'
import {join} from 'node:path'
import {studio} from '../sdk.js'
import {unzipSync} from 'fflate'
import {decode} from '../core/raster.js'
const dir='sample/asset-production-pro/pilot14-grounding',oldDir='sample/asset-production-pro/pilot10-quiet-materials'
const load=n=>readFile(join(dir,n))
const bin=s=>Buffer.from(s,'base64')

test('mature-yard textures, native yard props and actual path geometry round-trip exactly',async()=>{
 const app=studio({database:':memory:'})
 try{
  const proof=JSON.parse(await load('grounding-proof.json')),previous=JSON.parse(await readFile(join(oldDir,'quiet-material-proof.json'),'utf8'))
  const projectId=(await app.call('project.import_file',{data:(await load('mature-yard-grounding.spriteforge')).toString('base64')})).result.id
  const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
  assert.equal(proof.rows.length,8);assert.equal(proof.mapSeams,0)
  const newFamilies={foreground:[],background:[]},oldFamilies={foreground:[],background:[]}
  for(const row of proof.rows){
   const expected=(await load(row.slug+'.png')).toString('base64'),result=await go('render.preview',{assetId:row.assetId})
   assert.equal(result.data,expected)
   assert.equal((await go('editable_asset.preview',{data:(await load(row.slug+'.sfasset.zip')).toString('base64')})).data,expected)
   if(row.base)newFamilies[row.base==='grass'?'background':'foreground'].push(row.assetId)
   else{
    const info=(await go('asset.inspect',{assetId:row.assetId})).asset
    if(row.collision)assert.deepEqual(info.collision,row.collision)
    else assert.equal(info.collision,undefined)
   }
  }
  for(const row of previous.assets){
   const result=await go('render.preview',{assetId:row.assetId})
   assert.equal(result.data,(await readFile(join(oldDir,row.slug+'.png'))).toString('base64'))
   oldFamilies[row.material==='meadow'?'background':'foreground'].push(row.assetId)
  }
  const baseTiles=f=>({foregroundAssetId:f.foreground[0],backgroundAssetId:f.background[0],foregroundVariantAssetIds:f.foreground.slice(1),backgroundVariantAssetIds:f.background.slice(1)})
  const packs=[]
  for(const [i,ids] of [oldFamilies,newFamilies].entries()){
   const o={recipe:proof.pathGeometry,baseTiles:baseTiles(ids)},p=await go('terrain.path.preview',o)
   assert.equal(p.data,(await load(i?'fine-ground-new-native.png':'fine-ground-old-native.png')).toString('base64'))
   packs.push(unzipSync(bin((await go('terrain.path.export',o)).data)))
  }
  const a=decode(Buffer.from(packs[0]['path.png'])),b=decode(Buffer.from(packs[1]['path.png']))
  let opaque=0;for(let i=3;i<a.data.length;i+=4){assert.equal(a.data[i],b.data[i]);if(a.data[i])opaque++}assert.equal(opaque,42398)
  const actual=await go('scene.stage.preview',{assetId:proof.savedId})
  assert.equal(actual.data,(await load('yard-contacts-native.png')).toString('base64'))
  assert.equal((await go('tileset.preview',{assetId:proof.scene.mapId})).validation.seams,0)
 }finally{app.close()}
})
