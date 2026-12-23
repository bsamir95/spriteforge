import {studio} from '../../sdk.js'
import {mkdirSync,writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {decode} from '../../core/raster.js'

const out=resolve(process.argv[2]??'output/herbalist-workbench');mkdirSync(out,{recursive:true})
const s=studio({database:':memory:'})
const P={ink:'#342A32',shadow:'#503C42',dark:'#694936',mid:'#896047',wood:'#B47B52',light:'#D9A36A',shine:'#EAC58A',stone:'#51505B',stone2:'#6B6870',stone3:'#8A8580',stone4:'#ADA49A',stone5:'#D1C5B0',
 leaf0:'#28483D',leaf1:'#3E6548',leaf2:'#58804D',leaf3:'#79A15A',leaf4:'#A9BC72',clay0:'#633E49',clay1:'#94534D',clay2:'#BD7459',clay3:'#DE9B70',glass0:'#31535A',glass1:'#47777C',glass2:'#70A2A0',glass3:'#A4C7B8',gold0:'#B18B52',gold1:'#E0B969',gold2:'#F1D79A'}
const cmds=[];let projectId
async function run(tool,args={},record=true){if(record)cmds.push({tool,args:structuredClone(args)});return (await s.call(tool,{...(projectId?{projectId}:{}),...args})).result}
const assetId='native-herbalist-workbench'
const layer=async name=>(await run('layer.create',{assetId,name})).layerId
function pen(layerId){
 const draw=(kind,c,points,filled=false)=>run('draw.stroke',{assetId,layerId,kind,points,color:P[c],filled,size:1,opacity:1,pattern:'solid'})
 return {r:(c,x,y,x2,y2)=>draw('rectangle',c,[[x,y],[x2,y2]],true),e:(c,x,y,x2,y2)=>draw('ellipse',c,[[x,y],[x2,y2]],true),p:(c,...pts)=>draw('polygon',c,pts,true),l:(c,...pts)=>draw('line',c,pts),d:(c,x,y)=>draw('pencil',c,[[x,y]])}
}
try{
 projectId=(await run('project.create',{name:'Native herbalist workshop'})).id
 await run('style.update',{patch:{name:'Cozy village native pixel',primary:'Detailed pixel art',perspective:'2D top-down 3/4',tileSize:32,pixelScale:1,worldScale:1,lighting:'Upper-left',shadow:'Down-right',outline:1,outlineColor:P.ink,palette:Object.values(P),locked:true}})
 const a=(await run('asset.create',{id:assetId,name:'Herbalist outdoor workbench',width:72,height:64,category:'Environment/Props'})).asset
 await run('asset.update',{assetId,patch:{pivot:[35/72,59/64],anchor:[35/72,59/64],collision:{x:13,y:46,width:43,height:13},tileSize:32,pixelScale:1,worldScale:1,perspective:'2D top-down 3/4',tags:['authored','cozy','herbalist','wood','glass']}})
 const shadow=a.layers[0].id;await run('layer.update',{assetId,layerId:shadow,patch:{name:'Ground contact shadow',opacity:.35}})
 let d=pen(shadow)
 await d.e('shadow',10,53,64,61);await d.p('shadow',[15,54],[56,54],[64,59],[55,61],[17,60])
 // Load-bearing rack, angled right end and real back uprights.
 d=pen(await layer('Frame and upright rack'))
 await d.p('ink',[13,8],[18,5],[23,6],[23,55],[19,57],[13,54])
 await d.p('wood',[14,8],[18,7],[18,55],[14,53]);await d.p('mid',[19,7],[22,7],[22,54],[19,55])
 await d.l('light',[14,9],[14,33]);await d.l('dark',[17,17],[17,26])
 await d.p('ink',[47,10],[52,7],[58,9],[58,57],[54,59],[47,56])
 await d.p('mid',[48,11],[53,9],[53,57],[48,55]);await d.p('dark',[54,10],[57,10],[57,56],[54,57])
 await d.l('wood',[48,12],[48,26]);await d.l('shadow',[56,28],[56,48])
 // Lower brace and front uprights complete frame; open negative space.
 await d.p('ink',[18,48],[50,50],[58,47],[58,51],[50,54],[18,52])
 await d.p('mid',[19,49],[50,51],[57,48],[57,50],[50,53],[19,51])
 await d.p('ink',[9,45],[14,43],[18,45],[18,58],[14,60],[9,58])
 await d.p('wood',[10,46],[13,45],[13,58],[10,57]);await d.p('mid',[14,45],[17,46],[17,57],[14,58])
 await d.p('ink',[47,47],[52,45],[57,47],[57,59],[53,61],[47,59])
 await d.p('wood',[48,47],[52,47],[52,59],[48,58]);await d.p('mid',[53,47],[56,48],[56,58],[53,59])
 // Side X-brace visible only in right-side space.
 await d.p('ink',[49,25],[53,23],[58,36],[58,40],[54,39])
 await d.p('dark',[50,25],[53,25],[57,36],[57,38],[55,37])
 // Crossbeam and two real shelf surfaces with visible depth.
 d=pen(await layer('Crossbeam and raised shelves'))
 await d.p('ink',[12,6],[48,7],[59,12],[58,17],[23,14],[12,11])
 await d.p('wood',[13,7],[48,8],[57,12],[23,11])
 await d.p('mid',[13,9],[23,12],[58,13],[58,16],[23,13],[13,11])
 await d.l('light',[14,7],[28,7]);await d.l('light',[32,8],[46,8]);await d.l('dark',[24,13],[56,15])
 await d.l('mid',[20,8],[27,8]);await d.l('mid',[37,9],[43,9]);await d.l('dark',[54,13],[55,15])
 // Shelf at y25; upper plane has warm boards, front face recessed.
 await d.p('ink',[17,23],[49,24],[57,28],[57,32],[24,30],[17,27])
 await d.p('wood',[18,24],[48,25],[55,28],[24,27])
 await d.p('mid',[18,25],[24,28],[56,29],[56,31],[24,29],[18,27])
 await d.l('light',[25,27],[53,28]);await d.l('dark',[26,29],[54,30])
 await d.l('shadow',[19,26],[23,27]);await d.l('dark',[42,27],[51,28])
 // Lower shelf.
 await d.p('ink',[17,35],[49,36],[57,40],[57,44],[24,42],[17,39])
 await d.p('wood',[18,36],[48,37],[55,40],[24,39])
 await d.p('mid',[18,37],[24,40],[56,41],[56,43],[24,41],[18,39])
 await d.l('light',[26,39],[53,40])
 // Hanging herb bundles beneath beam, asymmetric droop and tied stems.
 d=pen(await layer('Hanging rosemary and dried herbs'))
 await d.l('dark',[19,12],[20,15]);await d.l('gold0',[20,15],[21,17])
 await d.p('leaf0',[19,16],[21,17],[23,22],[20,25],[17,23],[16,20])
 await d.p('leaf2',[18,17],[20,17],[21,21],[19,23],[17,21])
 await d.l('leaf3',[17,19],[18,21]);await d.d('leaf4',18,18);await d.l('leaf1',[20,20],[21,23])
 await d.l('dark',[43,13],[43,17]);await d.d('gold1',43,17)
 await d.p('leaf0',[41,17],[44,17],[47,23],[45,25],[41,24],[39,21])
 await d.p('leaf2',[41,18],[43,18],[45,22],[43,24],[40,21]);await d.l('leaf3',[41,19],[42,22])
 // Top shelf: distinct bottle silhouettes including square, flask and tall.
 d=pen(await layer('Upper shelf apothecary glass'))
 // Tall clear teal bottle, with lip and left reflection.
 await d.p('ink',[26,14],[30,14],[30,18],[32,20],[32,26],[30,27],[25,27],[23,25],[23,20],[26,18])
 await d.p('glass1',[27,15],[29,15],[29,19],[31,20],[31,25],[30,26],[25,26],[24,25],[24,21],[27,19])
 await d.p('glass2',[25,21],[27,20],[27,24],[25,25]);await d.l('glass3',[25,21],[25,23]);await d.l('glass0',[30,22],[30,25]);await d.d('glass3',26,20);await d.l('glass0',[26,26],[30,26])
 await d.r('dark',26,13,30,14);await d.l('light',[27,13],[29,13])
 // Round amber infusion with cork.
 await d.r('ink',35,16,38,19);await d.e('ink',33,18,40,27)
 await d.e('gold0',34,19,39,26);await d.e('gold1',34,19,38,24);await d.l('gold2',[35,20],[35,21]);await d.d('dark',38,25)
 await d.r('dark',35,15,38,16);await d.l('light',[35,15],[37,15])
 // Lower shelf is independently editable, including clay and glass.
 d=pen(await layer('Lower shelf clay and glass vessels'))
 // Smaller clay jar, no glass shine.
 await d.p('ink',[40,27],[42,26],[47,26],[49,27],[49,35],[47,37],[42,37],[40,35])
 await d.p('clay1',[41,28],[47,27],[48,29],[48,35],[47,36],[42,36],[41,35])
 await d.p('clay2',[42,28],[45,28],[45,34],[42,35]);await d.d('clay3',42,29)
 await d.l('clay0',[42,34],[47,34]);await d.l('gold0',[43,27],[46,27]);await d.l('clay0',[43,36],[47,36])
 // One small teal jar on the lower shelf, intentionally leave room on
 // its left for the angled pestle silhouette.
 await d.p('ink',[35,32],[38,32],[40,34],[40,39],[38,40],[35,40],[33,38],[33,35])
 await d.p('glass2',[35,33],[38,33],[39,34],[39,38],[38,39],[35,39],[34,38],[34,35]);await d.l('glass3',[35,34],[35,36]);await d.l('glass0',[38,36],[38,38])
 await d.r('dark',35,31,38,32);await d.l('light',[36,31],[37,31])
 // Front edge of each shelf seats the glass and prevents floating jars.
 d=pen(await layer('Shelf contacts'))
 await d.l('dark',[25,27],[30,27]);await d.l('dark',[35,27],[39,27]);await d.l('wood',[24,28],[32,28]);await d.l('wood',[34,28],[40,28])
 await d.l('dark',[34,40],[38,40])
 // Large worktop sits on legs, generous exposed surface to receive mortar.
 d=pen(await layer('Workbench counter and drawer front'))
 await d.p('ink',[8,40],[43,40],[59,46],[59,51],[51,54],[9,50],[7,46])
 await d.p('wood',[9,41],[43,41],[57,46],[51,49],[9,46])
 await d.p('light',[10,41],[42,42],[54,46],[50,47],[10,45])
 await d.p('mid',[9,47],[51,50],[58,47],[58,50],[51,53],[10,49])
 await d.l('dark',[10,49],[49,52]);await d.l('light',[12,46],[24,47]);await d.l('light',[37,48],[48,49]);await d.l('mid',[23,42],[30,46]);await d.l('mid',[39,43],[46,47])
 await d.l('mid',[12,43],[15,43]);await d.l('mid',[31,45],[34,45])
 // Open front apron, wood drawer and single metal handle.
 await d.p('ink',[14,51],[42,53],[42,57],[14,55])
 await d.p('mid',[15,52],[41,54],[41,56],[15,54]);await d.l('wood',[16,52],[39,54])
 await d.l('iron',[27,54],[31,55]);await d.d('stone4',27,54)
 // Mortar and pestle at counter, distinguish stone from wood; fresh herbs.
 d=pen(await layer('Mortar, loose leaves and pestle'))
 // Compact contact shade along the mortar foot, not a floating dark stripe.
 await d.e('mid',15,44,31,48)
 await d.e('ink',14,35,30,46);await d.p('ink',[14,39],[30,39],[27,47],[18,47])
 await d.p('stone2',[15,39],[29,39],[26,46],[19,46]);await d.p('stone3',[16,40],[25,40],[24,45],[19,45])
 await d.e('stone4',15,36,29,42);await d.e('ink',17,37,27,41);await d.e('leaf1',18,38,26,40)
 await d.l('leaf3',[19,38],[22,39]);await d.d('leaf4',24,38);await d.l('stone5',[17,37],[21,36])
 // The pestle now leaves a gap to the small teal jar.
 await d.p('ink',[22,38],[28,31],[30,31],[32,33],[25,41],[22,41])
 await d.p('stone3',[23,38],[29,32],[30,32],[31,33],[24,40])
 await d.l('stone5',[24,37],[29,32]);await d.d('stone2',25,39)
 // Loose herb clipping and folded parchment on worktop.
 await d.p('mid',[34,46],[41,46],[44,48],[36,48])
 await d.p('leaf0',[34,45],[37,42],[41,42],[43,44],[40,46],[36,47])
 await d.p('leaf2',[35,45],[38,43],[41,43],[40,45],[36,46]);await d.l('leaf4',[36,45],[38,44])
 // Folded parchment: broad horizontal sheet, two visible stacked edges.
 await d.p('mid',[45,45],[53,46],[56,48],[47,48])
 await d.p('dark',[45,42],[53,43],[56,45],[55,47],[47,46],[44,44])
 await d.p('gold0',[45,43],[53,44],[55,45],[54,46],[47,45])
 await d.p('shine',[45,43],[52,43],[55,45],[48,45])
 await d.l('gold0',[48,44],[52,44]);await d.l('light',[48,46],[54,46])
 const preview=await run('render.preview',{assetId},false),large=await run('render.preview',{assetId,scale:3},false)
 const archive=await run('editable_asset.export',{assetId},false),reopened=await run('editable_asset.preview',{data:archive.data},false)
 assert.equal(preview.data,reopened.data)
 const metadata=(await run('asset.inspect',{assetId},false)).asset
 for(const l of metadata.layers){
  const image=decode(Buffer.from((await run('render.preview',{assetId,layerId:l.id},false)).data,'base64'))
  for(let i=0;i<image.data.length;i+=4)if(image.data[i+3]){
   assert.ok(Object.values(P).includes('#'+image.data.subarray(i,i+3).toString('hex').toUpperCase()))
   if(l.id!==shadow)assert.equal(image.data[i+3],255)
  }
 }
 const project=await run('project.export_file',{},false)
 for(const [name,data] of [[assetId+'.png',preview.data],[assetId+'-3x.png',large.data],[assetId+'.sfasset.zip',archive.data],['herbalist.spriteforge',project.data]])writeFileSync(out+'/'+name,Buffer.from(data,'base64'))
 writeFileSync(out+'/commands.json',JSON.stringify(cmds,null,2));writeFileSync(out+'/manifest.json',JSON.stringify({commands:cmds.length,assetId,layers:metadata.layers.map(l=>({name:l.name,opacity:l.opacity})),size:[72,64],pivot:metadata.pivot,collision:metadata.collision,sha256:createHash('sha256').update(Buffer.from(preview.data,'base64')).digest('hex')},null,2))
 console.log('OK native commands',cmds.length)
}finally{s.close()}
