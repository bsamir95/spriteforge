import assert from 'node:assert/strict'
import {readFile,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {studio} from '../../../sdk.js'
const root=resolve(process.argv[2]??'sample/asset-production-pro'),base=join(root,'pilot13-buildings'),extended=join(root,'pilot13-buildings-extended')
const first=JSON.parse(await readFile(join(base,'module-proof.json'),'utf8')),second=JSON.parse(await readFile(join(extended,'extension-proof.json'),'utf8'))
const guide={
 'ground-shadow': ['shade','groundFoot',[64,100]],
 'wall-plaster': ['wall','frontEave',[58,52]],'wall-timber':['wall','frontEave',[58,52]],
 'roof-gable':['roof','frontEave',[58,52]],'roof-hipped':['roof','frontEave',[58,52]],'roof-barn':['roof','frontEave',[58,52]],
 'door-cottage':['door','doorThreshold',[58,94]],'door-barn':['door','doorThreshold',[58,94]],'door-shop':['door','doorThreshold',[66,94]],
 'windows-paired':['window','leftSill',[33,82]],'windows-shop':['window','displaySill',[38,87]],
 'awning-shop':['awning','awningCenter',[36,67]],'chimney-detail':['detail','chimneyBase',[95,26]],
 'annex-shadow':['shade','groundFoot',[32,78]],'annex-wall':['wall','annexEave',[29,36]],'annex-roof':['roof','annexEave',[29,36]],'annex-window':['window','sill',[12,28]],
 'stable-shadow':['shade','groundFoot',[80,100]],'stable-frame':['wall','stableEave',[75,51]],'stable-roof':['roof','stableEave',[75,51]],
 'stall-open':['bay','stallThreshold',[20,42]],'stall-hay':['bay','stallThreshold',[20,42]],'stable-post':['post','postFoot',[6,46]],
 'mill-shaft':['detail','braceRoot',[2,28]],'mill-wheel':['wheel','wheelHub',[31,35]]
}
const app=studio({database:':memory:'}),descriptors=[],rows=[]
try{
 for(const m of [...first.modules,...second.modules]){
  const g=guide[m.slug];assert.ok(g)
  const size=[m.w??first.width,m.h??first.height];assert.ok(g[2][0]<=size[0]&&g[2][1]<=size[1])
  descriptors.push({slug:m.slug,assetId:m.assetId,nativeSize:size,role:g[0],registrationPoint:{name:g[1],position:g[2]},pixelScale:1,worldScale:1,tileSize:32,perspective:'3/4 top-down'})
 }
 for(const [dir,name,builds,offset] of [[base,'building-modules.spriteforge',first.builds,0],[extended,'extended-modules.spriteforge',second.builds,3]]){
  const projectId=(await app.call('project.import_file',{data:(await readFile(join(dir,name))).toString('base64')})).result.id
  const version=(await app.call('workspace.inspect',{projectId})).version
  for(const [i,b] of builds.entries()){
   const used=[]
   const recipe={...b.recipe,parts:b.recipe.parts.map((part,j)=>{
    const slug=typeof b.parts[j]==='string'?b.parts[j]:b.parts[j].slug,g=guide[slug],sourceAnchor=g[2],x=part.x+sourceAnchor[0],y=part.y+sourceAnchor[1]
    used.push({slug,role:g[0],point:g[1],sourceAnchor,target:[x,y]})
    return {...part,sourceAnchor,x,y}
   })}
   const result=await app.call('modular_assembly.preview',{projectId,recipe,expectedVersion:version})
   assert.equal(result.version,version);assert.deepEqual(Buffer.from(result.result.data,'base64'),await readFile(join(dir,'composition-'+(i+offset)+'.png')))
   const pivot=recipe.pivot,rect=recipe.collision,footprints=[]
   for(let x=rect.x;x<rect.x+rect.width;){const width=Math.min(64,rect.x+rect.width-x);assert.equal(width%2,0);footprints.push({dx:x+width/2-pivot[0],dy:rect.y+rect.height/2-pivot[1],width,height:rect.height});x+=width}
   assert.ok(footprints.every(v=>Number.isInteger(v.dx)&&Number.isInteger(v.dy)&&v.width<=64&&v.height<=64))
   rows.push({name:recipe.name,sourceProject:name,recipe,registration:used,entry:b.threshold,footprints,anchorReplayMatchesNativePNG:true})
  }
 }
 const output={schemaVersion:1,scope:'Advisory artist-declared native registration points; not automatic semantic/socket matching',descriptors,builds:rows}
 await writeFile(join(extended,'native-module-registration.json'),JSON.stringify(output,null,2)+'\n')
 console.log('Six anchor-based real recipes produce exact original PNGs; 25 named native component registration points, explicit engine footprint partition.')
}finally{app.close()}
