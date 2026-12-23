import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {studio} from '../../../sdk.js'
import {decode,resize,png} from '../../../core/raster.js'
import {unzipSync} from 'fflate'

// Original study palette; no third-party image inputs. This program accepts
// native editable archives drawn separately via SpriteForge's documented tools.
export const palette=['#342A32','#503C42','#694936','#896047','#B47B52','#D9A36A','#EAC58A','#51505B','#6B6870','#8A8580','#ADA49A','#D1C5B0','#28483D','#3E6548','#58804D','#79A15A','#A9BC72','#633E49','#94534D','#BD7459','#DE9B70','#31535A','#47777C','#70A2A0','#A4C7B8','#B18B52','#E0B969','#F1D79A']
const specs={
 house:{x:135,y:136,collision:{width:64,height:32}},
 tree:{x:53,y:108,collision:{width:10,height:12}},
 rock:{x:340,y:62,collision:{width:28,height:17}},
 well:{x:254,y:129,collision:{width:30,height:24}},
 cart:{x:232,y:203,collision:{width:44,height:24}},
 fence:{x:90,y:230,collision:{width:32,height:6}},
}
// Purposefully understated surface textures for *prop scale testing*, not a
// new Terrain Pro deliverable. Identical outermost pixels keep the base tile
// wrapping seamless; all marks are native draw.stroke operations.
const groundMarks=[[5,7,7,7],[6,6,6,8],[20,9,22,9],[21,7,21,9],[15,21,17,21],[16,20,16,22],[27,27,28,27],[3,23,4,23]]
const soilMarks=[[4,6,8,6],[5,7,7,7],[20,14,22,14],[14,26,17,26],[26,5,27,5],[7,22,8,22]]
async function baseTile(call,name,color,marks,detail){
 const {asset}=await call('asset.create',{name,width:32,height:32,category:'Terrain'})
 const layerId=asset.layers[0].id
 await call('draw.stroke',{assetId:asset.id,layerId,kind:'rectangle',filled:true,color,points:[[0,0],[31,31]]})
 for(const [x,y,u,v] of marks)await call('draw.stroke',{assetId:asset.id,layerId,kind:'line',color:detail,points:[[x,y],[u,v]]})
 return asset.id
}
async function main(){
 const manifestPath=process.argv[2],out=resolve(process.argv[3]??'output/asset-production')
 assert.ok(manifestPath,'Provide JSON manifest of six native .sfasset.zip paths')
 const options=process.argv.slice(4)
 const configAt=options.indexOf('--scene-config')
 assert.ok(configAt===-1||options[configAt+1],'--scene-config requires a JSON file')
 const config=configAt===-1?null:JSON.parse(await readFile(options[configAt+1],'utf8'))
 const inputs=JSON.parse(await readFile(manifestPath,'utf8'))
 const slug=config?.slug??'willow-court'
 assert.match(slug,/^[a-z0-9][a-z0-9-]{0,63}$/)
 const sceneName=config?.name??'Willow Court'
 const roles=config?.placements?Object.keys(inputs):Object.keys(specs)
 assert.ok(roles.length>=1&&roles.length<=12,'1–12 native archives required')
 if(config){
  assert.ok(Array.isArray(config.placements)&&config.placements.length&&config.placements.length<=32,
   '1–32 authored scene placements required')
  for(const role of roles){assert.match(role,/^[a-z0-9][a-z0-9-]{0,63}$/);assert.ok(config.placements.some(p=>p.role===role),role+' not placed')}
  for(const place of config.placements)assert.ok(roles.includes(place.role),'Unknown role: '+place.role)
 }
 await mkdir(out,{recursive:true})
 const app=studio({database:':memory:'})
 try{
 const projectId=(await app.call('project.create',{name:sceneName+' · original native prop study'})).result.id
 const call=async(tool,args={})=>(await app.call(tool,{projectId,...args})).result
 await call('style.update',{patch:{name:sceneName+' study',primary:'Detailed pixel art',atmosphere:'Cozy rustic',
  perspective:'Three-quarter',lighting:'Upper left',shadow:'Lower right',pixelScale:1,worldScale:32,tileSize:32,outline:1,outlineColor:palette[0],palette,locked:false,materials:{grass:['#28483D','#3E6548','#58804D','#79A15A'],soil:['#694936','#896047','#B47B52','#D9A36A']}}})
 const props=[],records=[]
 for(const role of roles){
  const def=specs[role]
  const entry=inputs[role];assert.ok(entry?.archive,role+' archive not supplied')
  const b=await readFile(entry.archive),data=b.toString('base64')
  const preview=await app.call('editable_asset.preview',{projectId,data})
  assert.ok(preview.result.metadata.layerCount>=2,role+' requires editable layers')
  if(entry.png)assert.deepEqual(Buffer.from(preview.result.data,'base64'),await readFile(entry.png),role+' native PNG parity')
  const restored=await call('editable_asset.restore',{data,fingerprint:preview.result.fingerprint,expectedVersion:preview.version})
  const rendered=await call('render.preview',{assetId:restored.assetId})
  assert.equal(rendered.data,preview.result.data,role+' editable restore exact rendered pixels')
  const {width,height,pivot}=preview.result.metadata
  const anchor=[Math.round(pivot[0]*width),Math.round(pivot[1]*height)]
  if(!config)props.push({assetId:restored.assetId,...def,anchor})
  records.push({role,assetId:restored.assetId,name:preview.result.metadata.name,width,height,anchor,layerCount:preview.result.metadata.layerCount,archiveSha256:preview.result.fingerprint})
  await writeFile(join(out,role+'.png'),Buffer.from(rendered.data,'base64'))
  await writeFile(join(out,role+'.sfasset.zip'),b)
 }
 let kitReview=null
 if(config?.review){
  const byRole=Object.fromEntries(records.map(r=>[r.role,r.assetId]))
  const items=Object.entries(config.review).map(([role,ranges])=>{
   assert.ok(byRole[role],'Unknown review role: '+role)
   return {assetId:byRole[role],...ranges}
  })
  assert.equal(items.length,records.length,'All imported roles need review ranges')
  kitReview=await call('quality.review_prop_kit',{items})
  await writeFile(join(out,'kit-review.json'),JSON.stringify(kitReview,null,2))
 }
 const grass=await baseTile(call,'Study ground (not a new terrain preset)','#58804D',groundMarks,'#3E6548')
 const path=await baseTile(call,'Study earthy path','#B47B52',soilMarks,'#D9A36A')
 const grid=config?.grid??[
 '000000000000','000000000000','000000000000','000000000000',
 '111100000000','111111111111','000111111111','000000110000',
 '000000110000','000000000000']
 const drafted=options.includes('--natural-backdrop')?{materialPair:'grass-soil',surface:'natural',preset:'project',seed:73,grid}:{baseTiles:{foregroundAssetId:path,backgroundAssetId:grass,variants:true},grid}
 const terrain=await call('tileset.preview',drafted)
 assert.equal(terrain.validation.status,'Passed')
 const {assetId:mapId}=await call('tileset.save',{...drafted,name:sceneName+' scale-check ground'})
 // Reuse selected originals in the native scene to evaluate modular fit and
 // repeated scenery. The six unique assets remain exactly the artist exports.
 if(config){
  const byRole=Object.fromEntries(records.map(r=>[r.role,r]))
  for(const {role,x,y,collision,collisionFootprints} of config.placements){
   const {assetId,anchor}=byRole[role]
   props.push({assetId,x,y,anchor,...(collision?{collision}:{}),...(collisionFootprints?{collisionFootprints}:{})})
  }
 }else{
  const byRole=Object.fromEntries(records.map((r,i)=>[r.role,props[i]]))
  const placeAgain=(role,x,y)=>props.push({...byRole[role],x,y})
  placeAgain('tree',332,145);placeAgain('rock',42,212)
  placeAgain('fence',122,230);placeAgain('fence',154,230);placeAgain('fence',186,230)
 }
 const scene={mapId,spawn:config?.spawn??[1,5],blocked:config?.blocked??[],props}
 const preview=await app.call('scene.stage.preview',{projectId,scene})
 const saved=await call('scene.stage.save',{scene,name:sceneName+' · scale-check scene',expectedVersion:preview.version})
 const reopened=await call('scene.stage.preview',{assetId:saved.assetId})
 assert.equal(reopened.data,preview.result.data)
 const raw=Buffer.from(reopened.data,'base64'),im=decode(raw)
 await writeFile(join(out,slug+'-native.png'),raw)
 await writeFile(join(out,slug+'-2x.png'),png(resize(im,im.w*2,im.h*2)))
 const godot=await call('scene.stage.export',{assetId:saved.assetId,target:'godot'})
 const phaser=await call('scene.stage.export',{assetId:saved.assetId,target:'phaser'})
 for(const [name,bundle] of [['godot',godot],['phaser',phaser]]){
  const entries=unzipSync(Buffer.from(bundle.data,'base64'))
  const prefix=name==='phaser'?'assets/':''
  const meta=JSON.parse(Buffer.from(entries[prefix+'scene.json']).toString('utf8'))
  assert.equal(meta.props.length,props.length)
  for(const [i,entry] of meta.props.entries()){
   assert.deepEqual(entry.anchor,props[i].anchor)
   const role=records.find(r=>r.assetId===props[i].assetId).role
   assert.deepEqual(Buffer.from(entries[prefix+entry.image]),await readFile(join(out,role+'.png')))
  }
  await writeFile(join(out,slug+'-'+name+'.zip'),Buffer.from(bundle.data,'base64'))
 }
 const project=await call('project.export_file')
 const imported=(await app.call('project.import_file',{data:project.data})).result.id
 const after=await app.call('scene.stage.preview',{projectId:imported,assetId:saved.assetId})
 assert.equal(after.result.data,reopened.data,'Full scene project reopen exact native pixels')
 await writeFile(join(out,config?slug+'.spriteforge':'Willow-Court.spriteforge'),Buffer.from(project.data,'base64'))
 await writeFile(join(out,'manifest.json'),JSON.stringify({purpose:'Native props at real game scale; simple backdrop, not terrain quality benchmark',palette,scene,records,...(kitReview?{kitReview}: {})},null,2))
 console.log(JSON.stringify({scene:scene.props.length,assets:records,preview:[im.w,im.h]},null,2))
 }finally{app.close()}
}
main()
