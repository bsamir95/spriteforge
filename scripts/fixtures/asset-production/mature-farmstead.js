import assert from 'node:assert/strict'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png,resize} from '../../../core/raster.js'
const out=resolve(process.argv[2]??'sample/asset-production-pro/pilot14-mature-buildings');await mkdir(out,{recursive:true})
const app=studio({database:':memory:'}),projectId=(await app.call('project.create',{name:'Ashcroft mature farmstead modules'})).result.id
const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
const C={outline:'#4E453B',deep:'#5D5143',woodD:'#775A44',wood:'#947153',woodL:'#B18A64',woodH:'#C8A478',plasterD:'#B6A083',plaster:'#CFB897',plasterL:'#E1CCA8',stoneD:'#6F7166',stone:'#8B8879',stoneL:'#A6A18D',roofDD:'#674C45',roofD:'#80564C',roof:'#9D6957',roofL:'#B57D64',roofH:'#CCA184',glassD:'#3E5455',glass:'#627F7A',glassL:'#A0B7A3',ground:'#68845A',shade:'#53664C',turf:'#647F57',moss:'#777F59',brass:'#C9A875',stoneH:'#B9AF94',brickSide:'#7B6659',light:'#EFE0B6',roofCool:'#66776E',roofCoolD:'#56665F',roofCoolL:'#879789',roofShade:'#936453',roofM:'#A5725D',roofSub:'#AA7962',plasterM:'#C7B095',plasterH:'#D5C0A1',plasterSide:'#A48C72',plasterSideDark:'#927962'}
const palette=Object.values(C),H=128
const p=(b,c,...points)=>b.p(c,points),r=(b,c,x,y,w,h)=>{if(w>=1&&h>=1)b.p(c,[[x,y],[x+w-1,y],[x+w-1,y+h-1],[x,y+h-1]])},l=(b,c,...points)=>b.l(c,...points)
const brush=()=>{const ops=[];return {ops,p:(c,points)=>ops.push({kind:'polygon',filled:true,color:C[c],points}),l:(c,...points)=>ops.push({kind:'pencil',color:C[c],points})}}
const sha=b=>createHash('sha256').update(b).digest('hex'),write=(n,d)=>writeFile(join(out,n),d)
const A=32,B=48,SPAN=32
// Wall rows: same edge color across adjacent native modules. Texture clusters
// are inset from module boundaries, no scaled/stretched surface.
function plasterPlane(b,min,max){
 r(b,'deep',min,55,max-min+1,61);r(b,'plaster',min,55,max-min+1,53)
 r(b,'plasterSide',min,56,max-min+1,5);l(b,'plasterD',[min,61],[max,61]);l(b,'plasterM',[min,62],[max,62]);r(b,'plaster',min,63,max-min+1,43);l(b,'plasterD',[min,70],[max,70]);l(b,'plasterH',[min,71],[max,71])
 r(b,'plasterM',min,105,max-min+1,3);r(b,'stoneD',min,108,max-min+1,9)
 r(b,'stone',min,109,max-min+1,7);l(b,'stoneL',[min,109],[max,109])
 // Quiet jointed footing stone; no forced black grid, selectively outlined.
 for(let i=min+3;i<max-3;i+=10){r(b,'stoneD',i,110,1,5);l(b,'stoneL',[i+1,111],[Math.min(i+5,max-1),111]);if(i+5<max)l(b,'stoneD',[i+4,115],[i+7,115])}
 for(const [dx,y,w] of [[3,70,5],[16,82,6],[9,96,5],[24,68,3]]){
  let x=min+dx;if(x+w<max-1){p(b,'plasterM',[x,y+2],[x+1,y],[x+w,y],[x+w-2,y+2]);l(b,'plasterH',[x+1,y-1],[x+w-1,y-1])}
 }
 if(max-min>21){p(b,'plasterH',[min+4,78],[min+8,77],[min+11,79],[min+18,79],[min+18,81],[min+4,80]);l(b,'plasterM',[min+8,82],[min+15,82]);p(b,'plasterM',[max-9,101],[max-5,99],[max-3,100],[max-3,103],[max-8,103]);}
}
function roofPlane(b,limit,cool=false){
 const dark=cool?'roofCoolD':'roofShade',mid=cool?'roofCool':'roofM',shine=cool?'roofCoolL':'roofSub',base=cool?'roofCool':'roof'
 for(let y=14;y<=53;y++){
  let [min,max]=limit(y);if(max<min)continue
  l(b,y<=20?mid:y<=48?base:dark,[min,y],[max,y])
 }
 // Narrow hand-shingled courses, broken/staggered interlocks instead of
 // contrasted square stamps. Edges continue the same course color.
 const courses=[19,25,31,37,43,49]
 for(const [i,y] of courses.entries()){
  const [min,max]=limit(y),[a,bx]=limit(y-3),[c,d]=limit(y+1)
  const start=Math.max(min,a,c)+1,end=Math.min(max,bx,d)-1
  if(end<=start)continue
  l(b,dark,[min,y],[max,y])
  let x=start+(i%2?3:1),j=0
  while(x<end){
   const w=Math.min(([9,6,11,8][(i+j)%4]),end-x+1)
   if(w>=3){
    l(b,shine,[x,y-1],[x+w-2,y-1]);if((i+j)%3===0)l(b,mid,[x+1,y-2],[x+w-2,y-2])
    if(x+w<end)l(b,dark,[x+w,y-3],[x+w,y-1])
   }
   x+=w+1;j++
  }
 }
 const [emin,emax]=limit(53);l(b,'roofD',[emin,53],[emax,53]);l(b,shine,[emin,52],[emax,52])
}
const D=[
 {slug:'shadow-left',name:'Tapered left contact shade',w:A,h:H,kind:'shade',draw:b=>{p(b,'shade',[6,115],[30,115],[31,115],[31,119],[9,119],[6,118]);l(b,'turf',[7,118],[9,119])}},
 {slug:'shadow-span',name:'Native shade continuation',w:SPAN,h:H,kind:'shade',draw:b=>r(b,'shade',0,115,32,5)},
 {slug:'shadow-right',name:'Right side ground contact shade',w:B,h:H,kind:'shade',draw:b=>{p(b,'shade',[0,115],[23,113],[43,100],[46,103],[44,109],[25,119],[0,119])}},
 {slug:'wall-left',name:'Left limestone-plaster end cap',w:A,h:H,kind:'wall',draw:b=>{
  plasterPlane(b,8,31);r(b,'woodD',8,56,3,52);l(b,'woodL',[9,65],[9,104]);r(b,'deep',8,107,23,1);r(b,'stoneD',7,108,2,9);
 }},
 {slug:'wall-span',name:'Plaster and limestone foundation 32px span',w:SPAN,h:H,kind:'wall',draw:b=>plasterPlane(b,0,31)},
 {slug:'wall-right',name:'Right end cap with visible side façade',w:B,h:H,kind:'wall',draw:b=>{
  plasterPlane(b,0,23);p(b,'deep',[23,55],[44,42],[44,102],[23,117]);p(b,'plasterSide',[24,56],[43,43],[43,101],[24,114]);p(b,'plasterSideDark',[24,57],[43,44],[43,49],[24,62])
  p(b,'woodD',[23,55],[44,42],[44,47],[23,60]);l(b,'woodL',[24,60],[24,107]);l(b,'woodD',[43,48],[43,101]);p(b,'stoneD',[24,108],[43,95],[43,102],[24,116]);l(b,'stoneL',[24,109],[42,96]);l(b,'stone',[30,109],[41,101]);
  // Narrow side recess with 3/4 slope; smaller than front window.
  p(b,'woodD',[28,82],[40,74],[40,91],[28,99]);p(b,'glassD',[29,83],[39,76],[39,90],[29,96]);l(b,'glass',[30,84],[38,79]);l(b,'glassL',[29,83],[35,79]);l(b,'woodL',[28,98],[40,90]);l(b,'plasterD',[26,105],[33,100]);p(b,'plasterD',[32,65],[35,62],[39,60],[39,62],[34,66]);l(b,'plasterSideDark',[31,67],[36,64]);l(b,'plasterD',[36,98],[40,96]);
 }},
 {slug:'roof-left',name:'Shallow hipped red roof left cap',w:A,h:H,kind:'roof',draw:b=>{
  p(b,'roofDD',[5,54],[24,13],[31,13],[31,56],[5,56]);p(b,'roofD',[6,52],[25,14],[31,14],[31,53])
  roofPlane(b,y=>[Math.max(6,Math.ceil(25-(y-14)*.47)),31]);l(b,'roofD',[25,14],[29,14]);l(b,'roofH',[24,15],[6,51]);l(b,'roofD',[25,14],[31,14]);l(b,'roofH',[25,15],[31,15]);r(b,'woodD',5,54,27,3);l(b,'woodL',[6,54],[31,54]);l(b,'deep',[6,57],[31,57])
 }},
 {slug:'roof-span',name:'Native rust shake roofing 32px span',w:SPAN,h:H,kind:'roof',draw:b=>{
  roofPlane(b,()=>[0,31]);l(b,'roofDD',[0,13],[31,13]);r(b,'woodD',0,54,32,3);l(b,'woodL',[0,54],[31,54]);l(b,'deep',[0,57],[31,57]);l(b,'roofD',[0,14],[31,14]);l(b,'roofH',[0,15],[31,15])
 }},
 {slug:'roof-right',name:'Shallow hipped roof right depth cap',w:B,h:H,kind:'roof',draw:b=>{
  p(b,'roofDD',[0,13],[15,13],[46,40],[25,55],[0,55]);p(b,'roofD',[15,14],[46,40],[24,53]);p(b,'roof',[17,16],[44,40],[24,51]);l(b,'roofShade',[20,22],[23,25]);l(b,'roofSub',[21,24],[25,27]);l(b,'roofShade',[25,30],[32,35]);l(b,'roofSub',[26,31],[31,35]);l(b,'roofShade',[28,40],[38,42]);l(b,'roofSub',[29,41],[36,43]);
  roofPlane(b,y=>[0,Math.min(24,Math.floor(15+(y-14)*.23))]);l(b,'roofH',[0,15],[15,15]);l(b,'roofD',[15,14],[24,52]);l(b,'roofL',[16,16],[25,51]);p(b,'woodD',[0,54],[25,54],[46,40],[46,43],[26,58],[0,57]);l(b,'woodL',[0,54],[25,54]);l(b,'woodD',[26,54],[45,43]);l(b,'deep',[0,57],[25,57]);l(b,'roofD',[0,14],[15,14])
 }},
 {slug:'door-oak',name:'Human-scale oak farmhouse door',w:22,h:33,kind:'detail',draw:b=>{
  r(b,'woodD',1,1,20,29);r(b,'outline',3,3,16,26);r(b,'wood',4,4,14,25);r(b,'woodL',5,5,3,21);r(b,'woodD',11,5,1,23);r(b,'deep',17,5,1,23);l(b,'woodH',[2,2],[20,2]);l(b,'woodL',[2,4],[2,27]);
  l(b,'woodD',[8,6],[8,27]);l(b,'woodL',[9,9],[9,15]);l(b,'woodD',[5,22],[16,22]);r(b,'brass',15,17,2,2);l(b,'stoneD',[1,29],[20,29]);r(b,'stone',0,30,22,2);l(b,'stoneL',[2,30],[19,30])
 }},
 {slug:'window-recess',name:'Recessed dark timber window',w:21,h:22,kind:'detail',draw:b=>{
  r(b,'woodD',1,1,19,17);r(b,'outline',3,3,15,13);r(b,'glassD',4,4,13,11);r(b,'glass',5,5,11,9);p(b,'glassL',[5,5],[10,5],[5,9]);l(b,'woodD',[10,4],[10,14]);l(b,'woodD',[4,9],[17,9]);l(b,'woodL',[2,2],[18,2]);l(b,'woodL',[2,3],[2,15]);r(b,'stoneD',0,17,21,3);l(b,'stoneL',[1,17],[19,17]);l(b,'stone',[3,18],[16,18])
 }},
 {slug:'entrance-shelter',name:'Shallow entrance lintel and stone stoop',w:32,h:44,kind:'detail',draw:b=>{
  p(b,'woodD',[4,3],[27,3],[30,7],[2,7]);p(b,'woodL',[5,3],[26,3],[28,6],[3,6]);l(b,'woodH',[6,3],[24,3]);r(b,'deep',2,7,28,2);l(b,'woodL',[4,7],[27,7]);r(b,'woodD',4,9,2,4);r(b,'woodD',26,9,2,4);
  p(b,'stoneD',[3,38],[29,38],[31,42],[1,42]);p(b,'stone',[4,38],[28,38],[30,40],[2,40]);l(b,'stoneL',[4,38],[27,38]);l(b,'stoneD',[9,39],[9,40]);l(b,'stoneD',[21,39],[21,40])
 }},
 {slug:'chimney-stone',name:'Small weathered chimney stack',w:20,h:29,kind:'detail',draw:b=>{
  p(b,'outline',[2,7],[11,2],[18,5],[18,22],[13,27],[2,24]);p(b,'stone',[3,8],[12,10],[12,26],[3,23]);p(b,'brickSide',[12,10],[17,6],[17,21],[12,26]);p(b,'stoneL',[2,6],[10,2],[18,5],[12,9]);l(b,'deep',[7,5],[12,4],[15,5]);
  for(const [y,xx] of [[12,7],[17,9],[22,6]]){l(b,'stoneD',[3,y],[11,y+1]);l(b,'stoneL',[4,y+1],[8,y+1]);l(b,'deep',[xx,y-3],[xx,y]);l(b,'deep',[13,y],[17,y-3]);}
 }}
]
const defs=[{name:'Ashcroft farmstead',count:2,doorX:57,windowXs:[22,91]},{name:'Ashcroft long farmhouse',count:3,doorX:70,windowXs:[22,105,130]}]
const rows=[],bySlug=new Map()
try{
 await go('style.update',{patch:{locked:true,palette,tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',lighting:'Upper-left'}})
 for(const d of D){
  const {asset}=await go('asset.create',{name:d.name,width:d.w,height:d.h,category:'Mature farmstead modules'}),assetId=asset.id,layerId=asset.layers[0].id
  await go('asset.update',{assetId,patch:{tileSize:32,pixelScale:1,worldScale:1,perspective:'3/4 top-down',tags:['native','modular','mature-farmstead'],description:'Original native end cap, span or architectural detail. No scaled art.'}})
  await go('layer.update',{assetId,layerId,patch:{name:d.name}})
  const b=brush();d.draw(b);for(let k=0;k<b.ops.length;k+=60)await go('workflow.batch',{steps:b.ops.slice(k,k+60).map(o=>({tool:'draw.stroke',args:{assetId,layerId,...o}}))})
  const {data}=await go('render.preview',{assetId}),raw=Buffer.from(data,'base64'),im=decode(raw),allowed=new Set(palette.map(x=>x.slice(1).toLowerCase()))
  let opaque=0;for(let i=0;i<im.data.length;i+=4){assert.ok(im.data[i+3]===0||im.data[i+3]===255);if(im.data[i+3]){opaque++;assert.ok(allowed.has(im.data.subarray(i,i+3).toString('hex')))}}
  assert.ok(opaque>0)
  const archive=await go('editable_asset.export',{assetId});assert.equal((await go('editable_asset.preview',{data:archive.data})).data,data)
  await write(d.slug+'.png',raw);await write(d.slug+'.sfasset.zip',Buffer.from(archive.data,'base64'))
  const row={slug:d.slug,name:d.name,assetId,layerId,w:d.w,h:d.h,kind:d.kind,hash:sha(raw),strokes:b.ops,opaque,im};rows.push(row);bySlug.set(d.slug,row)
 }
 const canSpan=process.env.CANDIDATE_ONLY!=='1'
 if(canSpan)for(const r of rows){
  const expectedVersion=(await app.call('workspace.inspect',{projectId})).version
  await app.call('modular_component.register',{projectId,assetId:r.assetId,definition:{kind:r.kind,sockets:[{name:'left',point:[0,0],accepts:[r.kind]},{name:'right',point:[r.w,0],accepts:[r.kind]}]},expectedVersion}).then(v=>{assert.ok(v.result)})
 }
 const seams=[]
 for(const k of ['shadow','wall','roof']){
  const a=bySlug.get(k+'-left').im,b=bySlug.get(k+'-span').im,c=bySlug.get(k+'-right').im
  const at=(im,x,y)=>im.data.readUInt32BE((y*im.w+x)*4)
  let mismatches=0
  for(let y=0;y<H;y++)for(const [x,v] of [[at(a,a.w-1,y),at(b,0,y)],[at(b,b.w-1,y),at(b,0,y)],[at(b,b.w-1,y),at(c,0,y)]])if(x!==v)mismatches++
  assert.equal(mismatches,0,k+' cap/span boundary pixels');seams.push({kind:k,edgePixelComparisons:H*3,mismatches})
 }
 const source=await go('project.export_file');await write('farmstead-modules.spriteforge',Buffer.from(source.data,'base64'))
 const board=bitmap(192*defs.length,H)
 const part=(slug,x,y=0)=>({slug,x,y}),realPart=p=>{const a=bySlug.get(p.slug);return {sourceAssetId:a.assetId,layerIds:[a.layerId],x:p.x,y:p.y}}
 const cap=(slug,out)=>{const a=bySlug.get(slug);return {sourceAssetId:a.assetId,layerIds:[a.layerId],...(out?{outSocket:'right'}:{inSocket:'left'})}}
 const track=kind=>({origin:[0,0],step:[32,0],start:cap(kind+'-left',true),repeat:{...cap(kind+'-span',true),inSocket:'left'},end:cap(kind+'-right',false)})
 for(const [i,d] of defs.entries()){
  const W=A+d.count*SPAN+B,right=A+d.count*SPAN,pivot=[Math.round(W/2),118],collision={x:8,y:78,width:W-14,height:36}
  const parts=[]
  for(const kind of ['shadow','wall','roof']){parts.push(part(kind+'-left',0));for(let x=0;x<d.count;x++)parts.push(part(kind+'-span',A+x*SPAN));parts.push(part(kind+'-right',right))}
  const overlays=[part('door-oak',d.doorX,84),...d.windowXs.map(x=>part('window-recess',x,74)),part('entrance-shelter',d.doorX-5,77),part('chimney-stone',A+19,5)]
  parts.push(...overlays)
  const expected=bitmap(W,H);for(const p of parts)blit(expected,bySlug.get(p.slug).im,p.x,p.y)
  const recipe=canSpan?{name:d.name,width:W,height:H,category:'Mature village buildings',pivot,collision,count:d.count,tracks:['shadow','wall','roof'].map(track),overlays:overlays.map(realPart)}:{name:d.name,width:W,height:H,category:'Mature village buildings',pivot,collision,parts:parts.map(realPart)}
  // Existing modular_assembly supports max 12 parts; native span assembler
  // supports repeated tracks (up to 24). Initial independent PNG is only
  // composition oracle until the new core is present.
  if(canSpan){
   const expectedVersion=(await app.call('workspace.inspect',{projectId})).version,preview=await app.call('modular_span.preview',{projectId,recipe,expectedVersion})
   assert.deepEqual(decode(Buffer.from(preview.result.data,'base64')).data,expected.data)
   const save=await app.call('modular_span.apply',{projectId,recipe,expectedVersion,fingerprint:preview.result.fingerprint});assert.equal(save.version,expectedVersion+1)
   d.assetId=save.result.assetId;d.recipe=recipe;d.metrics=preview.result.metrics;d.hash=sha(Buffer.from(preview.result.data,'base64'));d.threshold=[d.doorX+11,115];d.footprints=[]
   for(let x=collision.x;x<collision.x+collision.width;){const width=Math.min(64,collision.x+collision.width-x);assert.equal(width%2,0);d.footprints.push({dx:x+width/2-pivot[0],dy:collision.y+collision.height/2-pivot[1],width,height:collision.height});x+=width}
   assert.equal((await go('render.preview',{assetId:d.assetId})).data,preview.result.data)
   const info=(await go('asset.inspect',{assetId:d.assetId})).asset;assert.equal(info.layers.length,parts.length);assert.deepEqual(info.pivot,[pivot[0]/W,pivot[1]/H]);assert.deepEqual(info.collision,collision)
   const archive=await go('editable_asset.export',{assetId:d.assetId}),rev=await go('editable_asset.preview',{data:archive.data});assert.equal(rev.data,preview.result.data)
   const independent=(await app.call('project.create',{name:'Standalone '+d.name})).result.id
   const restored=(await app.call('editable_asset.restore',{projectId:independent,data:archive.data,fingerprint:rev.fingerprint,expectedVersion:(await app.call('workspace.inspect',{projectId:independent})).version})).result
   assert.equal((await app.call('render.preview',{projectId:independent,assetId:restored.assetId})).result.data,preview.result.data)
   await go('history.undo');assert.ok(!(await go('workspace.inspect')).assets.some(a=>a.id===d.assetId));await go('history.redo');assert.equal((await go('render.preview',{assetId:d.assetId})).data,preview.result.data)
   await write('farmstead-'+i+'.sfasset.zip',Buffer.from(archive.data,'base64'))
   await write('farmstead-'+i+'.png',Buffer.from(preview.result.data,'base64'))
  }else await write('farmstead-'+i+'.png',png(expected))
  blit(board,expected,192*i+Math.floor((192-W)/2),0)
 }
 await write('farmsteads-native.png',png(board));await write('farmsteads-3x.png',png(resize(board,board.w*3,board.h*3)))
 if(canSpan){const portable=await go('project.export_file');await write('farmstead-modules-and-variants.spriteforge',Buffer.from(portable.data,'base64'));const restored=(await app.call('project.import_file',{data:portable.data})).result.id
 for(const d of defs){const rendered=(await app.call('render.preview',{projectId:restored,assetId:d.assetId})).result.data;assert.equal(sha(Buffer.from(rendered,'base64')),d.hash)}
 for(const row of rows){const rendered=(await app.call('render.preview',{projectId:restored,assetId:row.assetId})).result.data;assert.equal(sha(Buffer.from(rendered,'base64')),row.hash)}
 }
 await write('farmstead-proof.json',JSON.stringify({palette,modules:rows.map(({im,...r})=>r),variants:defs,seams,actualSpan:canSpan},null,2))
 console.log('Native candidate render / actual SDK module archives: '+rows.length)
}finally{app.close()}
