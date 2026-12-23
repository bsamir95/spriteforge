// Explicit material-role palette comparison, on separate project copy only.
import assert from'node:assert/strict'
import{readFile,writeFile,mkdir}from'node:fs/promises'
import{resolve,join}from'node:path'
import{studio}from'../../../sdk.js'
import{decode,bitmap,blit,png}from'../../../core/raster.js'
const source=resolve(process.argv[2]??'/tmp/pilot19-gameplay-scene-final/gameplay-scale-village.spriteforge'),oldPng=resolve(process.argv[3]??'/tmp/pilot19-village-input.png'),out=resolve(process.argv[4]??'/tmp/pilot19-cart-palette-ab');await mkdir(out,{recursive:true})
// Existing village swatches selected from real woodpile, roof/plaster,
// window glass/stone, actor and foliage. Not nearest-color quantization.
const map={
 '#4d5942':'#53664c','#302e32':'#342a32','#4c5354':'#455d5e','#624a39':'#5d5143','#737d77':'#727368',
 '#8d6849':'#947153','#3d3737':'#51483e','#b58c5e':'#b18a64','#d9b07a':'#c8a478','#79563f':'#775a44',
 '#a6ad97':'#aaa18c','#395946':'#506f4f','#a0ac70':'#9bb278','#64804b':'#7c9765','#754b40':'#79534b',
 '#b3946d':'#a58b70','#b36f51':'#a87561','#cb9264':'#b27d65','#ac7053':'#9d6957','#e2b77f':'#c9a875',
 '#e5ca9a':'#cfb99a','#7a5145':'#8c5d51'
}
const native=decode(await readFile(oldPng)),colors=new Set()
for(let i=0;i<native.data.length;i+=4)if(native.data[i+3])colors.add('#'+native.data.subarray(i,i+3).toString('hex'))
assert.ok(Object.values(map).every(c=>colors.has(c)),'A target color is not visible in the old village')
assert.equal(new Set(Object.values(map)).size,Object.keys(map).length)
assert.ok(Object.values(map).every(c=>!Object.hasOwn(map,c)),'Sequential exact colors would cascade')
const app=studio({database:':memory:'});const bytes=s=>Buffer.from(s,'base64')
try{
 const projectId=(await app.call('project.import_file',{data:(await readFile(source)).toString('base64')})).result.id
 const go=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
 const assets=(await go('workspace.inspect')).assets,cart=assets.find(a=>a.name==='Canopied village handcart'),stage=assets.find(a=>a.name==='Pilot19 gameplay-scale market stop')
 const scene=(await go('asset.inspect',{assetId:stage.id})).asset.sceneStage,first=(await go('scene.stage.preview',{scene})).data
 const before=(await go('render.preview',{assetId:cart.id})).data,copy=await go('asset.duplicate',{assetId:cart.id,name:'Village palette handcart alternative'})
 for(const[from,to]of Object.entries(map))await go('palette.replace_color',{assetId:copy.assetId,from,to})
 const after=(await go('render.preview',{assetId:copy.assetId})).data,A=decode(bytes(before)),B=decode(bytes(after))
 let changed=0
 for(let i=0;i<A.data.length;i+=4){
   assert.equal(A.data[i+3],B.data[i+3])
   if(!A.data[i+3])continue
   const old='#'+A.data.subarray(i,i+3).toString('hex'),next='#'+B.data.subarray(i,i+3).toString('hex')
   assert.equal(next,map[old]);if(old!==next)changed++
 }
 const copyMeta=(await go('asset.inspect',{assetId:copy.assetId})).asset
 const contour=copyMeta.layers.find(l=>l.name==='Editable canvas roof silhouette')
 const contourInfo=await go('native_contour.inspect',{assetId:copy.assetId,layerId:contour.id})
 assert.equal(contourInfo.editable,false,'Recolored contour raster is stale and must not be silently regenerated')
 const alt={...scene,props:scene.props.map(p=>p.assetId===cart.id?{...p,assetId:copy.assetId}:p)},second=(await go('scene.stage.preview',{scene:alt})).data
 assert.equal((await go('scene.stage.preview',{scene})).data,first);assert.equal((await go('render.preview',{assetId:cart.id})).data,before)
 const beforeScene=decode(bytes(first)),afterScene=decode(bytes(second)),board=bitmap(beforeScene.w*2+8,beforeScene.h);blit(board,beforeScene,0,0);blit(board,afterScene,beforeScene.w+8,0)
 await writeFile(join(out,'cart-before.png'),bytes(before));await writeFile(join(out,'cart-alternative.png'),bytes(after));await writeFile(join(out,'scene-before.png'),bytes(first));await writeFile(join(out,'scene-alternative.png'),bytes(second));await writeFile(join(out,'scene-ab-native.png'),png(board))
 const archive=await go('editable_asset.export',{assetId:copy.assetId});assert.equal((await go('editable_asset.preview',{data:archive.data})).data,after)
 await writeFile(join(out,'cart-palette-alternative.sfasset.zip'),bytes(archive.data))
 const report={changed,originalExact:true,alphaExact:true,explicitOldSceneColors:Object.keys(map).length,staleContourRejected:true,alternativeOnly:true,map}
 await writeFile(join(out,'proof.json'),JSON.stringify(report,null,2));console.log(report)
}finally{app.close()}
