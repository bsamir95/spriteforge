// Three structurally distinct native town buildings, reviewed constructor
// outputs under the exact approved Pilot20 quiet-farmstead style profile.
// No rescaling, copied artwork, new generator, or canonical geometry edits.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png,resize} from '../../../core/raster.js'
const out=resolve(process.argv[2]??'sample/asset-production-pro/pilot21-town-buildings')
await mkdir(out,{recursive:true})
const base=resolve('sample/asset-production-pro/pilot20-building-palette')
const {palette}=JSON.parse(await readFile(join(base,'proof.json'),'utf8'))
const profile=JSON.parse(await readFile('sample/asset-production-pro/pilot20-style/style-profile.json','utf8'))
const room=(id,x,y,width,height,roof,wallHeight,kind='room')=>({id,x,y,width,height,roof,wallHeight,kind})
const recipes=[
 {slug:'alder-market-house',name:'Alder Market House',plan:{width:4,height:3,rooms:[room('shop',0,0,4,2,'hip',35),room('porch',1,2,1,1,'shed',26,'porch')]},appearance:{seed:17,cellSize:24,roofPitch:9,facade:'timber',palette}},
 {slug:'meadow-storehouse',name:'Meadow Storehouse',plan:{width:5,height:3,rooms:[room('main',0,0,4,2,'gable-x',35),room('annex',4,1,1,2,'shed',27),room('deck',1,2,2,1,'flat',12,'terrace')]},appearance:{seed:23,cellSize:24,roofPitch:10,facade:'stone',palette}},
 {slug:'willow-lane-cottage',name:'Willow Lane Cottage',plan:{width:4,height:3,rooms:[room('main',0,0,3,2,'hip',35),room('wing',2,2,2,1,'gable-y',30)]},appearance:{seed:40,cellSize:24,roofPitch:10,facade:'plaster',palette}}
]
const app=studio({database:':memory:'}),go=(tool,args={})=>app.call(tool,args)
const version=async()=>(await go('workspace.inspect')).version
const write=(n,b)=>writeFile(join(out,n),b),native=r=>Buffer.from(r.result.data,'base64'),sha=b=>createHash('sha256').update(b).digest('hex')
const board=bitmap(3*160,120),family=bitmap(5*160,120),records=[]
try {
 const sp=await go('style_profile.preview',{profile})
 await go('style_profile.apply',{profile,fingerprint:sp.result.fingerprint,expectedVersion:sp.version})
 assert.deepEqual((await go('style_profile.export')).result.profile,profile)
 const allowedColors=new Set(profile.style.palette.map(c=>c.slice(1).toLowerCase()))
 const oldH=decode(await readFile(join(base,'hawthorn-farmstead.png'))),oldS=decode(await readFile(join(base,'shingle-workshop.png')))
 blit(family,oldH,Math.floor((160-oldH.w)/2),120-oldH.h)
 blit(family,oldS,160+Math.floor((160-oldS.w)/2),120-oldS.h)
 for(const [i,{slug,...recipe}] of recipes.entries()){
  const q=await go('building_constructor.preview',{recipe,expectedVersion:await version()}),r=q.result,raw=native(q),im=decode(raw)
  const used=new Set()
  for(let at=0;at<im.data.length;at+=4)if(im.data[at+3])used.add(im.data.subarray(at,at+3).toString('hex'))
  // The approved style is unlocked (contains the actual scene palette).
  // Any newly used constructor colors must already belong to that profile.
  assert.ok([...used].every(c=>allowedColors.has(c)),'Visible colors outside approved style: '+[...used].filter(c=>!allowedColors.has(c)))
  assert.equal(r.metadata.openings.find(o=>o.kind==='door').side,'s')
  assert.equal(r.metadata.openings.find(o=>o.kind==='door').nativeHeight,29)
  const saved=await go('building_constructor.apply',{recipe,expectedVersion:q.version,fingerprint:r.fingerprint})
  assert.equal(saved.version,q.version+1)
  const assetId=saved.result.assetId
  assert.equal((await go('render.preview',{assetId})).result.data,r.data)
  const placement=(await go('building_constructor.placement',{assetId,x:200,y:200})).result.prop
  assert.deepEqual(placement.anchor,r.pivot)
  assert.deepEqual(placement.collisionFootprints,r.collisionRects.map(v=>({dx:v.x+v.width/2-r.pivot[0],dy:v.y+v.height/2-r.pivot[1],width:v.width,height:v.height})))
  const archive=await go('editable_asset.export',{assetId}),review=await go('editable_asset.preview',{data:archive.result.data})
  assert.equal(review.result.data,r.data)
  const dst=(await go('project.create',{name:'Town archive '+slug})).result.id
  const restored=await go('editable_asset.restore',{projectId:dst,data:archive.result.data,fingerprint:review.result.fingerprint,
   expectedVersion:(await go('workspace.inspect',{projectId:dst})).version})
  assert.equal((await go('render.preview',{projectId:dst,assetId:restored.result.assetId})).result.data,r.data)
  const placed=(await go('building_constructor.placement',{projectId:dst,assetId:restored.result.assetId,x:200,y:200})).result.prop
  assert.deepEqual(placed.anchor,placement.anchor);assert.deepEqual(placed.collisionFootprints,placement.collisionFootprints)
  await write(slug+'.png',raw);await write(slug+'.sfasset.zip',Buffer.from(archive.result.data,'base64'))
  blit(board,im,i*160+Math.floor((160-im.w)/2),120-im.h)
  blit(family,im,(i+2)*160+Math.floor((160-im.w)/2),120-im.h)
  records.push({slug,name:recipe.name,assetId,recipe,width:r.width,height:r.height,pivot:r.pivot,collisionRects:r.collisionRects,
   placement,doorFoot:r.metadata.doorFoot,openings:r.metadata.openings,metadata:r.metadata,hash:r.metrics.pixelSha256,
   pngSha256:sha(raw),paletteColors:used.size,paletteCompatible:true,canonicalPlacement:true,standaloneArchiveVerified:true,
   archive:slug+'.sfasset.zip',native:slug+'.png'})
 }
 assert.equal(new Set(records.map(r=>r.hash)).size,records.length)
 await write('new-buildings-native.png',png(board));await write('new-buildings-2x.png',png(resize(board,board.w*2,board.h*2)))
 await write('town-building-family-native.png',png(family))
 await write('recipes.json',JSON.stringify(recipes,null,2))
 await write('proof.json',JSON.stringify({style:profile.style.name,styleExact:true,actorVisibleHeight:27,tileSize:32,
  records,limitations:'Native constructor outputs demonstrate varied connected footprints and roof profiles. Market and storehouse are illustrative architectural roles, not playable interiors or individually hand-drawn commercial artwork.'},null,2))
 console.log(records.map(r=>[r.name,r.width,r.height,r.pivot,r.doorFoot,r.collisionRects.length,r.paletteColors]))
}finally{app.close()}
