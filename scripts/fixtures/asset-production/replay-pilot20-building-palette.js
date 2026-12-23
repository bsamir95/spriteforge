// Original Pilot15 native construction recipes, palette-only warm candidates.
// Exact same geometry/alpha/pivots and canonical new building fingerprint.
// No external image pixels, no renderer edits, no stale manual building hash.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png,resize} from '../../../core/raster.js'

const source=resolve('sample/asset-production-pro/pilot15-constructor')
const out=resolve(process.argv[2]??'sample/asset-production-pro/pilot20-building-palette')
await mkdir(out,{recursive:true})
const sourceRecipes=JSON.parse(await readFile(join(source,'recipes.json'),'utf8'))
const slugs=['hawthorn-farmstead','shingle-workshop']
const palette={
 outline:'#4a3c35',woodD:'#5b4435',wood:'#8d6849',woodL:'#b58c5e',woodH:'#d4a979',
 plasterD:'#b29472',plaster:'#ceb18c',plasterL:'#e0c49c',plasterSide:'#a3876a',
 stoneD:'#706b5d',stone:'#988c75',stoneL:'#b7a58a',roofD:'#6c4a42',roofShade:'#895b49',
 roof:'#a26e53',roofMid:'#b48261',roofL:'#c28e66',glassD:'#3c4d4d',glass:'#63827b',
 glassL:'#a3b6a0',shade:'#4d5942',brass:'#c7a06a'
}
const app=studio({database:':memory:'}),go=(tool,args={})=>app.call(tool,args)
const sha=b=>createHash('sha256').update(b).digest('hex'),write=(n,b)=>writeFile(join(out,n),b),records=[]
const version=async()=>(await go('workspace.inspect')).version
const native=(r)=>Buffer.from(r.result.data,'base64')
try {
 await go('style.update',{patch:{locked:false,perspective:'Three-quarter',pixelScale:1,worldScale:32,
  lighting:'Upper left',shadow:'Lower right',materials:{},outlineColor:'#221e32'}})
 for(const [i,slug] of slugs.entries()){
  const prior=sourceRecipes[i],rawPrior=await readFile(join(source,slug+'.png')),original=decode(rawPrior)
  const baseline=await go('building_constructor.preview',{recipe:prior,expectedVersion:await version()})
  const old=baseline.result
  assert.deepEqual(decode(native(baseline)).data,original.data,'Original constructor still reproduces the source native RGBA')
  const recipe={...prior,name:prior.name+' · warm',appearance:{...prior.appearance,palette}}
  const q=await go('building_constructor.preview',{recipe,expectedVersion:await version()}),p=q.result,next=decode(native(q))
  assert.deepEqual([p.width,p.height],[old.width,old.height])
  assert.deepEqual(p.pivot,old.pivot);assert.deepEqual(p.collisionRects,old.collisionRects);assert.deepEqual(p.metadata,old.metadata)
  let changedPixels=0
  for(let k=0;k<next.data.length;k+=4){
   assert.equal(next.data[k+3],original.data[k+3],'Native alpha silhouette unchanged')
   if(next.data.readUInt32BE(k)!==original.data.readUInt32BE(k))changedPixels++
  }
  assert.ok(changedPixels>0)
  const save=await go('building_constructor.apply',{recipe,expectedVersion:q.version,fingerprint:p.fingerprint})
  assert.equal(save.version,q.version+1)
  const assetId=save.result.assetId
  assert.equal((await go('render.preview',{assetId})).result.data,p.data)
  const place=(await go('building_constructor.placement',{assetId,x:200,y:200})).result.prop
  assert.deepEqual(place.anchor,old.pivot)
  assert.deepEqual(place.collisionFootprints,old.collisionRects.map(r=>({
   dx:r.x+r.width/2-old.pivot[0],dy:r.y+r.height/2-old.pivot[1],width:r.width,height:r.height
  })))
  const archive=await go('editable_asset.export',{assetId}),review=await go('editable_asset.preview',{data:archive.result.data})
  assert.equal(review.result.data,p.data)
  const independent=(await go('project.create',{name:'Warm native standalone '+slug})).result.id
  const restored=await go('editable_asset.restore',{projectId:independent,data:archive.result.data,fingerprint:review.result.fingerprint,
   expectedVersion:(await go('workspace.inspect',{projectId:independent})).version})
  assert.equal((await go('render.preview',{projectId:independent,assetId:restored.result.assetId})).result.data,p.data)
  const restoredPlace=(await go('building_constructor.placement',{projectId:independent,assetId:restored.result.assetId,x:200,y:200})).result.prop
  assert.deepEqual(restoredPlace.anchor,place.anchor);assert.deepEqual(restoredPlace.collisionFootprints,place.collisionFootprints)
  assert.equal(sha((await readFile(join(source,slug+'.png')))),sha(rawPrior))
  const board=bitmap(original.w*2+8,original.h);blit(board,original,0,0);blit(board,next,original.w+8,0)
  await write(slug+'.png',native(q));await write(slug+'.sfasset.zip',Buffer.from(archive.result.data,'base64'))
  await write(slug+'-ab-native.png',png(board));await write(slug+'-ab-3x.png',png(resize(board,board.w*3,board.h*3)))
  records.push({slug,originalName:prior.name,assetId,recipe,native:[p.width,p.height],pivot:p.pivot,collisionRects:p.collisionRects,
   metadata:p.metadata,originalPixelSha256:old.metrics.pixelSha256,pixelSha256:p.metrics.pixelSha256,changedPixels,
   alphaIdentical:true,geometryIdentical:true,canonicalPlacement:true,standaloneArchivePlacement:true})
 }
 await write('proof.json',JSON.stringify({originalFixture:'Pilot15 constructor',palette,records,originalSourcesUnchanged:true,
  independentVisualDecision:'Warm middle selected for both buildings; deeper alternative was rejected as harsh. Geometry/projection and procedural roof texture patterns remain unchanged; palette-only improvement.'},null,2))
 console.log('Verified native warm building pair; exact source, geometry, alpha and canonical archive placement')
}finally{app.close()}
