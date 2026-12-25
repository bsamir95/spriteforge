import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createRequire} from 'node:module'
const repo=process.argv[2]??process.cwd(),out=process.argv[3]??join(repo,'output','seasonal-wetland-pilot');fs.mkdirSync(out,{recursive:true})
const {Engine}=await import(pathToFileURL(join(repo,'core/index.js')).href),{bitmap,blit,resize,decode,png}=await import(pathToFileURL(join(repo,'core/raster.js')).href)
const require=createRequire(join(repo,'package.json')), {unzipSync}=require('fflate'),{PNG}=require('pngjs')
const sourcePath=join(repo,'sample/blank-asset-benchmark/wetland/rustwater-wetland.spriteforge'),source=fs.readFileSync(sourcePath)
const sha=b=>createHash('sha256').update(b).digest('hex'),put=(name,b)=>fs.writeFileSync(join(out,name),b),encoded=im=>PNG.sync.write({width:im.w,height:im.h,data:im.data},{filterType:-1,deflateLevel:9})
const e=new Engine(':memory:'),call=(t,args)=>{const r=e.call(t,args);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result},projectId=call('project.import_file',{data:source.toString('base64')}).id,go=(t,o={})=>call(t,{projectId,...o}),get=id=>e.store.load(projectId).p.assets[id]
const sourceSceneId='23c0f928-d7f',reedId='df4f8d4d-04d',bloomId='dae0ac36-990'
const initial=structuredClone(e.store.load(projectId).p),original=structuredClone(get(sourceSceneId).sceneStage),profile=go('style.get').style
const oldHashes=Object.fromEntries(Object.values(initial.assets).map(a=>[a.id,sha(e.store.render(a,0).data)]))
const ink='#342a32',dark='#694936',mid='#896047',rust='#b47b52',wheat='#d9a36a',straw='#eac58a',cream='#f1d79a',pale='#d1c5b0',green='#3e6548',leaf='#58804d',bright='#a9bc72',deep='#28483d'
function planner(w,h){
 const cells=Array.from({length:h},()=>Array(w).fill(null))
 const dot=(x,y,c)=>{assert.ok(x>=0&&x<w&&y>=0&&y<h);cells[y][x]=c}
 const line=(c,...ps)=>{for(let i=1;i<ps.length;i++){const [x,y]=ps[i-1],[u,v]=ps[i],n=Math.max(Math.abs(u-x),Math.abs(v-y));for(let j=0;j<=n;j++)dot(Math.round(x+(u-x)*j/(n||1)),Math.round(y+(v-y)*j/(n||1)),c)}}
 const poly=(c,ps)=>{for(let y=0;y<h;y++)for(let x=0;x<w;x++){let yes=false;for(let i=0,j=ps.length-1;i<ps.length;j=i++){const [a,b]=ps[i],[d,f]=ps[j];if((b>y+.5)!==(f>y+.5)&&x+.5<(d-a)*(y+.5-b)/(f-b)+a)yes=!yes}if(yes)dot(x,y,c)}}
 const runs=()=>{let out=[];for(let y=0;y<h;y++)for(let x=0;x<w;){let z=x+1,c=cells[y][x];while(z<w&&cells[y][z]===c)z++;if(c)out.push({x,y,length:z-x,color:c});x=z}return out}
 return {dot,line,poly,runs}
}
function rasterRuns(im){let result=[];for(let y=0;y<im.h;y++)for(let x=0;x<im.w;){let i=(y*im.w+x)*4,v=im.data.readUInt32LE(i),n=x+1;while(n<im.w&&im.data.readUInt32LE((y*im.w+n)*4)===v)n++;if(im.data[i+3]){assert.equal(im.data[i+3],255);result.push({x,y,length:n-x,color:'#'+im.data.subarray(i,i+3).toString('hex')})}x=n}return result}
function drawReed(b,style){
 if(style==='standing'){
  b.poly(dark,[[14,31],[9,24],[4,12],[6,14],[10,21],[16,30]])
  b.line(wheat,[5,14],[8,21],[12,27])
  b.poly(mid,[[17,31],[18,22],[23,18],[26,18],[23,21],[20,28],[20,31]])
  b.line(wheat,[25,19],[21,23],[19,29])
  b.line(dark,[11,31],[10,16],[10,8]);b.line(wheat,[12,30],[11,17],[11,8])
  b.line(mid,[16,30],[17,18],[17,7]);b.line(wheat,[17,29],[18,17],[18,6])
  b.line(dark,[21,31],[23,23],[23,18]);b.line(straw,[22,30],[24,23],[24,18])
  b.poly(dark,[[8,7],[9,4],[12,4],[13,7],[12,13],[9,14],[8,11]])
  b.poly(rust,[[9,5],[11,5],[12,8],[11,12],[9,12]])
  b.line(wheat,[9,6],[9,9])
  // One broken open seed head, irregular cream fibers, connected stem.
  b.poly(mid,[[15,4],[17,2],[19,3],[21,6],[20,8],[20,12],[17,13],[15,10]])
  b.poly(pale,[[15,4],[16,3],[18,4],[18,2],[20,3],[20,5],[22,5],[21,7],[22,8],[19,9],[18,8],[16,10],[15,8]])
  b.line(cream,[16,5],[17,6],[19,5]);b.dot(20,7,straw);b.dot(17,9,straw)
  b.line(dark,[16,32],[12,29],[8,30],[3,28]);b.line(rust,[4,28],[9,29],[14,31])
  b.poly(mid,[[13,31],[14,25],[17,21],[18,23],[16,27],[16,32]])
  b.line(straw,[17,23],[15,28],[15,31])
 }else{
  b.poly(dark,[[12,31],[9,27],[4,23],[2,17],[5,20],[9,23],[15,30]])
  b.line(rust,[3,19],[7,24],[11,28])
  b.poly(mid,[[15,31],[18,23],[22,21],[27,22],[24,24],[21,26],[18,32]])
  b.line(wheat,[25,22],[21,24],[18,29])
  b.line(dark,[11,31],[13,17],[15,8]);b.line(wheat,[12,30],[14,16],[16,8])
  b.poly(dark,[[13,7],[14,3],[17,2],[19,5],[18,11],[16,13],[13,11]])
  b.poly(rust,[[14,7],[15,4],[17,4],[18,6],[17,10],[15,11]])
  b.line(wheat,[15,5],[14,8])
  b.line(mid,[20,31],[20,20],[19,13]);b.line(straw,[21,30],[21,20],[20,13])
  b.poly(pale,[[17,12],[18,9],[21,8],[23,11],[24,12],[22,15],[19,15],[17,14]])
  b.line(cream,[18,11],[20,10],[22,11]);b.dot(22,13,wheat)
  b.line(dark,[16,32],[11,24],[9,16]);b.line(wheat,[10,16],[11,20],[14,26])
  b.line(mid,[17,30],[12,31],[6,29]);b.line(straw,[7,28],[12,29],[17,31])
 }
}
function fadeBloom(b){
 // Senescing pad: missing lobe and torn edge; flower removed, not recolored.
 b.poly(deep,[[4,13],[6,9],[10,8],[16,8],[21,10],[23,14],[18,15],[15,13],[17,18],[13,20],[8,19],[5,17]])
 b.poly(leaf,[[5,13],[7,10],[11,9],[17,9],[21,12],[22,13],[17,14],[14,12],[15,18],[12,19],[8,18],[6,16]])
 b.poly(mid,[[4,13],[7,11],[8,13],[8,15],[10,16],[11,19],[8,18],[6,17]])
 b.poly(bright,[[7,10],[11,9],[15,9],[16,10],[13,11],[9,11]])
 b.line(rust,[5,13],[6,14],[6,16],[9,17]);b.line(green,[14,12],[12,13],[9,15])
 // Separate small split, folded remnant, not a surviving standing blossom.
 b.poly(dark,[[17,17],[20,15],[23,16],[25,18],[24,20],[20,20]])
 b.poly(rust,[[18,17],[20,16],[23,17],[24,18],[22,19],[20,19]])
 b.line(wheat,[20,16],[21,16],[23,17])
}
const variants=[],operations=[]
function author(name,src,variantFn){
 const old=get(src),{assetId,asset}=go('asset.create',{name,width:old.width,height:old.height,category:'Nature'})
 go('asset.update',{assetId,patch:{anchor:old.anchor,pivot:old.pivot,pixelScale:old.pixelScale,worldScale:old.worldScale,tileSize:old.tileSize,perspective:old.perspective,description:'Original late-autumn native wetland vegetation; same anchor as summer'}})
 const water=asset.layers[0].id;go('layer.update',{assetId,layerId:water,patch:{name:'Water contact (source exact)'}})
 const waterImage=e.store.render(old,0,old.layers[0].id);go('draw.pixel_runs',{assetId,layerId:water,runs:rasterRuns(waterImage)})
 const vegetation=go('layer.create',{assetId,name:'Senescent plant structure'}).layerId,b=planner(old.width,old.height);variantFn(b);let runs=b.runs()
 go('draw.pixel_runs',{assetId,layerId:vegetation,runs});const made=get(assetId);assert.deepEqual(made.anchor,old.anchor);assert.deepEqual(e.store.render(made,0,water),waterImage)
 const before=e.store.render(old,0),after=e.store.render(made,0);let oldOnly=0,newOnly=0,changed=0,alpha=0;const allowed=new Set(profile.palette.map(c=>c.toLowerCase()))
 for(let i=0;i<after.data.length;i+=4){const oa=before.data[i+3],na=after.data[i+3];if(oa&&!na)oldOnly++;if(!oa&&na)newOnly++;if(na){alpha++;assert.equal(na,255);assert.ok(allowed.has('#'+after.data.subarray(i,i+3).toString('hex')))}if(before.data.readUInt32LE(i)!==after.data.readUInt32LE(i))changed++}
 assert.ok(oldOnly>0&&newOnly>0,'Seasonal variants must change silhouette, not just color')
 operations.push({assetId,name,sourceId:src,runCount:runs.length,sourceWaterLayerExact:true,oldOnly,newOnly,changed,visiblePixels:alpha,layerCount:2,sha256:sha(after.data)})
 variants.push([src,assetId]);put(name+'.png',encoded(after));return assetId
}
const reeds=[author('Autumn reed standing',reedId,b=>drawReed(b,'standing')),author('Autumn reed broken',reedId,b=>drawReed(b,'broken'))]
const fade=author('Autumn lily remnant',bloomId,fadeBloom)
const scene=structuredClone(original),edits=[]
for(let i=0,ri=0;i<scene.props.length;i++){let q=scene.props[i];if(q.assetId===reedId){const to=reeds[ri++%2];edits.push({index:i,oldId:q.assetId,to});q.assetId=to}else if(q.assetId===bloomId){edits.push({index:i,oldId:q.assetId,to:fade});q.assetId=fade}}
assert.equal(edits.length,7)
const saved=go('scene.stage.save',{scene,name:'Rustwater wetland · late-autumn vegetation state'}),newId=saved.assetId,newScene=get(newId)
assert.deepEqual(newScene.sceneStage,scene);assert.equal(scene.mapId,original.mapId);assert.deepEqual(scene.blocked,original.blocked);assert.deepEqual(scene.spawn,original.spawn);assert.deepEqual(scene.pathOverlay,original.pathOverlay)
for(let i=0;i<scene.props.length;i++){const {assetId:before,...rest}=original.props[i],{assetId:after,...next}=scene.props[i];assert.deepEqual(rest,next);if(!edits.some(x=>x.index===i))assert.equal(before,after)}
const a=e.store.render(get(sourceSceneId),0),b=e.store.render(newScene,0),map=e.store.render(get(scene.mapId),0)
const mask=bitmap(a.w,a.h)
for(const edit of edits){const p=original.props[edit.index];for(const id of [edit.oldId,edit.to]){const r=e.store.render(get(id),0);blit(mask,r,p.x-p.anchor[0],p.y-p.anchor[1])}}
let changes=0,unchanged=0,outside=0;for(let i=0;i<a.data.length;i+=4){const diff=a.data.readUInt32LE(i)!==b.data.readUInt32LE(i);if(diff){changes++;if(!mask.data[i+3])outside++}else unchanged++}assert.equal(outside,0)
assert.ok(changes>0)
for(const [id,oldAsset]of Object.entries(initial.assets)){assert.deepEqual(get(id),oldAsset);assert.equal(sha(e.store.render(get(id),0).data),oldHashes[id])}
const beforeZip=unzipSync(Buffer.from(go('scene.stage.export',{assetId:sourceSceneId,target:'godot'}).data,'base64')),afterZip=unzipSync(Buffer.from(go('scene.stage.export',{assetId:newId,target:'godot'}).data,'base64')),pa=unzipSync(Buffer.from(go('scene.stage.export',{assetId:sourceSceneId,target:'phaser'}).data,'base64')),pb=unzipSync(Buffer.from(go('scene.stage.export',{assetId:newId,target:'phaser'}).data,'base64'))
for(const n of ['terrain.png','atlas.png','tileset.json','map.json'])assert.deepEqual(beforeZip[n],afterZip[n])
for(const n of ['assets/atlas.png','assets/tileset.json','assets/map.json']){assert.ok(pa[n],n);assert.deepEqual(pa[n],pb[n])}
const parse=(z,n)=>JSON.parse(Buffer.from(z[n]).toString()),ma=parse(beforeZip,'scene.json'),mb=parse(afterZip,'scene.json'),pma=parse(pa,'assets/scene.json'),pmb=parse(pb,'assets/scene.json')
for(const [before,after]of [[ma,mb],[pma,pmb]]){assert.deepEqual(before.blocked,after.blocked);assert.deepEqual(before.spawn,after.spawn);assert.equal(before.terrainSha256,after.terrainSha256);for(let i=0;i<before.props.length;i++){const {assetId:oa,sha256:os,...o}=before.props[i],{assetId:na,sha256:ns,...n}=after.props[i];assert.deepEqual(o,n);if(!edits.some(x=>x.index===i)){assert.equal(os,ns);assert.equal(oa,na)}}}
const bytes=Buffer.from(go('project.export_file').data,'base64'),reopen=call('project.import_file',{data:bytes.toString('base64')}).id,reopened=e.store.load(reopen).p;for(const id of [sourceSceneId,newId,...variants.map(x=>x[1])]){assert.deepEqual({...reopened.assets[id],projectId:get(id).projectId},get(id));assert.deepEqual(e.store.render(reopened.assets[id],0),e.store.render(get(id),0))}
assert.equal(sha(fs.readFileSync(sourcePath)),sha(source))
const board=bitmap(a.w*2,a.h);blit(board,a,0,0);blit(board,b,a.w,0);put('summer-autumn-native.png',encoded(board));put('autumn-native.png',encoded(b))
const art=bitmap(30*6,36);for(const [i,[src,dst]]of variants.entries()){blit(art,e.store.render(get(src),0),i*60,0);blit(art,e.store.render(get(dst),0),i*60+30,0)}
put('assets-native.png',encoded(art));put('assets-4x.png',encoded(resize(art,art.w*4,art.h*4)))
put('editable.spriteforge',bytes)
const proof={scope:'Explicit late-autumn vegetation scene variant, no calendar, no season runtime or generalized swap tool. Original map, water, material, blocked, anchors, source unchanged.',sourceHash:sha(source),newArchiveHash:sha(bytes),sourceSceneId,newId,operations,edits,oldAssetsProtected:Object.keys(oldHashes).length,sceneChangedPixels:changes,sceneUnchangedPixels:unchanged,outsideEdits:outside,blocked:scene.blocked.length,terrainHash:sha(map.data),engineExportsExactTerrain:true,engineRuntime:false,portableReopenExact:true,references:['https://plants.usda.gov/DocumentLibrary/plantguide/pdf/pg_tyla.pdf','https://www.rhs.org.uk/plants/waterlilies/growing-guide']}
put('proof.json',JSON.stringify(proof,null,2));console.log(JSON.stringify(proof));e.store.db.close()
