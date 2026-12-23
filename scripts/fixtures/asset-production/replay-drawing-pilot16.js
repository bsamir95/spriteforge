import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png,resize,color} from '../../../core/raster.js'

// Original artist-authored native pixel operations on transparent canvases.
// These are example drawings, not generator subjects, image imports or image AI.
const out=resolve(process.argv[2]??'sample/asset-production-pro/pilot16-drawing'); await mkdir(out,{recursive:true})
const app=studio({database:':memory:'})
const projectId=(await app.call('project.create',{name:'Original drawing study'})).result.id
const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
const C={ink:'#37363a',deep:'#573a35',rust:'#79483e',red:'#a75a42',terra:'#c77950',light:'#de9c63',gold:'#efd099',glint:'#f7e5b5',woodD:'#5b4736',wood:'#88704c',woodL:'#b49a67',woodH:'#d5b983',greenD:'#344d43',green:'#4d6d4b',leaf:'#719253',leafL:'#a0b66d',linenD:'#54505c',linen:'#897889',linenL:'#b69a98',linenH:'#d8bdb0',ironD:'#4e5159',iron:'#737b7e',ironL:'#a6b2a6',shade:'#50654d',ground:'#788b60'}
const palette=Object.values(C),records=[]
const W=(filename,bytes)=>writeFile(join(out,filename),bytes)
const hash=(bytes)=>createHash('sha256').update(bytes).digest('hex')
const shapes=[
 {slug:'copper-watering-can',name:'Copper watering can',w:48,h:40,anchor:[25,35],layers:[
  ['Contact shadow',b=>b.p('shade',[[11,33],[19,31],[31,31],[40,34],[37,36],[18,37],[10,35]])],
  ['Curved handle',b=>{
   b.path('deep',[
    {start:[26,13],closed:true,segments:[{kind:'cubic',control1:[26,2],control2:[40,0],to:[42,9]},{kind:'cubic',control1:[45,17],control2:[38,29],to:[30,28]},{kind:'line',to:[26,13]}]},
    {start:[30,14],closed:true,segments:[{kind:'cubic',control1:[31,6],control2:[37,6],to:[38,11]},{kind:'cubic',control1:[39,16],control2:[35,24],to:[31,23]},{kind:'line',to:[30,14]}]}
   ])
   b.l('red',[29,9],[32,6],[36,5],[39,7],[40,11]);b.l('terra',[32,6],[35,5],[37,6]);b.l('rust',[40,14],[39,19],[36,23])
  }],
  ['Spout',b=>{
   b.p('deep',[[15,23],[10,19],[7,12],[5,10],[2,11],[3,15],[6,17],[10,26],[15,29],[19,27]])
   b.p('red',[[4,14],[6,13],[10,20],[16,25],[14,27],[11,25],[8,20]])
   b.l('light',[6,15],[9,19],[13,23]);b.p('ink',[[2,9],[6,7],[10,10],[10,12],[6,15],[2,13]])
   b.p('terra',[[3,10],[6,9],[8,10],[7,12],[4,13],[3,12]]);b.l('gold',[4,10],[6,10]);b.l('deep',[7,11],[8,12])
  }],
  ['Copper vessel',b=>{
   b.p('deep',[[18,13],[29,12],[35,16],[38,23],[37,29],[33,34],[19,35],[13,31],[11,26],[12,19]])
   b.p('red',[[18,15],[29,14],[34,18],[36,24],[35,29],[31,32],[20,33],[15,30],[13,25],[14,20]])
   b.p('terra',[[17,17],[22,16],[28,17],[30,21],[30,27],[27,30],[21,31],[16,28],[15,24],[16,20]])
   b.l('light',[17,20],[16,23],[17,27],[19,29]);b.l('gold',[19,18],[17,21],[17,24]);b.l('rust',[35,23],[34,29],[30,32],[22,33]);b.l('light',[19,32],[25,32]);b.l('glint',[18,21],[18,23]);
   b.p('deep',[[17,14],[19,10],[28,9],[33,11],[34,14],[30,17],[22,18],[17,16]])
   b.p('terra',[[18,13],[21,11],[28,10],[32,12],[32,14],[28,16],[21,16],[18,15]])
   b.p('deep',[[20,13],[23,12],[28,12],[30,13],[29,14],[25,15],[22,14]])
   b.l('rust',[22,13],[25,13],[28,13]);b.l('gold',[20,15],[23,16],[28,15]);b.l('light',[25,16],[29,15],[31,14]);
   b.l('gold',[18,13],[20,12],[24,11]);b.l('light',[29,15],[31,14]);b.l('rust',[22,16],[27,16])
  }],
  ['Controlled light',b=>{b.shade(['deep','rust','red','terra','light','gold'],1,[[17,25],[18,27],[21,29]],3);b.shade(['deep','rust','red','terra','light','gold'],-1,[[31,19],[34,22],[34,26]],3)}]
 ]},
 {slug:'linen-trader-banner',name:'Linen trader banner',w:44,h:54,anchor:[19,48],layers:[
  ['Contact shadow',b=>b.p('shade',[[12,47],[18,45],[28,47],[31,49],[24,51],[12,50],[8,49]])],
  ['Timber frame',b=>{
   b.p('ink',[[14,8],[17,5],[21,7],[21,45],[19,49],[15,48],[14,45]])
   b.p('wood',[[15,10],[18,8],[19,45],[17,47],[15,45]]);b.l('woodL',[16,10],[16,44]);b.l('woodD',[19,16],[19,35]);b.l('woodH',[16,11],[16,18]);
   b.p('deep',[[5,6],[7,4],[36,4],[39,6],[38,9],[7,9],[5,8]])
   b.l('wood',[7,7],[37,7]);b.l('woodL',[7,5],[35,5]);b.l('woodH',[9,5],[15,5]);b.r('woodD',15,43,20,45);b.l('woodL',[15,43],[19,43]);
  }],
  ['Hanging cloth',b=>{
   b.p('linenD',[[10,10],[16,11],[22,10],[30,11],[34,10],[34,22],[32,31],[34,37],[27,38],[21,44],[16,39],[9,40],[10,30],[8,20]])
   b.p('linen',[[11,12],[16,13],[22,12],[30,13],[32,12],[32,23],[30,31],[32,35],[27,36],[21,41],[16,37],[11,38],[12,30],[10,20]])
   b.p('linenL',[[12,13],[16,14],[15,21],[15,28],[17,34],[15,35],[13,33],[13,26],[11,19]])
   b.p('linenL',[[20,13],[25,13],[26,17],[25,22],[24,27],[26,31],[24,36],[21,39],[19,35],[20,29],[19,23]])
   b.l('linenH',[12,14],[13,19],[14,21]);b.l('linenH',[20,15],[21,21],[21,26]);b.l('linenD',[29,14],[29,22],[28,28]);
   b.l('linenD',[12,35],[16,35],[21,40],[26,35],[30,34]);b.l('linenL',[13,36],[16,36],[21,41],[26,36],[30,35]);
   // Simple trade emblem in warm thread: spade-shaped leaf with central vein.
   b.p('greenD',[[21,19],[24,20],[27,24],[24,28],[21,30],[18,27],[17,23]])
   b.p('leaf',[[21,20],[23,21],[25,24],[22,28],[19,26],[18,23]]);b.l('leafL',[20,22],[21,25],[21,28]);b.l('green',[21,26],[24,24]);
   for(const x of [12,28]){b.r('woodD',x,8,x+1,12);b.l('woodH',[x,8],[x,10])}
  }],
  ['Controlled fold light',b=>{b.shade(['linenD','linen','linenL','linenH'],1,[[13,16],[14,22],[14,29]],2);b.shade(['linenD','linen','linenL','linenH'],-1,[[29,20],[28,26],[29,33]],2)}]
 ]}
]
const brush=()=>{const ops=[];return {ops,p:(c,points)=>ops.push({kind:'polygon',filled:true,color:C[c],points}),r:(c,x,y,u,v)=>ops.push({kind:'rectangle',filled:true,color:C[c],points:[[x,y],[u,v]]}),l:(c,...points)=>ops.push({kind:'pencil',color:C[c],points}),path:(c,contours)=>ops.push({tool:'draw.native_path',fill:C[c],contours}),shade:(ramp,step,points,size)=>ops.push({kind:'pencil',color:C[ramp[0]],points,size,round:true,inkMode:'shade-ramp',shadeRamp:ramp.map(c=>C[c]),shadeStep:step})}}
try {
 await go('style.update',{patch:{name:'Warm handmade village',palette,locked:true,tileSize:32,pixelScale:1,worldScale:1,perspective:'Three-quarter',lighting:'Upper left light'}})
 for(const d of shapes){
  const {asset}=await go('asset.create',{name:d.name,width:d.w,height:d.h,category:'Blank canvas studies'}),assetId=asset.id
  const pivot=[d.anchor[0]/d.w,d.anchor[1]/d.h];await go('asset.update',{assetId,patch:{anchor:pivot,pivot,pixelScale:1,worldScale:1,tileSize:32,tags:['native','original','drawing']}})
  // Shading is done on the underlying selected paint layer, not a new empty layer.
  let previousLayerId;const operations=[];let base;
  for(const [i,[name,draw]] of d.layers.entries()){
   const b=brush();draw(b);const isInk=name.startsWith('Controlled');if(isInk){base=(await go('render.preview',{assetId})).data;await W(`${d.slug}-before.png`,Buffer.from(base,'base64'))}
   const layerId=isInk?previousLayerId:i?(await go('layer.create',{assetId,name})).layerId:asset.layers[0].id
   if(!i)await go('layer.update',{assetId,layerId,patch:{name}})
   let strokes=[];const flush=async()=>{if(strokes.length){await go('workflow.batch',{steps:strokes.map(o=>({tool:'draw.stroke',args:{assetId,layerId,...o}}))});strokes=[]}}
   for(const o of b.ops){if(o.tool==='draw.native_path'){await flush();const {tool,...recipe}=o,args={assetId,layerId,...recipe};const preview=await go('draw.native_path_preview',args);await go(tool,{...args,fingerprint:preview.fingerprint});assert.equal((await go('render.preview',{assetId})).data,preview.data)}else strokes.push(o)}await flush();operations.push({name,strokes:b.ops});previousLayerId=layerId
  }
  const data=(await go('render.preview',{assetId})).data,bytes=Buffer.from(data,'base64'),im=decode(bytes)
  const before=decode(Buffer.from(base,'base64'));let changed=0;for(let i=0;i<im.data.length;i+=4){assert.equal(im.data[i+3],before.data[i+3]);if(im.data.readUInt32BE(i)!==before.data.readUInt32BE(i))changed++;if(im.data[i+3])assert.ok(palette.some(v=>v.slice(1)===im.data.subarray(i,i+3).toString('hex')))}assert.ok(changed>0)
  const arc=await go('editable_asset.export',{assetId});assert.equal((await go('editable_asset.preview',{data:arc.data})).data,data)
  const pid=(await app.call('project.create',{name:'Restore '+d.slug})).result.id,restored=(await app.call('editable_asset.restore',{projectId:pid,data:arc.data,fingerprint:(await app.call('editable_asset.preview',{projectId:pid,data:arc.data})).result.fingerprint,expectedVersion:(await app.call('workspace.inspect',{projectId:pid})).version})).result
  assert.equal((await app.call('render.preview',{projectId:pid,assetId:restored.assetId})).result.data,data)
  await W(d.slug+'.png',bytes);await W(d.slug+'.sfasset.zip',Buffer.from(arc.data,'base64'))
  records.push({slug:d.slug,assetId,pivot,hash:hash(bytes),nativeSize:[im.w,im.h],changedByShade:changed,archiveExact:true,operations})
 }
 const sheet=bitmap(120,64),compare=bitmap(240,64);for(const b of [sheet,compare])b.data.fill(Buffer.from(color(C.ground)))
 for(const [i,r] of records.entries()){
  const a=decode(Buffer.from((await go('render.preview',{assetId:r.assetId})).data,'base64'))
  const x=i*60+Math.floor((60-a.w)/2),y=58-a.h;blit(sheet,a,x,y);blit(compare,a,x+120,y);
  const {readFile}=await import('node:fs/promises');blit(compare,decode(await readFile(join(out,r.slug+'-before.png'))),x,y)
 }
 await W('native-drawing-board.png',png(sheet));await W('native-drawing-board-3x.png',png(resize(sheet,sheet.w*3,sheet.h*3)));await W('ink-before-after-3x.png',png(resize(compare,compare.w*3,compare.h*3)))
 await W('drawing-studies.spriteforge',Buffer.from((await go('project.export_file')).data,'base64'))
 await W('proof.json',JSON.stringify({source:'Blank canvas; all operations through SpriteForge SDK native editing tools',records},null,2))
 console.log(records.map(({operations,...r})=>r))
} finally{app.close()}
