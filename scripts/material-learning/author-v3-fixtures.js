// Original native-size, editable diagnostic fixtures. Not production artwork.
// Three distinct hand-authored recipes; no randomized colour variants or copied assets.
import { mkdir,writeFile } from 'node:fs/promises'
import { resolve,join } from 'node:path'
import assert from 'node:assert/strict'
import {studio} from '../../sdk.js'
const out=resolve(process.argv[2]??'sample/material-learning-pro/v3-fixtures')
await mkdir(out,{recursive:true})
const app=studio({database:':memory:'})
const projectId=(await app.call('project.create',{name:'Material V3 independent diagnostic fixtures'})).result.id
const go=async(tool,args={})=>{const r=await app.call(tool,{projectId,...args});assert.ok(r.ok,r.error?.message);return r.result}
const p=(color,...points)=>({kind:'polygon',filled:true,color,points})
const l=(color,...points)=>({kind:'pencil',color,points})
const r=(color,x,y,w,h)=>({kind:'rectangle',filled:true,color,points:[[x,y],[x+w-1,y+h-1]]})
const fixtures=[
 {slug:'wash-basin',name:'Glazed square wash basin (validation fixture)',w:36,h:32,layers:[
  ['Glazed ceramic basin',[
   p('#493e43',[4,9],[25,5],[31,10],[30,21],[13,27],[5,23]),
   p('#596e82',[5,10],[25,6],[30,11],[29,21],[13,26],[6,22]),
   p('#7b9ca7',[6,11],[25,7],[29,11],[12,16]),
   p('#b6c5b7',[7,11],[24,8],[26,11],[12,14]),
   p('#506474',[11,17],[28,12],[27,20],[14,25],[11,23]),
   p('#7590a0',[6,12],[11,17],[11,23],[7,21]),
   l('#d3dac6',[9,10],[21,8]),l('#95aaa5',[13,18],[15,18],[15,23])
  ]],
  ['Standing water (out of scope)',[
   p('#415467',[13,12],[24,9],[26,11],[14,14]),l('#79a6a9',[16,12],[20,11])
  ]]
 ]},
 {slug:'mortar-bowl',name:'Ochre ceramic mortar and wooden pestle (test fixture)',w:40,h:32,layers:[
  ['Wooden pestle',[
   p('#44333b',[22,13],[27,4],[30,3],[33,6],[32,10],[27,17]),
   p('#a87848',[23,14],[28,5],[31,4],[32,6],[30,11],[26,15]),
   l('#ded29a',[29,5],[27,8],[25,12])
  ]],
  ['Ochre ceramic mortar',[
   p('#51373d',[4,12],[8,8],[18,6],[28,8],[33,12],[31,19],[27,25],[25,27],[12,27],[7,22]),
   p('#a26043',[5,13],[10,10],[24,9],[32,13],[29,20],[25,25],[13,26],[8,21]),
   p('#d29f6c',[5,13],[9,10],[16,8],[25,8],[32,13],[26,16],[13,17]),
   p('#77463e',[10,13],[15,10],[24,10],[28,12],[22,14],[14,15]),
   p('#bd7955',[7,17],[14,18],[26,17],[28,20],[24,25],[14,25],[9,21]),
   p('#8c5046',[23,18],[30,16],[28,21],[25,24],[24,26],[19,26]),
   l('#e2bd86',[8,13],[11,11],[16,10]),l('#e2bd86',[11,19],[12,23]),l('#64453f',[13,26],[24,26])
  ]]
 ]},
 {slug:'iron-kettle',name:'Sooted iron kettle with cloth sleeve (test fixture)',w:40,h:36,layers:[
  ['Forged iron handle spout and body',[
   p('#373644',[10,14],[9,8],[12,3],[21,2],[26,5],[28,11],[27,14],[24,14],[24,9],[21,6],[15,6],[12,9],[13,14]),
   l('#737d8f',[10,9],[12,5],[16,4],[21,4],[24,6]),
   p('#373644',[6,17],[3,14],[3,10],[6,8],[10,15],[15,17]),
   p('#667584',[4,11],[6,10],[10,16],[7,17]),
   p('#373644',[10,15],[16,11],[23,11],[28,15],[31,21],[30,26],[27,31],[13,32],[8,27],[7,22]),
   p('#4d5462',[11,15],[16,13],[23,13],[27,16],[30,22],[28,27],[25,30],[14,30],[9,26],[8,22]),
   p('#737a87',[10,18],[15,14],[23,14],[26,18],[23,22],[14,24],[10,23]),
   p('#484650',[23,22],[29,21],[28,27],[24,30],[14,30],[11,28]),
   l('#b2b8b5',[12,18],[14,16],[18,16]),l('#868a89',[10,24],[12,26],[17,26]),r('#35323e',16,10,7,2)
  ]],
  ['Coarse cloth sleeve',[
   p('#63484b',[14,3],[20,2],[23,3],[23,7],[20,6],[14,7],[13,6]),
   l('#b28c72',[15,4],[21,3]),l('#89685b',[17,3],[17,6]),l('#876559',[20,3],[20,5])
  ]]
 ]}
]
try {
 await go('style.update',{patch:{locked:false,pixelScale:1,tileSize:32,worldScale:32,renderer:'pixel'}})
 for(const f of fixtures){
  const {asset}=await go('asset.create',{name:f.name,width:f.w,height:f.h,category:'Diagnostic'})
  for(const [i,[name,ops]] of f.layers.entries()){
   const lid=i?(await go('layer.create',{assetId:asset.id,name})).layerId:asset.layers[0].id
   if(!i)await go('layer.update',{assetId:asset.id,layerId:lid,patch:{name}})
   await go('workflow.batch',{steps:ops.map(o=>({tool:'draw.stroke',args:{assetId:asset.id,layerId:lid,...o}}))})
  }
  await go('asset.update',{assetId:asset.id,patch:{description:'Original hand-authored native-grid diagnostic fixture; not production art.',pixelScale:1,worldScale:32,perspective:'Three-quarter'}})
  const png=(await go('render.preview',{assetId:asset.id})).data
  const archive=(await go('editable_asset.export',{assetId:asset.id})).data
  assert.equal((await go('editable_asset.preview',{data:archive})).data,png)
  await writeFile(join(out,f.slug+'.png'),Buffer.from(png,'base64'))
  await writeFile(join(out,f.slug+'.sfasset.zip'),Buffer.from(archive,'base64'))
 }
} finally { await app.close() }
