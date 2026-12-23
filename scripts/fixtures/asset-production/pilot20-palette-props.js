import assert from 'node:assert/strict'
import{readFile,writeFile,mkdir}from'node:fs/promises'
import{join,resolve}from'node:path'
import{createHash}from'node:crypto'
import{studio}from'../../../sdk.js'
import{bitmap,blit,decode,png,resize,color}from'../../../core/raster.js'
const source=resolve(process.argv[2]??'/tmp/pilot19-gameplay-scene-final/gameplay-scale-village.spriteforge'),out=resolve(process.argv[3]??'/tmp/pilot20-props-variant')
await mkdir(out,{recursive:true})
const app=studio({database:':memory:'}),bytes=s=>Buffer.from(s,'base64'),sha=b=>createHash('sha256').update(b).digest('hex')
const sourceBytes=await readFile(source)
const cartMap={'#ac7053':'#ab755d','#cb9264':'#c49371','#e2b77f':'#debc8b','#b3946d':'#b19a7e','#e5ca9a':'#e2ccb0','#7a5145':'#865e50','#b58c5e':'#b18a64','#8d6849':'#947153','#624a39':'#6b503e','#79563f':'#795b43','#d9b07a':'#cba779','#754b40':'#795344','#b36f51':'#b07860','#4c5354':'#4b5854','#737d77':'#788178','#a6ad97':'#aeb39d','#395946':'#486445','#4d5942':'#53664c'}
const crateMap={'#d9a36a':'#cda374','#b47b52':'#a97b56','#694936':'#6f503b','#896047':'#906b4c','#eac58a':'#e3c296','#d1c5b0':'#d8cdb7','#8a8580':'#8e8a80','#ada49a':'#b2a99a','#94534d':'#996055','#bd7459':'#bf8066','#28483d':'#385540','#3e6548':'#4b6b49','#58804d':'#638254','#79a15a':'#87a566'}
const specs=[
 {role:'cart',find:'Canopied village handcart',name:'Warm timber handcart · selective contour',base:cartMap,shadow:'#4d5942',ink:['#3d3737','#302e32'],edge(x,y,c,near){if(y<25)return (near.includes('#cb9264')||near.includes('#e2b77f'))&&y<18?'#94634f':'#68493f';if(y>34&&x<37)return '#424b43';if(y>31&&x>45)return '#50483d';return '#684c39'},inner(x,y,c){return c==='#302e32'?'#373b36':'#514339'}},
 {role:'crates',find:'Stacked produce crates with linen',name:'Warm produce crates · selective contour',base:crateMap,shadow:null,ink:['#342a32'],edge(x,y,c,near){if(y<12&&near.some(c=>['#3e6548','#58804d','#79a15a','#28483d'].includes(c)))return '#4c5440';if(y<12&&x>21)return '#61544a';return y<12||x<10?'#79553f':'#5a4638'},inner(){return '#4f3d32'}}
]
const key=(im,x,y)=>x<0||y<0||x>=im.w||y>=im.h||im.data[(y*im.w+x)*4+3]===0?null:'#'+im.data.subarray((y*im.w+x)*4,(y*im.w+x)*4+3).toString('hex')
const hex=(im,i)=>'#'+im.data.subarray(i*4,i*4+3).toString('hex')
try{
 const projectId=(await app.call('project.import_file',{data:sourceBytes.toString('base64')})).result.id
 const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
 const assets=(await go('workspace.inspect')).assets,stage=assets.find(a=>a.name==='Pilot19 gameplay-scale market stop')
 const scene=(await go('asset.inspect',{assetId:stage.id})).asset.sceneStage,originalScene=(await go('scene.stage.preview',{scene})).data
 const results={},ids=new Map()
 for(const spec of specs){
  const original=assets.find(a=>a.name===spec.find),a=(await go('asset.inspect',{assetId:original.id})).asset,before=(await go('render.preview',{assetId:a.id})).data,A=decode(bytes(before))
  const sourceLayers=Object.fromEntries(await Promise.all(a.layers.map(async l=>[l.id,(await go('render.preview',{assetId:a.id,layerId:l.id})).data])))
  const copy=(await go('asset.duplicate',{assetId:a.id,name:spec.name})).asset,assetId=copy.id
  if(copy.hasSelection)await go('selection.create_mask',{assetId,mode:'clear'})
  // Original layer bytes remain exact; only opaque displayed pixels are painted onto a separate adjustable art-direction layer.
  const layerId=(await go('layer.create',{assetId,name:'Selective warm material and contour adaptation'})).layerId
  const replacements=new Map(),metrics={exterior:0,interior:0,materials:0}
  for(let y=0;y<A.h;y++)for(let x=0;x<A.w;x++){
    const i=y*A.w+x,c=key(A,x,y);if(!c)continue
    const near=[[1,0],[-1,0],[0,1],[0,-1]].map(([dx,dy])=>key(A,x+dx,y+dy))
    const isExterior=near.some(c=>!c||c===spec.shadow)
    let target=spec.base[c]
    if(spec.ink.includes(c)){
      if(isExterior){target=spec.edge(x,y,c,near);metrics.exterior++}
      else{target=spec.inner(x,y,c);metrics.interior++}
    }else if(target&&target!==c)metrics.materials++
    if(target&&target!==c)replacements.set(i,target)
  }
  // Horizontal runs keep exact original geometry. Existing SpriteForge drawing core writes every pixel.
  const steps=[]
  for(let y=0;y<A.h;y++)for(let x=0;x<A.w;){
   const c=replacements.get(y*A.w+x);if(!c){x++;continue}
   let end=x;while(end+1<A.w&&replacements.get(y*A.w+end+1)===c)end++
   steps.push({tool:'draw.stroke',args:{assetId,layerId,color:c,kind:'line',points:[[x,y],[end,y]]}});x=end+1
  }
  for(let j=0;j<steps.length;j+=100)await go('workflow.batch',{steps:steps.slice(j,j+100)})
  const after=(await go('render.preview',{assetId})).data,B=decode(bytes(after)),meta=(await go('asset.inspect',{assetId})).asset
  assert.equal(A.w,B.w);assert.equal(A.h,B.h);assert.deepEqual(meta.anchor,a.anchor);assert.deepEqual(meta.pivot,a.pivot);assert.deepEqual(meta.collision,a.collision)
  for(let i=0;i<A.w*A.h;i++){assert.equal(A.data[i*4+3],B.data[i*4+3]);assert.equal(hex(B,i),replacements.get(i)??hex(A,i))}
  for(const l of a.layers)assert.equal((await go('render.preview',{assetId,layerId:l.id})).data,sourceLayers[l.id])
  assert.equal((await go('render.preview',{assetId:a.id})).data,before)
  if(spec.role==='cart'){const l=a.layers.find(x=>x.name==='Editable canvas roof silhouette');assert.equal((await go('native_contour.inspect',{assetId,layerId:l.id})).editable,true)}
  const arc=await go('editable_asset.export',{assetId});assert.equal((await go('editable_asset.preview',{data:arc.data})).data,after)
  await writeFile(join(out,spec.role+'-selective.sfasset.zip'),bytes(arc.data));await writeFile(join(out,spec.role+'-before.png'),bytes(before));await writeFile(join(out,spec.role+'-after.png'),bytes(after))
  const board=bitmap(A.w*2+6,A.h);board.data.fill(Buffer.from(color('#768860')));blit(board,A,0,0);blit(board,B,A.w+6,0);await writeFile(join(out,spec.role+'-ab-4x.png'),png(resize(board,board.w*4,board.h*4)))
  ids.set(a.id,assetId);results[spec.role]={assetId,sourceId:a.id,width:A.w,height:A.h,anchor:meta.anchor,pivot:meta.pivot,collision:meta.collision,metrics,changedPixels:replacements.size,strokes:steps.length,sourceLayersExact:true,alphaExact:true,archiveExact:true}
 }
 const alt={...scene,props:scene.props.map(p=>ids.has(p.assetId)?{...p,assetId:ids.get(p.assetId)}:p)},afterScene=(await go('scene.stage.preview',{scene:alt})).data
 assert.equal((await go('scene.stage.preview',{scene})).data,originalScene)
 await writeFile(join(out,'scene-before.png'),bytes(originalScene));await writeFile(join(out,'scene-after.png'),bytes(afterScene))
 const A=decode(bytes(originalScene)),B=decode(bytes(afterScene)),board=bitmap(A.w*2+6,A.h);blit(board,A,0,0);blit(board,B,A.w+6,0);await writeFile(join(out,'scene-ab-native.png'),png(board))
 assert.equal(sha(await readFile(source)),sha(sourceBytes));await writeFile(join(out,'proof.json'),JSON.stringify({results,sourceFileUnchanged:true,originalSceneExact:true,notes:'Editable separate art-direction raster layer, not global nearest palette; original contour recipe remains independently editable (overlay must be reconsidered after geometry changes).'},null,2));console.log(results)
}finally{app.close()}
