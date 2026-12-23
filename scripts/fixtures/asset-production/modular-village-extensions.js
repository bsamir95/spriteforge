import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png,resize} from '../../../core/raster.js'
const src=resolve(process.argv[2]??'sample/asset-production-pro/pilot13-buildings'),out=resolve(process.argv[3]??'sample/asset-production-pro/pilot13-buildings-extended');await mkdir(out,{recursive:true})
const manifest=JSON.parse(await readFile(join(src,'module-proof.json'),'utf8')),app=studio({database:':memory:'})
const sourceBytes=await readFile(join(src,'building-modules.spriteforge')),projectId=(await app.call('project.import_file',{data:sourceBytes.toString('base64')})).result.id
const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
const C={outline:'#433D37',deep:'#51463A',shadow:'#53664C',ground:'#68845A',stoneD:'#7D7C6B',stone:'#9A9180',stoneL:'#B1A18B',plasterD:'#AA8A6B',plaster:'#D3B58A',plasterL:'#E5CCA1',woodDD:'#654937',woodD:'#805B40',wood:'#A5754B',woodL:'#C38F5C',woodH:'#D7AA70',rustDD:'#704638',rustD:'#98523F',rust:'#B6664A',rustL:'#CD8057',rustH:'#DE9866',tealD:'#435C58',teal:'#577B70',tealL:'#799185',tealH:'#91AC96',glassD:'#344C4E',glass:'#567D84',glassL:'#90B8B0',cream:'#F0D9AD',brass:'#D4AD6A',clothD:'#807C53',cloth:'#AEAC72',clothL:'#D4C994'}
const p=(b,c,...points)=>b.p(c,points),r=(b,c,x,y,w,h)=>b.p(c,[[x,y],[x+w-1,y],[x+w-1,y+h-1],[x,y+h-1]]),l=(b,c,...points)=>b.l(c,...points)
const defs=[
 {slug:'annex-shadow',name:'Annex compact ground shade',w:64,h:84,draw:b=>p(b,'shadow',[4,73],[53,70],[59,65],[61,72],[57,77],[49,80],[4,80],[2,78])},
 {slug:'annex-wall',name:'Farmhouse annex wall and sill',w:64,h:84,draw:b=>{
  p(b,'outline',[3,35],[52,35],[59,28],[59,70],[52,77],[3,77]);r(b,'plaster',4,36,48,39);p(b,'plasterD',[51,36],[58,29],[58,70],[51,76]);
  r(b,'plasterD',4,36,48,5);l(b,'plasterL',[7,42],[49,42]);r(b,'woodD',4,36,3,39);r(b,'woodD',49,36,3,39);l(b,'woodL',[50,44],[50,71]);
  r(b,'stoneD',4,73,48,4);for(let x=7;x<50;x+=12){r(b,'stone',x,73,9,2);l(b,'stoneL',[x+1,73],[x+4,73])}
  p(b,'stoneD',[52,73],[58,66],[58,70],[52,77]);l(b,'plaster',[54,50],[57,47]);l(b,'plaster',[54,60],[57,57])
 }},
 {slug:'annex-window',name:'Annex side shutter window',w:25,h:34,draw:b=>{
  r(b,'outline',2,3,20,25);r(b,'woodD',3,4,18,23);r(b,'glassD',7,7,10,16);r(b,'glass',8,8,8,13);l(b,'glassL',[8,9],[14,9]);l(b,'glassL',[8,9],[8,14]);l(b,'woodDD',[11,7],[11,22]);l(b,'woodDD',[7,14],[16,14]);r(b,'woodL',1,26,22,3);l(b,'woodH',[3,26],[20,26])
 }},
 {slug:'annex-roof',name:'Farmhouse lower tile roof',w:64,h:84,draw:b=>{
  p(b,'outline',[1,36],[16,12],[46,12],[62,27],[54,40],[2,40]);p(b,'rust',[3,35],[17,13],[46,13],[54,36]);p(b,'rustD',[46,13],[61,27],[54,36]);p(b,'rustL',[15,16],[45,16],[48,23],[10,23]);
  for(const [i,[x,y,end]] of [[12,22,48],[8,29,51],[4,35,53]].entries()){l(b,'rustDD',[x,y],[end,y]);l(b,'rustL',[x+2,y+1],[end-2,y+1]);for(let u=x+7+i*2;u<end-2;u+=12)l(b,'rustD',[u,y-4],[u-2,y-1])}
  p(b,'rustDD',[1,36],[54,36],[62,27],[62,30],[55,40],[2,40]);l(b,'rustH',[3,36],[53,36]);l(b,'rustL',[55,36],[60,29])
 }},
 {slug:'stable-shadow',name:'Stable broad contact shade',w:160,h:112,draw:b=>p(b,'shadow',[14,91],[132,91],[147,78],[151,84],[151,91],[141,99],[130,102],[14,102],[9,99])},
 {slug:'stable-frame',name:'Stable rear timber shell and floor',w:160,h:112,draw:b=>{
  p(b,'outline',[13,43],[132,48],[146,40],[146,81],[133,96],[13,96]);r(b,'woodD',14,44,118,49);p(b,'woodDD',[132,49],[145,41],[145,81],[132,95]);
  r(b,'wood',17,47,111,17);for(let x=22;x<129;x+=10)l(b,'woodD',[x,48],[x,63]);r(b,'woodDD',16,63,114,4);
  r(b,'plasterD',14,81,118,12);r(b,'plaster',14,86,118,7);for(let x=18;x<128;x+=13){l(b,'plasterD',[x,89],[x+6,89]);l(b,'plasterL',[x+2,88],[x+4,88])}
  p(b,'woodD',[133,50],[143,43],[143,77],[133,87]);for(let k=0;k<3;k++){const x=135+k*3;l(b,'woodDD',[x,54-k*2],[x,84-k*3]);l(b,'wood',[x+1,55-k*2],[x+1,71-k*3])}
  r(b,'stoneD',14,91,118,4);l(b,'stoneL',[16,91],[129,91]);p(b,'stoneD',[132,91],[145,78],[145,81],[132,95]);
 }},
 {slug:'stall-open',name:'Open shaded stall aperture',w:40,h:44,draw:b=>{
  r(b,'deep',2,2,36,33);r(b,'woodDD',3,4,34,29);r(b,'deep',4,5,32,22);r(b,'woodD',5,5,30,3);l(b,'woodDD',[9,9],[9,25]);l(b,'woodDD',[28,9],[28,25]);
  r(b,'plasterD',3,32,34,6);r(b,'plaster',3,37,34,4);l(b,'woodD',[6,30],[32,30]);l(b,'woodDD',[5,35],[17,35]);l(b,'plasterD',[17,38],[27,38]);l(b,'plasterL',[5,39],[35,39])
 }},
 {slug:'stall-hay',name:'Hay-stored stall aperture',w:40,h:44,draw:b=>{
  r(b,'deep',2,2,36,33);r(b,'woodDD',3,4,34,29);r(b,'deep',4,5,32,22);r(b,'woodD',5,5,30,3);r(b,'plasterD',3,32,34,6);r(b,'plaster',3,37,34,4);
  p(b,'woodD',[7,18],[19,16],[32,19],[35,32],[29,37],[8,36],[5,30]);p(b,'brass',[8,19],[19,18],[31,21],[33,31],[28,35],[8,34]);p(b,'cloth',[8,28],[18,26],[32,29],[32,32],[27,35],[9,34]);l(b,'clothL',[9,20],[18,20],[25,22]);l(b,'woodL',[10,22],[10,33]);l(b,'woodL',[28,23],[28,33]);l(b,'woodD',[19,18],[19,33]);l(b,'woodL',[17,20],[17,33])
 }},
 {slug:'stable-post',name:'Reusable stall timber post',w:12,h:50,draw:b=>{
  r(b,'outline',2,2,8,43);r(b,'wood',3,3,6,40);r(b,'woodL',3,4,2,36);r(b,'woodD',7,5,2,36);r(b,'woodDD',2,2,8,5);l(b,'woodH',[3,4],[7,4]);r(b,'stoneD',1,43,10,4);l(b,'stoneL',[2,43],[8,43])
 }},
 {slug:'stable-roof',name:'Low wide stable shelter roof',w:160,h:112,draw:b=>{
  p(b,'outline',[7,49],[20,22],[112,16],[151,40],[135,55],[9,55]);p(b,'teal',[9,49],[21,23],[112,17],[135,51]);p(b,'tealD',[112,17],[150,40],[135,51]);p(b,'tealL',[19,29],[23,23],[111,18],[117,27],[17,34]);
  for(const [i,[x,y,end]] of [[17,32,119],[14,39,124],[10,47,131]].entries()){l(b,'tealD',[x,y],[end,y-2]);l(b,'tealL',[x+2,y+1],[end-2,y-1]);for(let u=x+9+(i%2)*7;u<end-4;u+=15){l(b,'tealD',[u,y-5],[u-2,y-2]);l(b,'tealH',[u+1,y-4],[u+1,y-3])}}
  l(b,'tealH',[21,23],[111,17]);for(const [x,y] of [[120,25],[129,32],[140,38]])l(b,'deep',[x,y],[x+8,y+5]);
  p(b,'tealD',[7,49],[135,51],[151,40],[149,45],[136,56],[8,55]);l(b,'tealH',[10,50],[134,52]);l(b,'tealL',[136,51],[148,42])
 }},
 {slug:'mill-shaft',name:'Watermill shaft and timber brace',w:62,h:72,draw:b=>{
  p(b,'outline',[1,26],[24,35],[24,46],[2,37]);p(b,'woodD',[2,27],[22,35],[22,43],[2,36]);l(b,'woodL',[3,28],[20,35]);
  p(b,'woodDD',[4,46],[11,43],[27,62],[23,67]);l(b,'woodL',[7,46],[24,65])
 }},
 {slug:'mill-wheel',name:'Static native paddle waterwheel',w:68,h:72,draw:b=>{
  // Discrete wheel geometry: 16 authored ring segments, back rim, individual
  // paddles and 8 spokes, all native polygons, no resampling and no animation.
  const N=16,cx=31,cy=35,pt=(i,rx,ry,dx=0,dy=0)=>[Math.round(cx+Math.cos(i*Math.PI*2/N)*rx*.82+dx),Math.round(cy+Math.sin(i*Math.PI*2/N)*ry+dy)]
  for(let i=0;i<N;i++)p(b,'woodDD',pt(i,25,29,4,-2),pt(i+1,25,29,4,-2),pt(i+1,20,24,4,-2),pt(i,20,24,4,-2));
  for(let i=0;i<N;i+=2){const a=pt(i,24,28,3,-2),d=pt(i,28,32,3,-2),a2=pt(i+1,24,28,3,-2),d2=pt(i+1,28,32,3,-2);p(b,'woodD',a,d,d2,a2)}
  for(let i=0;i<N;i+=2){const a=pt(i,20,24),u=pt(i+1,20,24);p(b,'woodDD',[cx-2,cy-2],a,u,[cx+2,cy+2]);l(b,'woodL',[cx,cy],a)}
  for(let i=0;i<N;i++){
   const col=i>=9&&i<=13?'woodL':i>=5&&i<=8?'woodD':'wood'
   p(b,'outline',pt(i,26,30),pt(i+1,26,30),pt(i+1,19,23),pt(i,19,23));
   p(b,col,pt(i,25,29),pt(i+1,25,29),pt(i+1,20,24),pt(i,20,24));
   if(i>=8&&i<=13)l(b,'woodH',pt(i,24,28),pt(i+1,24,28))
  }
  p(b,'outline',[23,31],[27,27],[33,27],[38,31],[38,39],[33,43],[27,43],[23,39]);p(b,'stoneD',[25,32],[28,29],[33,29],[36,32],[36,38],[32,41],[28,41],[25,38]);r(b,'stoneL',28,31,5,3);r(b,'deep',30,34,4,4)
 }}
]
const brush=()=>{const ops=[];return {ops,p:(c,points)=>ops.push({kind:'polygon',filled:true,color:C[c],points}),l:(c,...points)=>ops.push({kind:'pencil',color:C[c],points})}}
const sha=b=>createHash('sha256').update(b).digest('hex'),write=(n,d)=>writeFile(join(out,n),d),rows=[],bySlug=new Map()
try{
 for(const row of manifest.modules){const result=await go('render.preview',{assetId:row.assetId});bySlug.set(row.slug,{assetId:row.assetId,layerIds:row.layers.map(l=>l.layerId),im:decode(Buffer.from(result.data,'base64'))})}
 for(const d of defs){
  const {asset}=await go('asset.create',{name:d.name,width:d.w,height:d.h,category:'Native building extensions'}),assetId=asset.id,layerId=asset.layers[0].id
  await go('asset.update',{assetId,patch:{tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',tags:['native','modular','building'],description:'Independent original modular native component. No scaling.'}})
  await go('layer.update',{assetId,layerId,patch:{name:d.name}})
  const b=brush();d.draw(b);for(let k=0;k<b.ops.length;k+=50)await go('workflow.batch',{steps:b.ops.slice(k,k+50).map(o=>({tool:'draw.stroke',args:{assetId,layerId,...o}}))})
  const {data}=await go('render.preview',{assetId}),raw=Buffer.from(data,'base64'),im=decode(raw),colors=new Set(manifest.palette.map(c=>c.slice(1).toLowerCase()))
  let opaque=0;for(let i=0;i<im.data.length;i+=4){assert.ok(im.data[i+3]===0||im.data[i+3]===255);if(im.data[i+3]){opaque++;assert.ok(colors.has(im.data.subarray(i,i+3).toString('hex')))}}
  assert.ok(opaque>10);for(let x=0;x<im.w;x++)assert.equal(im.data[x*4+3],0,'top border')
  for(let x=0;x<im.w;x++)assert.equal(im.data[((im.h-1)*im.w+x)*4+3],0,'bottom border')
  for(let y=0;y<im.h;y++){assert.equal(im.data[(y*im.w)*4+3],0,'left border');assert.equal(im.data[(y*im.w+im.w-1)*4+3],0,'right border')}
  const archive=await go('editable_asset.export',{assetId});assert.equal((await go('editable_asset.preview',{data:archive.data})).data,data)
  await write(d.slug+'.png',raw);await write(d.slug+'.sfasset.zip',Buffer.from(archive.data,'base64'))
  bySlug.set(d.slug,{assetId,layerIds:[layerId],im});rows.push({slug:d.slug,name:d.name,assetId,layerId,w:d.w,h:d.h,strokes:b.ops,opaque,hash:sha(raw)})
 }
 const P=(slug,x=0,y=0)=>({slug,x,y}),builds=[
  {name:'Hawthorn farmhouse',w:168,h:120,pivot:[80,104],threshold:[58,98],collision:{x:20,y:68,width:136,height:28},parts:[P('annex-shadow',96,22),P('ground-shadow',0,4),P('annex-wall',96,22),P('annex-window',124,66),P('annex-roof',96,22),P('wall-plaster',0,4),P('door-cottage',0,4),P('windows-paired',0,4),P('roof-gable',0,4),P('chimney-detail',0,4)]},
  {name:'Hawthorn stable',w:160,h:112,pivot:[80,100],threshold:[75,94],collision:{x:14,y:48,width:130,height:30},parts:[P('stable-shadow'),P('stable-frame'),P('stall-open',14,51),P('stall-hay',54,51),P('stall-open',94,51),P('stable-post',13,48),P('stable-post',52,48),P('stable-post',92,48),P('stable-post',126,48),P('stable-roof')]},
  {name:'Hawthorn watermill',w:168,h:112,pivot:[80,100],threshold:[58,94],collision:{x:20,y:66,width:136,height:28},parts:[P('ground-shadow'),P('wall-plaster'),P('door-cottage'),P('windows-paired'),P('roof-hipped'),P('mill-shaft',97,32),P('mill-wheel',103,32)]}
 ]
 const sourceProject=await go('project.export_file');await write('extended-modules.spriteforge',Buffer.from(sourceProject.data,'base64'))
 const board=bitmap(168*3,120)
 for(const [i,b] of builds.entries()){
  const expected=bitmap(b.w,b.h);for(const p of b.parts)blit(expected,bySlug.get(p.slug).im,p.x,p.y)
  b.recipe={name:b.name,width:b.w,height:b.h,category:'Village buildings',pivot:b.pivot,collision:b.collision,parts:b.parts.map(p=>{const a=bySlug.get(p.slug);return {sourceAssetId:a.assetId,layerIds:a.layerIds,x:p.x,y:p.y}})}
  const expectedVersion=(await app.call('workspace.inspect',{projectId})).version,preview=await app.call('modular_assembly.preview',{projectId,recipe:b.recipe,expectedVersion})
  assert.deepEqual(decode(Buffer.from(preview.result.data,'base64')).data,expected.data)
  const saved=await app.call('modular_assembly.apply',{projectId,recipe:b.recipe,expectedVersion,fingerprint:preview.result.fingerprint});assert.equal(saved.version,expectedVersion+1);b.assetId=saved.result.assetId;b.hash=sha(Buffer.from(preview.result.data,'base64'));b.metrics=preview.result.metrics
  assert.equal((await go('render.preview',{assetId:b.assetId})).data,preview.result.data)
  const info=(await go('asset.inspect',{assetId:b.assetId})).asset;assert.equal(info.layers.length,b.parts.length);assert.deepEqual(info.collision,b.collision)
  const archive=await go('editable_asset.export',{assetId:b.assetId}),review=await go('editable_asset.preview',{data:archive.data});assert.equal(review.data,preview.result.data)
  const independent=(await app.call('project.create',{name:'Standalone '+b.name})).result.id,restored=(await app.call('editable_asset.restore',{projectId:independent,data:archive.data,fingerprint:review.fingerprint,expectedVersion:(await app.call('workspace.inspect',{projectId:independent})).version})).result
  assert.equal((await app.call('render.preview',{projectId:independent,assetId:restored.assetId})).result.data,preview.result.data)
  await write('composition-'+(i+3)+'.png',Buffer.from(preview.result.data,'base64'));await write('composition-'+(i+3)+'.sfasset.zip',Buffer.from(archive.data,'base64'));blit(board,expected,168*i+Math.floor((168-b.w)/2),120-b.h)
  await go('history.undo');assert.ok(!(await go('workspace.inspect')).assets.some(a=>a.id===b.assetId));await go('history.redo');assert.equal((await go('render.preview',{assetId:b.assetId})).data,preview.result.data)
 }
 await write('extensions-native.png',png(board));await write('extensions-3x.png',png(resize(board,board.w*3,board.h*3)))
 const portable=await go('project.export_file');await write('extended-modules-with-compositions.spriteforge',Buffer.from(portable.data,'base64'));const restored=(await app.call('project.import_file',{data:portable.data})).result.id
 for(const b of builds){const data=(await app.call('render.preview',{projectId:restored,assetId:b.assetId})).result.data;assert.equal(sha(Buffer.from(data,'base64')),b.hash)}
 assert.deepEqual(await readFile(join(src,'building-modules.spriteforge')),sourceBytes)
 await write('extension-proof.json',JSON.stringify({source:'pilot13-buildings/building-modules.spriteforge',palette:manifest.palette,modules:rows,builds,portableRestoreExact:true,sourceUnchanged:true},null,2))
 console.log('3 structurally different native buildings: '+builds.map(b=>b.name+' '+b.w+'x'+b.h+' '+b.parts.length+' parts').join('; '))
}finally{app.close()}
