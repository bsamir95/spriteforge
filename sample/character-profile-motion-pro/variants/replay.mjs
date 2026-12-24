import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,decode,png,resize,bounds} from '../../../core/raster.js'
import {profiles,dirs} from '../../character-balanced-body-pro/native-design.mjs'
import {recipes,appearanceMappings,details} from './recipes.mjs'
const here=new URL('./',import.meta.url),read=n=>fs.readFileSync(new URL(n,here)),put=(n,b)=>fs.writeFileSync(new URL(n,here),b),mkdir=n=>fs.mkdirSync(new URL(n,here),{recursive:true}),sha=b=>createHash('sha256').update(b).digest('hex'),data=r=>Buffer.from(r.data,'base64')
const source='../..'+'/character-balanced-body-pro/',rigs=JSON.parse(read(source+'qa/native-rig-proof.json')),proof={sourceSha256:rigs.sourceSha256,variants:[],nativeTileSize:16,geometryApplicability:'neutral bind-space; animated painted cels need per-pose replay and QA; palette mapping covers all painted cels'},steps=[],board=bitmap(32*4,recipes.length*32),basePath=source+'balanced-body-pro.spriteforge'
assert.equal(sha(read(basePath)),rigs.sourceSha256)
for(let i=0;i<board.data.length;i+=4)board.data.set([218,214,196,255],i)
const imageMap=bytes=>{const b=decode(bytes),map=new Map;for(let i=0;i<b.w*b.h;i++)if(b.data[i*4+3])map.set(i,'#'+Buffer.from(b.data.slice(i*4,i*4+3)).toString('hex'));return map}
for(const [ri,r] of recipes.entries()){
 const p=profiles.find(x=>x.id===r.profile),rig=rigs.profiles.find(x=>x.id===r.profile),src=read(source+rig.projectFile),e=new Engine(':memory:')
 try{
  assert.equal(sha(src),rig.sha256)
  const call=(tool,args)=>{const out=e.call(tool,args);assert.ok(out.ok,tool+': '+JSON.stringify(out.error));return out.result},projectId=call('project.import_file',{data:src.toString('base64')}).id,go=(tool,args={})=>call(tool,{projectId,...args}),inspect=id=>go('asset.inspect',{assetId:id}).asset,render=(assetId,layerId)=>data(go('render.preview',{assetId,frame:0,...(layerId?{layerId}:{})})),base=rig.group.dressed.set
  const clone=go('character.duplicate_direction_set',{assetId:base.down,name:r.id}).directionSet.members
  const manifest={id:r.id,profile:p.id,canvas:p.canvas,tileUnits:p.tileUnits,anchor:p.anchor,recipe:r,source:rig.projectFile,sourceHash:sha(src),sourceRetained:true,views:{}}
  mkdir(r.id+'/')
  for(const [di,dir]of dirs.entries()){
    const sourceId=base[dir],assetId=clone[dir],orig=inspect(sourceId),target=inspect(assetId),original=render(sourceId),sourceLayers=Object.fromEntries(orig.layers.map(l=>[l.name,render(sourceId,l.id)])),before=Object.fromEntries(target.layers.map(l=>[l.name,render(assetId,l.id)])),roles=Object.fromEntries(target.layers.map(l=>[l.name,l.id]))
    assert.deepEqual(Object.keys(sourceLayers),Object.keys(before));for(const k in before)assert.equal(sha(before[k]),sha(sourceLayers[k]))
    for(const prop of ['width','height','anchor','pivot','skeleton','pixelScale','tileSize','worldScale','perspective'])assert.deepEqual(target[prop],orig[prop],prop)
    const patches=details(r,p,dir,Object.fromEntries(Object.entries(sourceLayers).map(([k,v])=>[k,imageMap(v)])))
    const maps=appearanceMappings(r)
    for(const m of maps){const layerIds=m.roles.map(key=>roles[key]);assert.ok(layerIds.every(Boolean));go('palette.map_layers',{assetId,layerIds,mapping:m.mapping})}
    const stroke=[]
    for(const [role,points]of Object.entries(patches))for(const [index,color]of points){const [w]=p.canvas;stroke.push({tool:'draw.stroke',args:{assetId,layerId:roles[role],kind:'pencil',points:[[index%w,Math.floor(index/w)]],color}})}
    for(let n=0;n<stroke.length;n+=100)go('workflow.batch',{steps:stroke.slice(n,n+100)})
    const seen=[],changed=[],allowed=new Set([...maps.flatMap(m=>m.roles),...Object.keys(patches)])
    for(const l of target.layers){
     const a=decode(before[l.name]),b=decode(render(assetId,l.id));let differences=0,alphaDifferences=0
     for(let i=0;i<a.data.length;i+=4){if(a.data[i+3]!==b.data[i+3])alphaDifferences++;if(a.data.subarray(i,i+4).some((v,j)=>v!==b.data[i+j]))differences++}
     if(differences){assert.ok(allowed.has(l.name));changed.push({role:l.name,differences,alphaDifferences});if(l.name!=='Hair')assert.equal(alphaDifferences,0,'Anatomy alpha changed '+l.name)}
     if(!allowed.has(l.name))assert.deepEqual(a.data,b.data)
     assert.equal(sha(render(sourceId,orig.layers.find(x=>x.name===l.name).id)),sha(sourceLayers[l.name]))
     seen.push(l.name)
    }
    assert.equal(sha(render(sourceId)),sha(original))
    const ex=go('export.asset',{assetId,format:'png'}),bytes=data(ex),im=decode(bytes),out=inspect(assetId)
    assert.deepEqual(im.data,decode(render(assetId)).data);assert.deepEqual([im.w,im.h],p.canvas)
    for(const prop of ['width','height','anchor','pivot','skeleton','pixelScale','tileSize','worldScale','perspective'])assert.deepEqual(out[prop],orig[prop],prop)
    assert.equal(out.layers.length,orig.layers.length);assert.notEqual(sha(original),sha(bytes))
    // Original silhouette bottom and opaque limb raster preserved across every variant.
    const origB=bounds(decode(original)),newB=bounds(im);assert.equal(origB.y+origB.h,newB.y+newB.h)
    const name=r.id+'/'+dir+'.png';put(name,bytes);put(r.id+'/'+dir+'.json',data(go('export.asset',{assetId,format:'json'})))
    blit(board,im,di*32+Math.floor((32-im.w)/2),ri*32+32-im.h)
    manifest.views[dir]={assetId,sourceId,sourcePNG:sha(original),exportPNG:sha(bytes),bounds:newB,originalBounds:origB,layers:changed,untouchedRoles:seen.filter(x=>!allowed.has(x)),geometrySteps:stroke.length,png:name}
   }
   const project=data(go('project.export_file'));put(r.id+'/editable.spriteforge',project);manifest.project=r.id+'/editable.spriteforge';manifest.projectHash=sha(project)
   const reopened=call('project.import_file',{data:project.toString('base64')}).id
   for(const v of Object.values(manifest.views)){
     assert.equal(sha(data(call('render.preview',{projectId:reopened,assetId:v.assetId}))),v.exportPNG)
     assert.equal(sha(data(call('render.preview',{projectId:reopened,assetId:v.sourceId}))),v.sourcePNG)
   }
   manifest.reopenExact=true;assert.equal(sha(read(source+rig.projectFile)),rig.sha256);proof.variants.push(manifest)
   console.log(r.id,'four exported views, original layer hashes unchanged, dimensions and rig exact, portable reopen exact')
 }finally{e.store.db.close()}
}
assert.equal(sha(read(basePath)),rigs.sourceSha256);proof.sourceUnchanged=true
put('proof.json',JSON.stringify(proof,null,2));put('variants-1x.png',png(board));put('variants-4x.png',png(resize(board,board.w*4,board.h*4)))
