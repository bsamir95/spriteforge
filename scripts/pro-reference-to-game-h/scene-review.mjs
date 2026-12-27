import assert from 'node:assert/strict'
import fs from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {unzipSync} from 'fflate'
import {Engine} from '../../core/index.js'
import {selectProjectAssets} from '../../core/project-selection.js'
import {exportProjectFile} from '../../core/project-file.js'
import {decode,png,region,resize,bounds} from '../../core/raster.js'
const root='sample/pro-reference-to-game-h',out=process.argv[2]??join(root,'scene')
fs.mkdirSync(out,{recursive:true})
const e=new Engine(':memory:'),sha=b=>createHash('sha256').update(b).digest('hex'),bytes=s=>Buffer.from(s,'base64')
const call=(t,a={})=>{const r=e.call(t,a);assert.ok(r.ok,t+': '+r.error?.message);return r}
const get=id=>e.store.load(id).p
const sources=new Map()
function load(path){const data=fs.readFileSync(path);sources.set(path,sha(data));return call('project.import_file',{data:data.toString('base64')}).result.id}
try {
 const baseId=load('sample/pro-style-world-f/scene/village-base.spriteforge'),referenceId=load(join(root,'reviewed/H-visible-parts.spriteforge')),humanId=load('sample/pro-style-world-f/humans/humans-editable.spriteforge')
 const base=get(baseId),ref=get(referenceId),human=get(humanId),target=structuredClone(base),pilotId='659d2289-07c'
 const names=['smokehouse','winnower','pear-trellis']
 const refs=Object.fromEntries(names.map(n=>[n,Object.values(ref.assets).find(a=>a.name===n+' H visible parts')]))
 const humanA=human.assets[pilotId];assert.ok(humanA)
 const ids=Object.values(humanA.directionSet.members)
 const chosen=[...Object.values(refs).map(a=>a.id),...ids]
 for(const [source,selected] of [[ref,Object.values(refs).map(a=>a.id)],[human,ids]]){
  for(const k of ['palette','locked','materials','tileSize','pixelScale','worldScale','perspective','lighting','shadow'])assert.deepEqual(source.style[k],base.style[k])
  const selection=selectProjectAssets(source,selected,e.store)
  for(const [id,a] of Object.entries(selection.copy.assets)){assert.ok(!target.assets[id]);target.assets[id]={...structuredClone(a),projectId:target.id}}
  target.categories=[...new Set([...target.categories,...selection.copy.categories])]
 }
 target.name='H Reference to Game · draft review environment'
 const pid=call('project.import_file',{data:exportProjectFile(target,e.store.db).data}).result.id,go=(t,a={})=>call(t,{projectId:pid,...a}),p=()=>get(pid)
 const baseScene=Object.values(p().assets).find(a=>a.name==='Misli Meşə · village base')
 const scene=structuredClone(baseScene.sceneStage)
 scene.spawn=[6,7];scene.player={assetId:pilotId,walkSpeed:80,anchorMode:'authored'}
 const locations=[['smokehouse',116,172],['winnower',204,198],['pear-trellis',256,133]]
 const occupied=new Set(),placements=[]
 for(const [key,x,y] of locations){
  const a=p().assets[refs[key].id],anchor=a.anchor.map((v,i)=>Math.round(v*[a.width,a.height][i])),img=e.store.render(a)
  assert.deepEqual(img.data,e.store.render(refs[key]).data)
  assert.equal(a.pixelScale,1);assert.equal(a.worldScale,32)
  const collision=a.collision
  const spans=(start,n)=>n%2===0?(n<=64?[[start,n]]:[[start,64],[start+64,n-64]]):[[start,2*Math.ceil((n+1)/4)],[start+2*Math.ceil((n+1)/4)-1,n-2*Math.ceil((n+1)/4)+1]]
  const collisionFootprints=spans(collision.x,collision.width).flatMap(([cx,width])=>spans(collision.y,collision.height).map(([cy,height])=>({dx:cx+width/2-anchor[0],dy:cy+height/2-anchor[1],width,height})))
  const expected=new Set(),union=new Set();for(let yy=collision.y;yy<collision.y+collision.height;yy++)for(let xx=collision.x;xx<collision.x+collision.width;xx++)expected.add(yy*a.width+xx);for(const b of collisionFootprints)for(let yy=anchor[1]+b.dy-b.height/2;yy<anchor[1]+b.dy+b.height/2;yy++)for(let xx=anchor[0]+b.dx-b.width/2;xx<anchor[0]+b.dx+b.width/2;xx++)union.add(yy*a.width+xx);assert.deepEqual(union,expected)
  let n=0
  for(let yy=0;yy<img.h;yy++)for(let xx=0;xx<img.w;xx++)if(img.data[(yy*img.w+xx)*4+3]){
   const px=x-anchor[0]+xx,py=y-anchor[1]+yy,idx=py*640+px
   assert.ok(px>=0&&py>=0&&px<640&&py<448);assert.ok(!occupied.has(idx),'No prop overlay at native anchor');occupied.add(idx);n++
  }
  scene.props.push({assetId:a.id,x,y,anchor,collisionFootprints})
  placements.push({key,assetId:a.id,anchor,x,y,canvas:[a.width,a.height],collisionFootprints,opaque:n,exactSourceRgba:sha(img.data)})
 }
 const preview=go('scene.stage.preview',{scene}),sceneId=go('scene.stage.save',{scene,name:'H · actual native asset integration review',expectedVersion:preview.version}).result.assetId
 const result=go('scene.stage.preview',{assetId:sceneId}).result
 assert.equal(result.data,preview.result.data)
 const pic=decode(bytes(result.data));fs.writeFileSync(join(out,'native-map.png'),png(pic))
 const crop=region(pic,45,48,270,230);fs.writeFileSync(join(out,'native-review-crop.png'),png(crop));fs.writeFileSync(join(out,'native-review-crop-3x.png'),png(resize(crop,crop.w*3,crop.h*3)))
 const exportProof=[]
 for(const target of ['godot','phaser']){
  const zip=bytes(go('scene.stage.export',{assetId:sceneId,target}).result.data),files=unzipSync(zip),prefix=target==='phaser'?'assets/':''
  const meta=JSON.parse(Buffer.from(files[prefix+'scene.json']))
  if(target==='godot')assert.deepEqual(decode(Buffer.from(files['preview.png'])).data,pic.data)
  for(const [i,prop] of meta.props.entries()){const art=Buffer.from(files[prefix+prop.image]);assert.equal(sha(art),prop.sha256);assert.deepEqual(decode(art).data,e.store.render(p().assets[placements[i].assetId]).data)}
  fs.writeFileSync(join(out,target+'.zip'),zip)
  exportProof.push({target,sceneMetadata:sha(Buffer.from(files[prefix+'scene.json'])),fileCount:Object.keys(files).length,bytes:zip.length})
 }
 assert.equal(exportProof[0].sceneMetadata,exportProof[1].sceneMetadata)
 const portable=bytes(go('project.export_file').result.data);fs.writeFileSync(join(out,'H-reference-scene.spriteforge'),portable)
 const reopen=call('project.import_file',{data:portable.toString('base64')}).result.id,r=get(reopen)
 let frames=0,layers=0
 for(const id of chosen){const a=p().assets[id];for(let f=0;f<a.frames.length;f++){assert.deepEqual(e.store.render(r.assets[id],f).data,e.store.render(a,f).data);frames++;for(const l of a.layers){assert.deepEqual(e.store.render(r.assets[id],f,l.id).data,e.store.render(a,f,l.id).data);layers++}}}
 assert.equal(call('scene.stage.preview',{projectId:reopen,assetId:sceneId}).result.data,result.data)
 for(const [path,h] of sources)assert.equal(sha(fs.readFileSync(path)),h)
 fs.writeFileSync(join(out,'proof.json'),JSON.stringify({sceneId,placements,sourceInputs:[...sources],frames,layers,portableExact:true,exportProof,strictlyReviewDraft:true,collisionAuthored:true,runtimeTested:false},null,2)+'\n')
 console.log(JSON.stringify({sceneId,placements,frames,layers,exportProof},null,2))
}finally{e.store.db.close()}
