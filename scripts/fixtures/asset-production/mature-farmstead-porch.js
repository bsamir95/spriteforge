import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png,resize} from '../../../core/raster.js'
const base=resolve('sample/asset-production-pro/pilot14-mature-buildings')
const out=resolve(process.argv[2]??'sample/asset-production-pro/pilot14-farmstead-porch')
await mkdir(out,{recursive:true})
const proof=JSON.parse(await readFile(join(base,'farmstead-proof.json'),'utf8')),plain=proof.variants[1],palette=proof.palette
assert.equal(plain.count,3)
const app=studio({database:':memory:'}),projectId=(await app.call('project.import_file',{data:(await readFile(join(base,'farmstead-modules-and-variants.spriteforge'))).toString('base64')})).result.id
const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
const version=async()=>(await app.call('workspace.inspect',{projectId})).version
const sha=b=>createHash('sha256').update(b).digest('hex'),write=(n,d)=>writeFile(join(out,n),d)
const C={outline:'#4E453B',deep:'#5D5143',woodD:'#775A44',wood:'#947153',woodL:'#B18A64',woodH:'#C8A478',plasterD:'#B6A083',plaster:'#CFB897',plasterSide:'#A48C72',plasterSideDark:'#927962',stoneD:'#6F7166',stone:'#8B8879',stoneL:'#A6A18D',roofDD:'#674C45',roofD:'#80564C',roof:'#9D6957',roofL:'#B57D64',roofSub:'#AA7962',roofShade:'#936453',shade:'#53664C',turf:'#647F57'}
const p=(b,c,...points)=>b.p(c,points),r=(b,c,x,y,w,h)=>{if(w>=1&&h>=1)b.p(c,[[x,y],[x+w-1,y],[x+w-1,y+h-1],[x,y+h-1]])},l=(b,c,...points)=>b.l(c,...points)
const brush=()=>{const ops=[];return {ops,p:(c,points)=>ops.push({kind:'polygon',filled:true,color:C[c],points}),l:(c,...points)=>ops.push({kind:'pencil',color:C[c],points})}}
const defs=[
 {slug:'porch-roof',name:'Lean-to canopy, pitched shakes and eave',w:48,h:22,x:57,y:66,draw:b=>{
  // Single roof direction: wall ledger above and downslope toward the viewer.
  p(b,'roofDD',[6,0],[40,0],[47,13],[45,17],[1,17],[0,14]);
  p(b,'roofD',[7,1],[40,1],[46,13],[1,13]);
  p(b,'roof',[8,2],[39,2],[43,12],[2,12]);
  l(b,'roofSub',[8,2],[38,2]);l(b,'roofShade',[6,5],[41,5]);l(b,'roofSub',[6,4],[14,4]);l(b,'roofSub',[18,4],[27,4]);l(b,'roofSub',[30,4],[40,4]);
  l(b,'roofShade',[4,9],[43,9]);l(b,'roofSub',[4,8],[11,8]);l(b,'roofSub',[14,8],[24,8]);l(b,'roofSub',[27,8],[34,8]);l(b,'roofSub',[37,8],[42,8]);
  l(b,'roofD',[16,2],[15,5]);l(b,'roofD',[28,2],[28,5]);l(b,'roofD',[12,6],[12,9]);l(b,'roofD',[25,6],[25,9]);l(b,'roofD',[35,6],[36,9]);
  p(b,'roofD',[40,1],[47,13],[45,15],[43,12]);l(b,'roofL',[7,1],[1,13]);
  r(b,'woodD',1,13,44,3);l(b,'woodL',[2,13],[43,13]);l(b,'deep',[2,16],[44,16]);l(b,'roofDD',[45,14],[47,13]);
  // Overhang cast shade on wall, stops just above the door.
  p(b,'plasterSideDark',[5,17],[41,17],[41,20],[5,19]);l(b,'plasterSide',[6,20],[41,20]);
 }},
 {slug:'porch-posts',name:'Paired structural timber supports',w:45,h:37,x:59,y:81,draw:b=>{
  // Living space stays transparent between posts; actor and doorway remain clear.
  for(const x of [2,39]){
   r(b,'deep',x,0,4,34);r(b,'wood',x,1,3,31);l(b,'woodL',[x,1],[x,31]);l(b,'woodD',[x+2,2],[x+2,30]);
   r(b,'stoneD',x-1,33,6,3);l(b,'stoneL',[x-1,33],[x+3,33]);
  }
  p(b,'woodD',[3,3],[3,12],[10,3],[10,1]);l(b,'woodL',[4,7],[9,2]);p(b,'woodD',[39,3],[39,10],[34,3],[34,1]);l(b,'wood',[34,2],[39,7]);
 }},
 {slug:'porch-threshold',name:'Weathered stone porch landing and step',w:48,h:12,x:57,y:112,draw:b=>{
  p(b,'shade',[2,5],[44,5],[47,9],[45,11],[4,11],[0,9]);
  p(b,'stoneD',[5,0],[42,0],[45,6],[44,9],[2,9],[1,6]);p(b,'stone',[5,0],[42,0],[44,5],[3,5]);l(b,'stoneL',[6,0],[41,0]);l(b,'stoneL',[3,5],[43,5]);
  l(b,'stoneD',[13,1],[14,4]);l(b,'stoneD',[30,1],[29,4]);l(b,'stoneD',[20,6],[20,8]);l(b,'stoneD',[36,6],[36,8]);l(b,'stone',[4,7],[18,7]);l(b,'stone',[22,7],[34,7]);l(b,'stone',[37,7],[43,7]);
 }},
]
try{
 const modules=[]
 const allowed=new Set(palette.map(x=>x.slice(1).toLowerCase()))
 for(const d of defs){
  const {asset}=await go('asset.create',{name:d.name,width:d.w,height:d.h,category:'Mature farmstead modules'}),assetId=asset.id,layerId=asset.layers[0].id
  await go('asset.update',{assetId,patch:{tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',tags:['native','modular','farmstead-porch'],description:'Original optional shallow porch detail, no scaled art.'}})
  await go('layer.update',{assetId,layerId,patch:{name:d.name}})
  const b=brush();d.draw(b);await go('workflow.batch',{steps:b.ops.map(o=>({tool:'draw.stroke',args:{assetId,layerId,...o}}))})
  const raw=Buffer.from((await go('render.preview',{assetId})).data,'base64'),im=decode(raw)
  let opaque=0;for(let i=0;i<im.data.length;i+=4){assert.ok(im.data[i+3]===0||im.data[i+3]===255);if(im.data[i+3]){opaque++;assert.ok(allowed.has(im.data.subarray(i,i+3).toString('hex')))}}
  assert.ok(opaque>0)
  await app.call('modular_component.register',{projectId,assetId,definition:{kind:'detail',sockets:[{name:'left',point:[0,0],accepts:['detail']},{name:'right',point:[d.w,0],accepts:['detail']}]},expectedVersion:await version()})
  const archive=await go('editable_asset.export',{assetId});assert.equal((await go('editable_asset.preview',{data:archive.data})).data,raw.toString('base64'))
  await write(d.slug+'.png',raw);await write(d.slug+'.sfasset.zip',Buffer.from(archive.data,'base64'))
  modules.push({...d,draw:undefined,assetId,layerId,opaque,hash:sha(raw),strokes:b.ops})
 }
 const oldOverlays=plain.recipe.overlays.filter(o=>o.sourceAssetId!==proof.modules.find(m=>m.slug==='entrance-shelter').assetId)
 const asPart=slug=>{const m=modules.find(m=>m.slug===slug);return {sourceAssetId:m.assetId,layerIds:[m.layerId],x:m.x,y:m.y}}
 // Land first, then columns, then canopy. Remove the previous small lintel.
 const recipe={...plain.recipe,name:'Ashcroft long farmhouse with timber porch',pivot:[88,122],overlays:[...oldOverlays,asPart('porch-threshold'),asPart('porch-posts'),asPart('porch-roof')]}
 const v=await version(),preview=await app.call('modular_span.preview',{projectId,recipe,expectedVersion:v})
 const raw=Buffer.from(preview.result.data,'base64')
 const expected=bitmap(recipe.width,recipe.height)
 for(const part of preview.result.expandedRecipe.parts){
  const source=await go('render.preview',{assetId:part.sourceAssetId}),im=decode(Buffer.from(source.data,'base64')),anchor=part.sourceAnchor??[0,0]
  blit(expected,im,part.x-anchor[0],part.y-anchor[1])
 }
 assert.deepEqual(decode(raw).data,expected.data)
 const saved=await app.call('modular_span.apply',{projectId,recipe,expectedVersion:v,fingerprint:preview.result.fingerprint});assert.equal(saved.version,v+1)
 const assetId=saved.result.assetId;assert.equal((await go('render.preview',{assetId})).data,preview.result.data)
 const info=(await go('asset.inspect',{assetId})).asset;assert.deepEqual(info.pivot,[88/176,122/128]);assert.deepEqual(info.collision,plain.recipe.collision)
 const arc=await go('editable_asset.export',{assetId}),rev=await go('editable_asset.preview',{data:arc.data});assert.equal(rev.data,preview.result.data)
 const independent=(await app.call('project.create',{name:'Standalone Porch'})).result.id
 const restored=(await app.call('editable_asset.restore',{projectId:independent,data:arc.data,fingerprint:rev.fingerprint,expectedVersion:(await app.call('workspace.inspect',{projectId:independent})).version})).result
 assert.equal((await app.call('render.preview',{projectId:independent,assetId:restored.assetId})).result.data,preview.result.data)
 await go('history.undo');assert.ok(!(await go('workspace.inspect')).assets.some(a=>a.id===assetId));await go('history.redo');assert.equal((await go('render.preview',{assetId})).data,preview.result.data)
 const previous=await readFile(join(base,'farmstead-1.png'));assert.equal(sha(previous),plain.hash);assert.equal((await go('render.preview',{assetId:plain.assetId})).data,previous.toString('base64'))
 const board=bitmap(384,128);blit(board,decode(previous),8,0);blit(board,decode(raw),200,0)
 await write('porch-native-ab.png',png(board));await write('porch-3x-ab.png',png(resize(board,board.w*3,board.h*3)));await write('farmstead-porch.png',raw);await write('farmstead-porch.sfasset.zip',Buffer.from(arc.data,'base64'))
 const portable=await go('project.export_file');await write('farmstead-porch.spriteforge',Buffer.from(portable.data,'base64'))
 const reopened=(await app.call('project.import_file',{data:portable.data})).result.id;assert.equal((await app.call('render.preview',{projectId:reopened,assetId})).result.data,preview.result.data)
 const collision=recipe.collision,footprints=[];for(let x=collision.x;x<collision.x+collision.width;){const width=Math.min(64,collision.x+collision.width-x);footprints.push({dx:x+width/2-88,dy:collision.y+collision.height/2-122,width,height:collision.height});x+=width}
 const threshold=[81,122]
 await write('porch-proof.json',JSON.stringify({actualSpan:true,sourcePlainHash:plain.hash,modules,variant:{assetId,recipe,metrics:preview.result.metrics,hash:sha(raw),threshold,footprints},limitations:'Porch is a static graphic extension. The original rectangular wall collision remains unchanged; columns do not add individual collision nor actor occlusion.'},null,2))
 console.log('Porch native A/B, source unchanged, atomic apply Undo/Redo, archive/portable reopen passed')
}finally{app.close()}
