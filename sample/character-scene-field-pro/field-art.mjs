// Native editable Willow soil patch states. No external image/model.
// Preserve exact existing 32px map tile border; edit only the internal plot.
// Creates independent ordinary SpriteForge assets via existing public tools.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {fileURLToPath} from 'node:url'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {Engine} from '../../core/index.js'
import {bitmap,region,blit,png,resize} from '../../core/raster.js'
const W=32,hex=(im,i)=>'#'+Buffer.from(im.data.subarray(i*4,i*4+3)).toString('hex'),sha=b=>createHash('sha256').update(b).digest('hex')
const equal=(a,b)=>a.w===b.w&&a.h===b.h&&Buffer.from(a.data).equals(Buffer.from(b.data))
const copy=im=>({w:im.w,h:im.h,data:Buffer.from(im.data)})
const put=(im,x,y,color)=>{assert.ok(x>=4&&x<28&&y>=4&&y<28,'Native soil edit touches protected border');im.data.set([...Buffer.from(color.slice(1),'hex'),255],(y*W+x)*4)}
const rgb={
 dry:{fill:'#775f44',ridge:'#8b7250',light:'#947956',shade:'#70593f',crease:'#63503f',edge:'#81694e'},
 wet:{fill:'#655040',ridge:'#775f49',light:'#886e53',shade:'#5c483a',crease:'#503f35',edge:'#70593f'}
}
// Deliberate coarse pixel clusters, no full-tile random noise; furrows
// use a shared irregular footprint and identical ridge geometry in wet.
const rows=[
 [9,22],[7,24],[6,25],[6,25],[5,26],[5,26],[5,26],[5,26],[5,26],[5,26],[5,26],
 [5,26],[5,26],[5,26],[6,25],[6,25],[7,24],[8,23],[10,21]
]
const shape=new Map
for(let i=0;i<rows.length;i++){const [l,r]=rows[i];shape.set(7+i,[l,r])}
const inside=(x,y)=>{const r=shape.get(y);return !!r&&x>=r[0]&&x<=r[1]}
function plotMaterial(base,state){
 const palette=rgb[state],im=copy(base),mask=new Set
 for(const[y,[l,r]]of shape)for(let x=l;x<=r;x++){
  const edge=!inside(x-1,y)||!inside(x+1,y)||!inside(x,y-1)||!inside(x,y+1)
  // Subtle staggered edge, preserving source tone remnants above and
  // around soil ridges; dark silhouette is deliberately not a hard border.
  let role=edge?'edge':'fill'
  if(edge&&((x+2*y)%5===0))continue
  if(!edge){
   const band=Math.floor((y-7)/6)
   // Each row has a different native ridge bend / break, avoiding
   // the repeating stripe cadence of the first candidate.
   const wave=band===0?(x<=10?1:x>=21?-1:0):band===1?(x>=16&&x<=19?1:x<=8?-1:0):(x>=20?1:x>=12&&x<=15?-1:0)
   const phase=(y+wave)%6
   if(phase===2)role='ridge'
   if(phase===3&&((band===0&&(x>=9&&x<=12||x>=16&&x<=21))||(band===1&&(x>=7&&x<=11||x>=15&&x<=18||x>=22&&x<=24))||(band>=2&&(x>=9&&x<=15||x>=19&&x<=21))))role='light'
   if(phase===4)role='shade'
   if(phase===5)role=((band===0&&x>=13&&x<=15)||(band===1&&x>=19&&x<=20)||(band>=2&&x>=11&&x<=12))?'shade':'crease'
   // Retain restrained base detail flecks in broader fill only.
   const src=hex(base,y*W+x)
   if(role==='fill'&&src!=='#81694e'&&(x+3*y)%7===0)role='ridge'
  }
  put(im,x,y,palette[role]);mask.add(y*W+x)
 }
 // A single shallow uneven clod at the left edge and small offset
 // material clusters, shared by dry/wet; no random speckle.
 const clod=[[5,14,'ridge'],[4,15,'shade'],[5,15,'light'],[6,15,'ridge'],[5,16,'shade'],[6,16,'crease']]
 const clumps=[[11,10,'ridge'],[12,10,'light'],[12,11,'shade'],[19,16,'ridge'],[20,16,'light'],[20,17,'shade'],[15,22,'ridge'],[16,22,'light'],[16,23,'shade']]
 for(const[x,y,role]of [...clod,...clumps]){put(im,x,y,palette[role]);mask.add(y*W+x)}
 return {im,mask}
}
function strokeDiff(go,assetId,layerId,before,after){
 const steps=[]
 for(let y=0;y<W;y++)for(let x=0;x<W;){
  const i=y*W+x,c=hex(after,i)
  if(c===hex(before,i)){x++;continue}
  let n=x+1;while(n<W&&hex(after,y*W+n)===c&&hex(before,y*W+n)!==c)n++
  steps.push({tool:'draw.stroke',args:{assetId,layerId,frame:0,kind:'pencil',points:[[x,y],[n-1,y]],color:c}})
  x=n
 }
 for(let i=0;i<steps.length;i+=80)go('workflow.batch',{steps:steps.slice(i,i+80)})
 return steps.length
}
export function createFieldArt({go,get,e,mapId,cells=[[3,4]]}){
 const map=get(mapId),source=e.store.render(map)
 assert.equal(map.tileSize??32,W);assert.ok(map.grid?.length&&source.w%W===0&&source.h%W===0)
 const seen=new Set,results=[]
 for(const cell of cells){
  const [col,row]=cell;assert.ok(Number.isInteger(col)&&Number.isInteger(row)&&col>0&&row>0&&col<source.w/W-1&&row<source.h/W-1)
  assert.ok(!seen.has(cell.join(',')),'Duplicate plot cell');seen.add(cell.join(','))
  for(let y=row-1;y<=row+1;y++)for(let x=col-1;x<=col+1;x++)assert.equal(map.grid[y][x],'1','Field tile must be a full interior soil cell')
  const baseImage=region(source,col*W,row*W,W,W)
  assert.ok(baseImage.data.every((v,i)=>i%4!==3||v===255),'Expected fully opaque soil tile')
  // Confirm the actual Willow material family rather than repainting grass
  // or another arbitrary texture. Exact base pixels remain a native import.
  const baseColors=new Map
  for(let i=0;i<W*W;i++){const color=hex(baseImage,i);baseColors.set(color,(baseColors.get(color)??0)+1)}
  assert.ok((baseColors.get('#81694e')??0)>850,'Field material is not the reviewed Willow soil base')
  const {im:desiredDug,mask}=plotMaterial(baseImage,'dry'),{im:desiredWet,mask:wetMask}=plotMaterial(baseImage,'wet')
  assert.deepEqual(mask,wetMask,'Dug/wet footprints differ')
  const imported=go('image.import',{name:'Willow native soil '+cell.join(',')+' · original crop',category:'Terrain',png:png(baseImage).toString('base64'),provenance:'Exact native 32px map crop '+col+','+row})
  const baseAssetId=imported.assetId
  assert.ok(equal(e.store.render(get(baseAssetId)),baseImage))
  const make=(name,sourceAssetId,before,desired)=>{
   const assetId=go('asset.duplicate',{assetId:sourceAssetId,name}).assetId
   const layerId=get(assetId).layers[0].id,operations=strokeDiff(go,assetId,layerId,before,desired)
   const im=e.store.render(get(assetId));assert.ok(equal(im,desired),'Native draw differs from authored soil pixels')
   return {assetId,im,operations}
  }
  const dug=make('Willow native soil '+cell.join(',')+' · dug',baseAssetId,baseImage,desiredDug)
  const wet=make('Willow native soil '+cell.join(',')+' · wet',dug.assetId,desiredDug,desiredWet)
  let changedDug=0,changedWet=0,protectedBorder=0
  for(let y=0;y<W;y++)for(let x=0;x<W;x++){
   const i=y*W+x,b=hex(baseImage,i),d=hex(dug.im,i),w=hex(wet.im,i),protectedPixel=x<4||y<4||x>=28||y>=28
   if(protectedPixel){assert.equal(d,b);assert.equal(w,b);protectedBorder++}
   if(!mask.has(i)){assert.equal(d,b);assert.equal(w,b)}
   if(d!==b)changedDug++
   if(w!==d)changedWet++
   assert.equal(dug.im.data[i*4+3],255);assert.equal(wet.im.data[i*4+3],255)
  }
  assert.ok(changedDug>200&&changedWet>200&&changedDug<700&&changedWet<700,'Field patch change should be visible but localized')
  assert.ok(equal(e.store.render(get(mapId)),source),'Source terrain changed')
  results.push({cell,baseAssetId,dugAssetId:dug.assetId,wetAssetId:wet.assetId,baseImage,dugImage:dug.im,wetImage:wet.im,hashes:{base:sha(baseImage.data),dug:sha(dug.im.data),wet:sha(wet.im.data)},changedDug,changedWet,protectedBorder,footprintPixels:mask.size,operations:{dug:dug.operations,wet:wet.operations},baseColors:Object.fromEntries(baseColors)})
 }
 return results
}
function writeEvidence(out){
 const sourcePath=new URL('../asset-production-pro/pilot2/willow-market.spriteforge',import.meta.url),source=fs.readFileSync(sourcePath),e=new Engine(':memory:')
 const call=(t,a)=>{const r=e.call(t,a);assert.ok(r.ok,t+': '+JSON.stringify(r.error));return r.result}
 try{
  const projectId=call('project.import_file',{data:source.toString('base64')}).id,go=(t,a={})=>call(t,{projectId,...a}),get=id=>e.store.load(projectId).p.assets[id],p=e.store.load(projectId).p,scene=Object.values(p.assets).find(a=>a.name==='Willow Market · scale-check scene'),mapId=scene.sceneStage.mapId
  const [art]=createFieldArt({go,get,e,mapId,cells:[[3,4]]})
  const map=e.store.render(get(mapId)),base=copy(map),dug=copy(map),wet=copy(map),[col,row]=art.cell;blit(dug,art.dugImage,col*W,row*W);blit(wet,art.wetImage,col*W,row*W)
  // Show same 96x96 actual map neighbourhood, rather than only enlarged
  // single tile. Existing map remains byte-for-byte identical.
  const board=bitmap(96,32),context=bitmap(288,96)
  for(const[i,im]of [art.baseImage,art.dugImage,art.wetImage].entries())blit(board,im,i*W,0)
  for(const[i,im]of [base,dug,wet].entries())blit(context,region(im,(col-1)*W,(row-1)*W,96,96),i*96,0)
  fs.mkdirSync(out,{recursive:true})
  for(const[name,im]of [['base-native',art.baseImage],['dug-native',art.dugImage],['wet-native',art.wetImage],['states-1x',board],['states-4x',resize(board,384,128)],['context-1x',context],['context-4x',resize(context,1152,384)],['base-map',base],['dug-map',dug],['wet-map',wet]])fs.writeFileSync(join(out,name+'.png'),png(im))
  assert.deepEqual(fs.readFileSync(sourcePath),source)
  const portable=Buffer.from(go('project.export_file').data,'base64'),again=call('project.import_file',{data:portable.toString('base64')}).id,reopened=e.store.load(again).p
  for(const[key,im]of [['baseAssetId',art.baseImage],['dugAssetId',art.dugImage],['wetAssetId',art.wetImage]])assert.ok(equal(e.store.render(reopened.assets[art[key]]),im))
  const {baseImage,dugImage,wetImage,...report}=art
  fs.writeFileSync(join(out,'field-art.spriteforge'),portable)
  fs.writeFileSync(join(out,'proof.json'),JSON.stringify({...report,sourceHash:sha(source),portableHash:sha(portable),sourceMapId:mapId,sourceMapExact:true,portableReopenExact:true,fullAlpha:true,unchangedMarginPixels:4,contextNative:true,visualScope:'One reviewed full inland Willow soil cell; native map crop plus editable pixel-tool strokes, not a universal procedural terrain generator.'},null,2)+'\n')
  console.log(JSON.stringify(report,null,2))
 }finally{e.store.db.close()}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))writeEvidence(resolve(process.argv[2]??'sample/character-scene-field-pro/evidence/art'))
