import assert from 'node:assert/strict'
import {mkdir,writeFile,readFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png,resize} from '../../../core/raster.js'
const out=resolve(process.argv[2]??'sample/asset-production-pro/pilot13-buildings');await mkdir(out,{recursive:true})
const app=studio({database:':memory:'}),projectId=(await app.call('project.create',{name:'Hawthorn village building modules'})).result.id
const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
const C={outline:'#433D37',deep:'#51463A',shadow:'#53664C',ground:'#68845A',stoneD:'#7D7C6B',stone:'#9A9180',stoneL:'#B1A18B',plasterD:'#AA8A6B',plaster:'#D3B58A',plasterL:'#E5CCA1',woodDD:'#654937',woodD:'#805B40',wood:'#A5754B',woodL:'#C38F5C',woodH:'#D7AA70',rustDD:'#704638',rustD:'#98523F',rust:'#B6664A',rustL:'#CD8057',rustH:'#DE9866',tealD:'#435C58',teal:'#577B70',tealL:'#799185',tealH:'#91AC96',glassD:'#344C4E',glass:'#567D84',glassL:'#90B8B0',cream:'#F0D9AD',brass:'#D4AD6A',clothD:'#807C53',cloth:'#AEAC72',clothL:'#D4C994'}
const palette=Object.values(C),W=128,H=112,foot=[64,100]
const p=(b,c,...points)=>b.p(c,points),r=(b,c,x,y,w,h)=>b.p(c,[[x,y],[x+w-1,y],[x+w-1,y+h-1],[x,y+h-1]]),l=(b,c,...points)=>b.l(c,...points)
const front=[[18,48],[99,48],[99,95],[18,95]],side=[[99,48],[113,35],[113,82],[99,95]]
const defs=[
 {slug:'ground-shadow',name:'Native contact shade',layers:[['Shadow',b=>{p(b,'shadow',[17,93],[98,92],[114,81],[117,84],[118,90],[108,98],[95,101],[19,101],[13,99]);l(b,'ground',[15,99],[21,101]);l(b,'ground',[101,100],[108,97])}]]},
 {slug:'wall-plaster',name:'Warm plaster wall shell',layers:[['Wall and foundation',b=>{
 p(b,'outline',[17,47],[99,47],[114,34],[114,83],[100,97],[17,97]);p(b,'plaster',...front);p(b,'plasterD',...side)
 r(b,'plasterL',20,50,76,5);r(b,'plasterD',20,50,76,8);l(b,'plasterL',[23,58],[94,58]);r(b,'plasterD',19,54,3,39);r(b,'woodD',17,49,4,46);r(b,'wood',18,51,2,40);r(b,'woodD',97,48,3,48)
 p(b,'woodD',[99,48],[113,35],[113,39],[99,53]);p(b,'woodDD',[109,42],[113,38],[113,82],[109,85]);l(b,'woodL',[110,43],[110,81])
 r(b,'stoneD',18,91,81,5);p(b,'stoneD',[99,91],[113,78],[113,82],[99,95]);r(b,'stone',21,91,74,2);for(let x=25;x<98;x+=15){l(b,'stoneD',[x,91],[x,93]);l(b,'stoneL',[x+1,91],[x+5,91])}
 // broken plaster marks and hand-hewn timbers, not blanket noise
 for(const [x,y] of [[33,61],[74,69],[45,82],[87,58],[27,77]]){l(b,'plasterD',[x,y],[x+3,y]);l(b,'plasterL',[x+1,y-1],[x+4,y-1])}
 p(b,'plasterL',[24,61],[33,61],[35,62],[30,63],[24,63]);p(b,'plasterD',[89,86],[95,86],[95,90],[91,89]);l(b,'plasterL',[90,85],[94,85]);
 l(b,'plaster',[104,63],[108,59]);l(b,'plaster',[102,73],[106,69]);l(b,'plaster',[104,48],[107,45]);
 }]]},
 {slug:'wall-timber',name:'Aged timber wall shell',layers:[['Wall and footing',b=>{
 p(b,'outline',[17,47],[99,47],[114,34],[114,83],[100,97],[17,97]);p(b,'wood',...front);p(b,'woodD',...side)
 for(let x=23;x<98;x+=9){l(b,'woodD',[x,51],[x,90]);l(b,'woodL',[x+1,53],[x+1,67]);l(b,'woodL',[x+1,74],[x+1,87])}
 for(const [x,y] of [[28,65],[47,76],[71,58],[90,77],[39,88]]){l(b,'woodDD',[x,y],[x+2,y+2],[x,y+4]);l(b,'woodL',[x+1,y+2],[x+1,y+3])}
 for(let k=0;k<3;k++){const x=103+k*4;l(b,'woodDD',[x,46-k*4],[x,90-k*4]);l(b,'wood',[x+1,50-k*4],[x+1,67-k*4])}
 r(b,'woodDD',19,49,78,4);l(b,'woodL',[22,54],[93,54]);r(b,'woodDD',18,49,5,43);r(b,'woodL',19,54,2,32);r(b,'woodDD',95,48,5,44);r(b,'woodD',96,53,2,32)
 r(b,'stoneD',18,91,81,5);p(b,'stoneD',[99,91],[113,78],[113,82],[99,95]);for(let x=21;x<98;x+=12){r(b,'stone',x,91,9,2);l(b,'stoneL',[x+1,91],[x+4,91])}
 }]]},
 {slug:'roof-gable',name:'Rust-tiled steep gable',layers:[['Roof geometry',b=>{
 // front gable panel and side roof slope. The beam conceals the join.
 p(b,'outline',[12,52],[58,9],[75,2],[120,39],[103,54]);p(b,'woodD',[17,50],[58,15],[98,50]);p(b,'wood',[22,48],[58,20],[92,48]);
 for(let x=31;x<=86;x+=9){const top=20+Math.round(Math.abs(x-58)*.86);if(top<47)l(b,'woodD',[x,top],[x,47])}
 r(b,'woodDD',55,21,5,28);l(b,'woodL',[56,23],[56,46]);l(b,'woodDD',[29,45],[45,32],[55,23]);l(b,'woodL',[31,44],[46,32]);l(b,'woodDD',[61,26],[78,44]);
 p(b,'rustD',[58,10],[75,3],[118,39],[102,52]);p(b,'rust',[60,11],[75,5],[116,39],[102,50]);p(b,'rustL',[60,11],[75,5],[83,12],[68,18]);
 const corners=[[64,15],[71,22],[79,29],[87,36],[95,43]];for(const [i,[x,y]] of corners.entries()){
  l(b,'rustDD',[x,y],[x+15,y-10]);l(b,'rustL',[x+2,y+1],[x+12,y-5]);if(i<4){l(b,'rustD',[x+8,y-5],[x+12,y-2]);l(b,'rustH',[x+2,y-1],[x+5,y-3])}
 }
 // fascia: strong lit left edge, warmer reflected light at eaves
 p(b,'rustDD',[11,52],[57,8],[61,9],[17,54]);p(b,'rustL',[13,50],[57,10],[59,11],[17,51]);
 p(b,'rustDD',[58,9],[104,50],[102,54],[57,14]);l(b,'rustH',[58,11],[102,51]);p(b,'rustDD',[16,51],[102,51],[119,38],[119,42],[103,56],[15,56]);l(b,'woodH',[17,52],[100,52]);
 // small gable vent
 r(b,'woodDD',54,34,10,10);r(b,'woodL',55,35,8,2);for(let y=38;y<44;y+=2)l(b,'woodD',[56,y],[61,y]);
 }]]},
 {slug:'roof-hipped',name:'Weathered teal hipped roof',layers:[['Roof geometry',b=>{
 p(b,'outline',[10,51],[36,14],[79,14],[120,39],[103,55],[12,55]);p(b,'tealD',[10,51],[36,15],[46,15],[32,50]);p(b,'teal',[16,50],[40,16],[79,16],[103,51]);p(b,'tealD',[79,16],[118,39],[103,51]);p(b,'tealL',[20,48],[41,17],[76,17],[83,27],[34,27]);
 const bands=[[30,28,87],[25,35,92],[20,42,97],[16,48,100]];for(const [i,[x,y,end]] of bands.entries()){
  l(b,'tealD',[x,y],[end,y]);l(b,'tealL',[x+2,y+1],[end-1,y+1]);for(let vx=x+7+(i%2)*6;vx<end-3;vx+=13){l(b,'tealD',[vx,y-5],[vx-2,y-1]);l(b,'tealH',[vx+1,y-4],[vx+1,y-2])}
 }
 for(const [x,y] of [[87,23],[96,30],[107,37]]){l(b,'deep',[x,y],[x+10,y+6]);l(b,'teal',[x+1,y+1],[x+9,y+6])}
 p(b,'tealH',[35,14],[78,13],[81,16],[36,17]);p(b,'tealD',[10,51],[103,51],[120,39],[118,44],[104,56],[12,56]);l(b,'tealH',[13,51],[101,51]);l(b,'tealL',[104,51],[118,40]);
 }]]},
 {slug:'roof-barn',name:'Amber gambrel barn roof',layers:[['Roof geometry',b=>{
 // broad barn silhouette: clipped shoulder, higher central span, gable timber below.
 p(b,'outline',[9,51],[25,23],[40,10],[51,2],[78,1],[99,12],[120,37],[104,55],[12,55]);
 p(b,'woodD',[17,50],[29,28],[42,16],[64,15],[77,27],[96,50]);p(b,'wood',[23,49],[33,31],[44,20],[62,19],[73,31],[91,49]);
 for(let x=32;x<89;x+=8){const top=x<44?31-Math.round((x-32)*.9):x>64?20+Math.round((x-64)*.9):20;l(b,'woodD',[x,top],[x,48])}
 p(b,'rustD',[40,10],[51,2],[78,1],[99,12],[82,23],[65,9]);p(b,'rustL',[43,10],[52,4],[77,3],[94,12],[80,20],[64,11]);l(b,'rustH',[52,4],[77,3],[88,9]);
 p(b,'rust',[65,9],[78,1],[99,12],[120,37],[105,49],[82,23]);p(b,'rustD',[84,24],[99,13],[120,37],[105,49]);for(const [x,y] of [[71,11],[77,16],[88,27],[95,34],[101,41]]){l(b,'rustDD',[x,y],[x+14,y-9]);l(b,'rustL',[x+2,y+1],[x+12,y-6])}
 p(b,'rustDD',[9,51],[25,23],[40,10],[65,9],[82,22],[105,49],[102,54],[79,27],[63,14],[42,15],[29,27],[14,54]);l(b,'rustH',[12,49],[26,24],[41,12],[64,11],[80,23],[103,51]);p(b,'rustDD',[12,51],[103,51],[120,37],[119,42],[104,56],[12,56]);l(b,'woodH',[15,52],[101,52]);
 r(b,'woodDD',49,32,15,14);r(b,'woodD',50,33,13,11);l(b,'woodL',[51,34],[61,34]);l(b,'woodL',[51,37],[61,37]);l(b,'woodL',[51,40],[61,40]);
 }]]},
 {slug:'door-cottage',name:'Arched cottage door',layers:[['Door portal',b=>{
 p(b,'outline',[45,93],[45,69],[48,64],[54,61],[63,61],[69,64],[72,69],[72,93]);p(b,'woodD',[47,91],[47,69],[50,65],[55,63],[62,63],[67,66],[70,70],[70,91]);p(b,'wood',[50,90],[50,70],[55,66],[62,66],[66,70],[66,90]);
 for(let x=53;x<66;x+=4)l(b,'woodD',[x,70],[x,89]);l(b,'woodH',[50,68],[53,65],[61,64]);l(b,'woodL',[48,70],[48,91]);r(b,'brass',63,80,2,3);r(b,'stoneD',44,93,30,3);l(b,'stoneL',[46,93],[72,93]);
 }]]},
 {slug:'door-barn',name:'Broad barn double gate',layers:[['Gate',b=>{
 r(b,'outline',36,64,45,31);r(b,'woodDD',38,66,41,27);r(b,'wood',40,68,17,23);r(b,'woodD',59,68,18,23);l(b,'woodL',[40,68],[56,68]);l(b,'woodL',[60,68],[76,68]);
 for(const x of [45,51,64,70])l(b,'woodDD',[x,69],[x,90]);l(b,'woodDD',[41,70],[55,89]);l(b,'woodH',[42,69],[56,88]);l(b,'woodDD',[60,89],[76,70]);l(b,'woodL',[61,88],[76,70]);r(b,'brass',54,80,2,3);r(b,'brass',61,80,2,3);r(b,'stoneD',36,94,45,2);l(b,'stoneL',[39,94],[78,94]);
 }]]},
 {slug:'door-shop',name:'Narrow shop side door',layers:[['Door portal',b=>{
 p(b,'outline',[55,93],[55,70],[57,66],[61,63],[70,63],[74,66],[77,70],[77,93]);p(b,'woodD',[57,91],[57,70],[60,66],[69,65],[73,68],[75,71],[75,91]);p(b,'wood',[59,90],[59,71],[63,67],[69,67],[72,71],[72,90]);
 l(b,'woodD',[63,70],[63,89]);l(b,'woodD',[68,70],[68,89]);l(b,'woodH',[59,69],[63,66],[69,66]);l(b,'woodL',[58,72],[58,90]);r(b,'brass',70,80,2,3);r(b,'stoneD',54,93,24,3);l(b,'stoneL',[56,93],[76,93]);
 }]]},
 {slug:'windows-paired',name:'Paired shutter windows',layers:[['Windows',b=>{
 for(const x of [26,79]){
 r(b,'outline',x-2,62,18,23);r(b,'woodD',x-1,63,16,21);r(b,'glassD',x+2,65,10,15);r(b,'glass',x+3,66,8,12);l(b,'glassL',[x+3,67],[x+9,67]);l(b,'glassL',[x+3,68],[x+3,73]);l(b,'woodD',[x+6,65],[x+6,79]);l(b,'woodD',[x+2,72],[x+11,72]);r(b,'woodL',x-2,81,18,2);l(b,'woodH',[x-1,81],[x+13,81]);
 }
 // right wall slit follows 3/4 slope
 p(b,'woodDD',[103,58],[110,51],[110,67],[103,74]);p(b,'glassD',[104,59],[109,54],[109,66],[104,71]);l(b,'glassL',[104,59],[108,55]);l(b,'woodL',[103,73],[110,66]);
 }]]},
 {slug:'windows-shop',name:'Shop display bay',layers:[['Display bay',b=>{
 r(b,'outline',24,64,28,24);r(b,'woodD',25,65,26,22);r(b,'glassD',28,68,20,15);r(b,'glass',29,69,18,12);p(b,'glassL',[29,70],[38,70],[29,77]);l(b,'woodD',[38,68],[38,82]);l(b,'woodD',[28,75],[47,75]);r(b,'woodL',23,85,30,3);l(b,'woodH',[25,85],[51,85]);
 r(b,'outline',81,64,13,21);r(b,'wood',82,65,11,19);r(b,'glassD',84,67,7,13);r(b,'glass',85,68,5,10);l(b,'glassL',[85,69],[89,69]);l(b,'woodD',[84,73],[90,73]);l(b,'woodH',[82,82],[92,82]);
 }]]},
 {slug:'awning-shop',name:'Canvas shop awning and sign',layers:[['Awning and sign',b=>{
 p(b,'outline',[23,59],[48,59],[52,69],[20,69]);p(b,'cloth',[24,60],[47,60],[50,67],[21,67]);for(const x of [26,36,44])p(b,'clothL',[x,60],[x+3,60],[x+5,67],[x+1,67]);r(b,'clothD',21,67,31,2);l(b,'clothL',[23,68],[32,68]);l(b,'clothL',[36,68],[45,68]);
 r(b,'woodDD',73,58,18,8);r(b,'woodL',74,59,16,6);l(b,'woodDD',[77,61],[85,61]);l(b,'woodD',[77,63],[82,63]);l(b,'woodDD',[81,57],[81,58]);
 }]]},
 {slug:'chimney-detail',name:'Masonry chimney',layers:[['Chimney',b=>{
 p(b,'outline',[84,23],[84,8],[90,4],[99,5],[102,9],[102,22],[96,28]);p(b,'stone',[85,9],[95,11],[95,26],[85,23]);p(b,'stoneD',[95,11],[101,8],[101,21],[95,26]);p(b,'stoneL',[84,8],[90,4],[100,7],[95,11]);r(b,'deep',89,6,7,2);l(b,'stoneL',[86,9],[94,10]);for(const y of [14,19]){l(b,'stoneD',[86,y],[94,y+1]);l(b,'stoneL',[86,y+1],[92,y+2]);l(b,'deep',[96,y],[100,y-2]);}
 }]]}
]
const makeBrush=()=>{const ops=[];return {ops,p:(c,points)=>ops.push({kind:'polygon',filled:true,color:C[c],points}),l:(c,...points)=>ops.push({kind:'pencil',color:C[c],points})}}
const sha=b=>createHash('sha256').update(b).digest('hex'),write=(name,data)=>writeFile(join(out,name),data),rows=[]
try{
 await go('style.update',{patch:{locked:true,palette,tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',lighting:'Upper-left'}})
 for(const d of defs){
  const {asset}=await go('asset.create',{name:d.name,width:W,height:H,category:'Native building modules'}),assetId=asset.id
  await go('asset.update',{assetId,patch:{anchor:[foot[0]/W,foot[1]/H],pivot:[foot[0]/W,foot[1]/H],tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',tags:['native','modular','building'],description:'Original editable native pixel building component; common canvas and exact no-resampling assembly.'}})
  const layers=[]
  for(const [i,[lname,fn]] of d.layers.entries()){
   const layerId=i?(await go('layer.create',{assetId,name:lname})).layerId:asset.layers[0].id
   if(!i)await go('layer.update',{assetId,layerId,patch:{name:lname}})
   const brush=makeBrush();fn(brush)
   for(let k=0;k<brush.ops.length;k+=50)await go('workflow.batch',{steps:brush.ops.slice(k,k+50).map(o=>({tool:'draw.stroke',args:{assetId,layerId,...o}}))})
   layers.push({layerId,name:lname,strokes:brush.ops})
  }
  const {data}=await go('render.preview',{assetId}),raw=Buffer.from(data,'base64'),im=decode(raw)
  const colors=new Set(palette.map(c=>c.slice(1).toLowerCase()));let opaque=0
  for(let i=0;i<im.data.length;i+=4){assert.ok(im.data[i+3]===0||im.data[i+3]===255);if(im.data[i+3]){assert.ok(colors.has(im.data.subarray(i,i+3).toString('hex')));opaque++}}
  assert.ok(opaque>0)
  for(let x=0;x<W;x++)assert.equal(im.data[x*4+3],0,'upper crop')
  for(let x=0;x<W;x++)assert.equal(im.data[((H-1)*W+x)*4+3],0,'lower crop')
  const a=await go('editable_asset.export',{assetId}),preview=await go('editable_asset.preview',{data:a.data});assert.equal(preview.data,data)
  await write(d.slug+'.png',raw);await write(d.slug+'.sfasset.zip',Buffer.from(a.data,'base64'))
  rows.push({slug:d.slug,name:d.name,assetId,layers,opaque,hash:sha(raw),im})
 }
 const byName=new Map(rows.map(r=>[r.slug,r]));const builds=[
  {name:'Hawthorn cottage',parts:['ground-shadow','wall-plaster','door-cottage','windows-paired','roof-gable','chimney-detail']},
  {name:'Hawthorn barn',parts:['ground-shadow','wall-timber','door-barn','roof-barn']},
  {name:'Hawthorn shop',parts:['ground-shadow','wall-plaster','door-shop','windows-shop','roof-hipped','awning-shop']}
 ]
 const moduleSheet=bitmap(W*4,H*Math.ceil(rows.length/4));for(const [i,row] of rows.entries())blit(moduleSheet,row.im,(i%4)*W,Math.floor(i/4)*H)
 const sourceProject=await go('project.export_file');await write('building-modules.spriteforge',Buffer.from(sourceProject.data,'base64'))
 const assembled=bitmap(W*3,H)
 for(const [i,build] of builds.entries()){
  const im=bitmap(W,H);for(const slug of build.parts)blit(im,byName.get(slug).im,0,0)
  blit(assembled,im,W*i,0)
  build.threshold=[i===2?66:58,94];build.recipe={name:build.name,width:W,height:H,category:'Village buildings',pivot:foot,collision:{x:20,y:66,width:92,height:28},parts:build.parts.map(slug=>{const a=byName.get(slug);return {sourceAssetId:a.assetId,layerIds:a.layers.map(l=>l.layerId),x:0,y:0}})}
  const expectedVersion=(await app.call('workspace.inspect',{projectId})).version
  const before=await app.call('modular_assembly.preview',{projectId,recipe:build.recipe,expectedVersion})
  assert.equal(before.version,expectedVersion);assert.deepEqual(decode(Buffer.from(before.result.data,'base64')).data,im.data)
  const result=await app.call('modular_assembly.apply',{projectId,recipe:build.recipe,expectedVersion,fingerprint:before.result.fingerprint})
  assert.equal(result.version,expectedVersion+1);const assetId=result.result.assetId
  assert.equal((await go('render.preview',{assetId})).data,before.result.data)
  const info=(await go('asset.inspect',{assetId})).asset;assert.equal(info.layers.length,build.parts.length);assert.deepEqual(info.pivot,[foot[0]/W,foot[1]/H]);assert.deepEqual(info.collision,build.recipe.collision)
  const archive=await go('editable_asset.export',{assetId});const review=await go('editable_asset.preview',{data:archive.data});assert.equal(review.data,before.result.data)
  const portableId=(await app.call('project.create',{name:'Standalone '+build.name})).result.id
  const restored=(await app.call('editable_asset.restore',{projectId:portableId,data:archive.data,fingerprint:review.fingerprint,expectedVersion:(await app.call('workspace.inspect',{projectId:portableId})).version})).result
  assert.equal((await app.call('render.preview',{projectId:portableId,assetId:restored.assetId})).result.data,before.result.data)
  await write('composition-'+i+'.png',Buffer.from(before.result.data,'base64'));await write('composition-'+i+'.sfasset.zip',Buffer.from(archive.data,'base64'))
  build.archiveRestoresExactly=true;build.assetId=assetId;build.nativeHash=sha(Buffer.from(before.result.data,'base64'));build.metrics=before.result.metrics
  await go('history.undo');assert.ok(!(await go('workspace.inspect')).assets.some(a=>a.id===assetId));await go('history.redo');assert.equal((await go('render.preview',{assetId})).data,before.result.data)
 }
 await write('modules-native.png',png(moduleSheet));await write('compositions-native.png',png(assembled));await write('compositions-3x.png',png(resize(assembled,assembled.w*3,assembled.h*3)))
 const file=await go('project.export_file');await write('building-modules-with-compositions.spriteforge',Buffer.from(file.data,'base64'))
 const restored=(await app.call('project.import_file',{data:file.data})).result.id
 for(const row of rows){const data=(await app.call('render.preview',{projectId:restored,assetId:row.assetId})).result.data;assert.equal(sha(Buffer.from(data,'base64')),row.hash)}
 for(const build of builds){const data=(await app.call('render.preview',{projectId:restored,assetId:build.assetId})).result.data;assert.equal(sha(Buffer.from(data,'base64')),build.nativeHash)}
 assert.equal(new Set(rows.map(r=>r.hash)).size,rows.length)
 await write('module-proof.json',JSON.stringify({width:W,height:H,foot,palette,modules:rows.map(({im,...r})=>r),builds,portableRestore:true,nativeModuleCount:rows.length,canvasScale:1},null,2))
 console.log(rows.map(r=>[r.slug,r.opaque]));console.log('Native module project, editable archives, exact portable restore and 3 composition proof images saved.')
}finally{app.close()}
