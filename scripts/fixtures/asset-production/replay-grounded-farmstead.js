// A controlled actual SpriteForge scene A/B/C: same props/player, native old vs mature construction,
// then quiet terrain alternatives. No render outside production tools.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {studio} from '../../../sdk.js'
import {decode,bitmap,blit,png,bounds} from '../../../core/raster.js'
const spec=JSON.parse(await readFile(process.argv[2]??'sample/asset-production-pro/pilot14-farmstead-layout.json','utf8')),out=resolve(process.argv[3]??'output/pilot14-farmstead')
const sample=resolve('sample/asset-production-pro'),app=studio({database:':memory:'}),bytes=s=>Buffer.from(s,'base64'),sha=b=>createHash('sha256').update(b).digest('hex')
await mkdir(out,{recursive:true})
try{
 const projectId=(await app.call('project.create',{name:'Quiet farmstead · native material and scale study'})).result.id
 const run=(tool,args={})=>app.call(tool,{projectId,...args}),go=async(tool,args={})=>(await run(tool,args)).result
 await go('style.update',{patch:{name:'Quiet farmstead',primary:'Detailed pixel art',atmosphere:'Mature rustic village',perspective:'Three-quarter',lighting:'Upper left',shadow:'Lower right',pixelScale:1,worldScale:32,tileSize:32,locked:false}})
 const roles=new Map(),originals=new Map()
 async function restore(role,data){const pre=await run('editable_asset.preview',{data}),r=await go('editable_asset.restore',{data,fingerprint:pre.result.fingerprint,expectedVersion:pre.version});let a=(await go('asset.inspect',{assetId:r.assetId})).asset
  if(a.pixelScale===1&&a.tileSize===32&&(a.worldScale===1||a.perspective==='3/4 top-down')){await go('asset.update',{assetId:a.id,patch:{worldScale:32,perspective:'Three-quarter'}});a=(await go('asset.inspect',{assetId:a.id})).asset}
  assert.equal((await go('render.preview',{assetId:a.id})).data,pre.result.data);roles.set(role,a);originals.set(a.id,pre.result.data);return a.id}
 for(const [role,p] of Object.entries(spec.archives))await restore(role,(await readFile(p)).toString('base64'))
 const old=(await app.call('project.import_file',{data:(await readFile(join(sample,'pilot4/variant-families.spriteforge'))).toString('base64')})).result.id
 const oldArts=(await app.call('workspace.inspect',{projectId:old})).result.assets
 for(const name of ['Meadow broadleaf','Wind-bent alder','Twin-stem alder','Wind-swept alder','Meadow granite','Dwarf juniper']){
  const a=oldArts.find(x=>x.name===name);assert.ok(a);const archive=(await app.call('editable_asset.export',{projectId:old,assetId:a.id})).result;await restore(name,archive.data)
 }
 for(const n of ['woodland-fern','meadow-tuft','woodland-wildflower','woodland-bush'])await restore(n,(await readFile(join(sample,'pilot12-undergrowth',n+'.sfasset.zip'))).toString('base64'))
 // A sparse leafy vegetable cluster, native row of two plants authored as pixel
 // runs, independent editable shade/leaf layers; no AI bitmap, no scaling.
 const crop=(await go('asset.create',{name:'Young leafy garden row',width:32,height:18,category:'Garden'})).asset
 const shade=crop.layers[0].id;await go('layer.update',{assetId:crop.id,layerId:shade,patch:{name:'Ground contact'}})
 const leaf=(await go('layer.create',{assetId:crop.id,name:'Leaf clusters'})).layerId
 const dark='#45694B',mid='#5B7D50',light='#7C9765',tip='#9BB278',stem='#596b46',soil='#94775C'
 const shifts=[7,23],runs=[];const contact=[]
 for(const [i,x] of shifts.entries()){
  contact.push({x:x-3,y:14,length:7,color:soil},{x:x-2,y:15,length:5,color:soil})
  const off=i===0?0:1
  for(const [dx,y,len,c] of [[-1,5,2,light],[-4,6,3,mid],[0,6,3,light],[-5,7,4,light],[-1,7,5,mid],[-4,8,7,dark],[-3,9,7,mid],[-2,10,4,mid],[-1,11,2,stem],[-1,12,1,stem],[-3,6,1,tip],[1,5,1,tip]])runs.push({x:x+dx,y:y+off,length:len,color:c})
 }
 const compact=ops=>{const cells=Array.from({length:18},()=>Array(32).fill(null));for(const r of ops)for(let x=r.x;x<r.x+r.length;x++)cells[r.y][x]=r.color;const result=[];for(let y=0;y<18;y++)for(let x=0;x<32;){const color=cells[y][x];let z=x+1;while(z<32&&cells[y][z]===color)z++;if(color)result.push({x,y,length:z-x,color});x=z}return result};
 await go('draw.pixel_runs',{assetId:crop.id,layerId:shade,runs:compact(contact)});await go('draw.pixel_runs',{assetId:crop.id,layerId:leaf,runs:compact(runs)});await go('asset.update',{assetId:crop.id,patch:{worldScale:32,pixelScale:1,tileSize:32,perspective:'Three-quarter',pivot:[.5,15/18],anchor:[.5,15/18]}})
 roles.set('seedlings',(await go('asset.inspect',{assetId:crop.id})).asset);const cropPng=(await go('render.preview',{assetId:crop.id})).data;await writeFile(join(out,'seedling-row.png'),bytes(cropPng));const cropArchive=await go('editable_asset.export',{assetId:crop.id});await writeFile(join(out,'seedling-row.sfasset.zip'),bytes(cropArchive.data))
 // Use actual existing native movable scale reference, not a drawn measuring stick.
 const actor=await go('generator.create_character',{name:'Farmstead scale actor',archetype:'farmer',motion:'modular-study',facing:'down',actionPack:'standard',backpack:false,showScarf:false,feather:false,hood:'#526743',outfit:'#6c6755',skin:'#ceaa7f',hair:'#75533e'})
 const actorPixel=decode(bytes((await go('render.preview',{assetId:actor.assetId,frame:0})).data)),actorBounds=bounds(actorPixel)
 const grid=spec.grid,recipe={width:grid[0].length*32,height:grid.length*32,seed:97,edgeStrength:1,paths:spec.paths}
 async function surfaces(name,specs){const base={};for(const [key,files] of Object.entries(specs)){
  const ids=[];for(const [i,file] of files.entries())ids.push(await restore(name+'-'+key+'-'+i,(await readFile(file)).toString('base64')))
  base[key+'AssetId']=ids[0];base[key+'VariantAssetIds']=ids.slice(1)
 }
 const weights={foreground:specs.foreground.map((_,i)=>i?3:1),background:specs.background.map((_,i)=>i?3:1)}
 const map=await go('tileset.save',{baseTiles:{...base,variants:true,distribution:'quiet',variantWeights:weights,boundary:{mode:'organic',strength:1,seed:97}},grid,name:name+' · authored terrain'});assert.equal(map.validation.seams,0)
 const path=await go('terrain.path.save',{recipe,baseTiles:base,name:name+' · narrow yard trail'}),pathOverlay={assetId:path.assetId,layerId:path.asset.layers.find(l=>l.name==='Continuous path').id}
 const files=unzipSync(bytes((await go('terrain.path.export',{assetId:path.assetId})).data)),mask=decode(Buffer.from(files['path.png']))
 return {map,path,pathOverlay,mask}
 }
 const oldGround=await surfaces('Old quiet',spec.oldGround),newGround=await surfaces('Fine mature',spec.newGround)
 function place(list,mask){return list.map(p=>{const a=roles.get(p.role);assert.ok(a,p.role);const anchor=p.anchor??a.pivot.map((n,i)=>Math.round(n*(i?a.height:a.width))),footprints=p.footprints??[]
  for(const f of footprints)for(let y=Math.floor(p.y+f.dy-f.height/2);y<Math.ceil(p.y+f.dy+f.height/2);y++)for(let x=Math.floor(p.x+f.dx-f.width/2);x<Math.ceil(p.x+f.dx+f.width/2);x++){
   assert.ok(x>=0&&x<mask.w&&y>=0&&y<mask.h,p.role+' bounds');assert.equal(mask.data[(y*mask.w+x)*4+3],0,p.role+' footprint overlaps path')}
  return {assetId:a.id,x:p.x,y:p.y,anchor,...(footprints.length?{collisionFootprints:footprints}:{})}
 })}
 const scene=(surface,builds)=>({mapId:surface.map.assetId,pathOverlay:surface.pathOverlay,spawn:spec.spawn,player:{assetId:actor.assetId},blocked:[],props:place([...builds,...spec.decor],surface.mask)})
 const scenes=[scene(oldGround,spec.oldBuildings),scene(oldGround,spec.newBuildings),scene(newGround,spec.newBuildings)]
 const views=[];for(const [i,s] of scenes.entries()){
  const v=await go('scene.stage.preview',{scene:s});views.push(v);await writeFile(join(out,['a-old-buildings.png','b-mature-old-ground.png','c-mature-final.png'][i]),bytes(v.data))
 }
 const sourceA=decode(bytes(views[0].data)),sourceB=decode(bytes(views[1].data)),sourceC=decode(bytes(views[2].data)),board=bitmap(sourceA.w*3+16,sourceA.h)
 blit(board,sourceA,0,0);blit(board,sourceB,sourceA.w+8,0);blit(board,sourceC,2*(sourceA.w+8),0);await writeFile(join(out,'farmstead-abc.png'),png(board))
 const saved=await go('scene.stage.save',{scene:scenes[2],name:'Mature native farmstead with real actor'});assert.equal((await go('scene.stage.preview',{assetId:saved.assetId})).data,views[2].data)
 for(const [id,d]of originals)assert.equal((await go('render.preview',{assetId:id})).data,d)
 // The ephemeral A/B maps and old proof-only building copies are no longer
 // needed in the focused final project. User original files are untouched.
 await go('asset.delete',{assetId:oldGround.map.assetId});await go('asset.delete',{assetId:oldGround.path.assetId})
 for(const p of spec.oldBuildings){const a=roles.get(p.role);await go('asset.delete',{assetId:a.id})}
 const portable=await go('project.export_file');await writeFile(join(out,'mature-farmstead.spriteforge'),bytes(portable.data))
 const reopened=(await app.call('project.import_file',{data:portable.data})).result.id;assert.equal((await app.call('scene.stage.preview',{projectId:reopened,assetId:saved.assetId})).result.data,views[2].data)
 for(const t of ['godot','phaser'])await writeFile(join(out,t+'.zip'),bytes((await go('scene.stage.export',{assetId:saved.assetId,target:t})).data))
 const proof={sceneId:saved.assetId,actorVisibleSize:[actorBounds.w,actorBounds.h],actorCanvas:[actorPixel.w,actorPixel.h],props:scenes[2].props.length,footprints:scenes[2].props.reduce((n,p)=>n+(p.collisionFootprints?.length??0),0),nativeMap:[grid[0].length,grid.length],originalSourceExact:true,allNativePreview:true,portableExact:true,renderHashes:views.map(p=>sha(bytes(p.data))),seams:newGround.map.validation.seams}
 await writeFile(join(out,'proof.json'),JSON.stringify(proof,null,2)+'\n');console.log(JSON.stringify(proof))
}finally{app.close()}
