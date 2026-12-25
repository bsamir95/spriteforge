// Source-only scene-zone planning, using the existing SDK brush for placement.
import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {studio} from '../../sdk.js'
import {decode,bitmap,blit,png} from '../../core/raster.js'

const bytes=s=>Buffer.from(s,'base64'), hash=b=>createHash('sha256').update(b).digest('hex')
const key=(x,y)=>x+','+y
const opaque=b=>{const p=[];for(let y=0;y<b.h;y++)for(let x=0;x<b.w;x++)if(b.data[(y*b.w+x)*4+3])p.push([x,y]);return p}
const placed=(p,pix)=>pix.map(([x,y])=>[p.x-p.anchor[0]+x,p.y-p.anchor[1]+y])
const rgb=(b,i)=>'#'+Buffer.from(b.data.slice(i,i+3)).toString('hex')
const set=(xs)=>new Set(xs.map(p=>key(...p)))
export function validateRecipe(recipe,grid,scene){
 assert.equal(recipe.version,1);assert.ok(Array.isArray(recipe.zones)&&recipe.zones.length<=12)
 const checkCells=cs=>{assert.ok(Array.isArray(cs));const out=set(cs);assert.equal(out.size,cs.length);assert.ok(cs.every(([x,y])=>Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&y<grid.length&&x<grid[0].length));return out}
 const quiet=checkCells(recipe.quietCells);checkCells(recipe.protectedCells)
 assert.ok(Number.isInteger(recipe.pathPadding)&&recipe.pathPadding>=0&&recipe.pathPadding<=16)
 assert.ok(Array.isArray(recipe.allowedTerrain)&&recipe.allowedTerrain.length>0&&recipe.allowedTerrain.every(v=>['0','1'].includes(v)))
 const members=new Set(recipe.members.map(v=>v.name));assert.equal(members.size,recipe.members.length)
 const names=new Set()
 for(const zone of recipe.zones){
  assert.ok(typeof zone.name==='string'&&!names.has(zone.name));names.add(zone.name)
  checkCells(zone.cells);assert.ok(Number.isInteger(zone.maxCount)&&zone.maxCount>=0&&zone.maxCount<=20)
  assert.ok(Number.isFinite(zone.density)&&zone.density>=0&&zone.density<=1)
  assert.ok(Number.isInteger(zone.seed)&&zone.seed>=0&&zone.seed<=2147483600)
  assert.ok(Number.isInteger(zone.radius)&&zone.radius>=1&&zone.radius<=256)
  assert.ok(Number.isInteger(zone.minSpacing)&&zone.minSpacing>=1&&zone.minSpacing<=256)
  assert.ok(zone.maxPerMember===undefined||Number.isInteger(zone.maxPerMember)&&zone.maxPerMember>=1&&zone.maxPerMember<=20)
  assert.ok(zone.members.every(v=>members.has(v))&&new Set(zone.members).size===zone.members.length)
  if(zone.maxCount>0){assert.ok(zone.members.length>0&&zone.points.length>0)}
  else {assert.ok(zone.cells.every(p=>quiet.has(key(...p))),'zero-count zone must be reserved')}
 }
 assert.ok(scene.spawn)
 assert.ok(!scene.pathOverlay&&!scene.player?.carry,'continuous path and carry protection are not supported by this source-only pilot')
 assert.ok(!scene.style&&!scene.props.some(p=>p.style),'linked style-family rasters must be explicitly resolved before planning')
}
export function isProtected(x,y,{width,height,tileSize,grid,allowedTerrain,quiet,protectedCells,pathPadding}){
 if(x<0||y<0||x>=width||y>=height)return true
 const cell=key(Math.floor(x/tileSize),Math.floor(y/tileSize))
 if(quiet.has(cell)||protectedCells.has(cell))return true
 // Protect actual map cells plus a conservative border, without inventing paths.
 for(let yy=Math.floor((y-pathPadding)/tileSize);yy<=Math.floor((y+pathPadding)/tileSize);yy++)
 for(let xx=Math.floor((x-pathPadding)/tileSize);xx<=Math.floor((x+pathPadding)/tileSize);xx++)
  if(grid[yy]?.[xx]!==undefined&&!allowedTerrain.includes(grid[yy][xx]))return true
 return false
}
export function candidateReason(prop,pixelMask,zone,context,used){
 if(prop.collision||prop.collisionFootprints)return 'collision'
 const zoneCells=set(zone.cells)
 for(const [x,y] of placed(prop,pixelMask)){
  if(isProtected(x,y,context))return 'protected'
  if(!zoneCells.has(key(Math.floor(x/context.tileSize),Math.floor(y/context.tileSize))))return 'zone'
  if(used.has(key(x,y)))return 'artOverlap'
 }
 return null
}
export async function plan(run,base,recipe,grid,members,occupied){
 validateRecipe(recipe,grid,base.scene)
 const context={width:base.width,height:base.height,tileSize:base.tileSize,grid,allowedTerrain:recipe.allowedTerrain,pathPadding:recipe.pathPadding,
  quiet:set(recipe.quietCells),protectedCells:set([...recipe.protectedCells,...base.scene.blocked,base.scene.spawn,...(base.scene.player?.field?.cells??[])])}
 let scene=structuredClone(base.scene);const used=new Set(occupied),records=[];const version=(await run('workspace.inspect')).version
 for(const zone of recipe.zones){
  const target=Math.min(zone.maxCount,Math.ceil(zone.cells.length*zone.density),32-scene.props.length)
  const record={name:zone.name,target,accepted:[],rejected:{}}
  records.push(record)
  for(let attempt=0;record.accepted.length<target&&attempt<3;attempt++){
   const family=zone.members.map(n=>members[n].member)
   const args={scene,members:family,points:zone.points,radius:zone.radius,requestedCount:Math.min(32,Math.max(target*2,4)),minSpacing:zone.minSpacing,seed:zone.seed+attempt,maxNeighborDistance:90,allowedCells:zone.cells,allowedTerrain:recipe.allowedTerrain,avoidPathOverlay:true}
   const r=await run('scene.prop_brush.preview',args);assert.equal(r.version,version)
   assert.deepEqual(r.result.scene.props.slice(0,scene.props.length),scene.props)
   const proposals=r.result.scene.props.slice(scene.props.length);if(!proposals.length){record.rejected.noBrushCandidate=(record.rejected.noBrushCandidate??0)+1;continue}
   for(const p of proposals){
   if(record.accepted.length>=target)break
   const item=Object.entries(members).find(([,v])=>v.member.assetId===p.assetId);assert.ok(item)
   const [name,member]=item,reason=zone.maxPerMember!==undefined&&record.accepted.filter(a=>a.name===name).length>=zone.maxPerMember?'memberCap':candidateReason(p,member.pixels,zone,context,used)
   if(reason){record.rejected[reason]=(record.rejected[reason]??0)+1;continue}
   placed(p,member.pixels).forEach(v=>used.add(key(...v)))
   scene.props.push(p);record.accepted.push({name,x:p.x,y:p.y,anchor:p.anchor})
   }
  }
 }
 assert.deepEqual({...scene,props:scene.props.slice(0,base.scene.props.length)},base.scene)
 return {scene,records,version,visiblePixels:used.size-occupied.size}
}

export async function pilot(recipe,out,runtimeArchiveDir){
 const src=await readFile(recipe.source);assert.equal(hash(src),recipe.sourceSha256)
 const app=studio({database:':memory:'})
 try {
  const projectId=(await app.call('project.import_file',{data:src.toString('base64')})).result.id
  const run=(tool,args={})=>app.call(tool,{projectId,...args}),go=async(tool,args={})=>(await run(tool,args)).result
  const base=await go('scene.stage.preview',{assetId:recipe.sceneId});assert.equal(hash(bytes(base.data)),recipe.sourceRenderSha256)
  const grid=(await go('asset.inspect',{assetId:base.scene.mapId})).asset.grid
  const style=(await go('style.get')).style;const palette=new Set(style.palette.map(x=>x.toLowerCase()))
  const members={},originals={};const occupied=new Set()
  for(const p of base.scene.props){
   originals[p.assetId]=(await go('render.preview',{assetId:p.assetId})).data
   placed(p,opaque(decode(bytes(originals[p.assetId])))).forEach(v=>occupied.add(key(...v)))
   for(const f of p.collisionFootprints??(p.collision?[{...p.collision,dx:0,dy:0}]:[])){
    for(let y=Math.floor(p.y+f.dy-f.height/2);y<Math.ceil(p.y+f.dy+f.height/2);y++)
    for(let x=Math.floor(p.x+f.dx-f.width/2);x<Math.ceil(p.x+f.dx+f.width/2);x++)occupied.add(key(x,y))
   }
  }
  for(const d of recipe.members){
   const data=(await readFile(join(recipe.assetDirectory,d.name+'.sfasset.zip'))).toString('base64')
   const pre=await run('editable_asset.preview',{data})
   assert.deepEqual(bytes(pre.result.data),await readFile(join(recipe.assetDirectory,d.name+'.png')))
   const id=(await go('editable_asset.restore',{data,fingerprint:pre.result.fingerprint,expectedVersion:pre.version})).assetId
   const a=(await go('asset.inspect',{assetId:id})).asset
   assert.equal(a.pixelScale,style.pixelScale);assert.deepEqual(a.pivot.map((v,i)=>Math.round(v*(i?a.height:a.width))),d.anchor)
   const orig=decode(bytes(pre.result.data)), mapping=Object.entries(recipe.paletteMap).map(([from,to])=>({from,to}))
   assert.ok(mapping.every(v=>palette.has(v.to)))
   await go('palette.map_layers',{assetId:id,layerIds:a.layers.map(l=>l.id),mapping})
   const after=decode(bytes((await go('render.preview',{assetId:id})).data))
   assert.deepEqual(opaque(orig),opaque(after),'alpha geometry preserved')
   for(let i=0;i<after.data.length;i+=4)if(after.data[i+3])assert.ok(palette.has(rgb(after,i)),rgb(after,i))
   members[d.name]={member:{assetId:id,anchor:d.anchor},pixels:opaque(after),colors:[...new Set(opaque(after).map(([x,y])=>rgb(after,(y*after.w+x)*4)))].sort(),layers:a.layers.length}
  }
  const first=await plan(run,base,recipe,grid,members,occupied)
  const again=await plan(run,base,recipe,grid,members,occupied)
  assert.deepEqual(first,again)
  assert.ok(first.scene.props.length>base.scene.props.length)
  const render=await run('scene.stage.preview',{scene:first.scene});assert.equal(render.version,first.version)
  const before=decode(bytes(base.data)),after=decode(bytes(render.result.data))
  assert.deepEqual([before.w,before.h],[after.w,after.h]);let changed=0
  const allNew=new Set(first.scene.props.slice(base.scene.props.length).flatMap(p=>placed(p,Object.values(members).find(m=>m.member.assetId===p.assetId).pixels).map(v=>key(...v))))
  for(let y=0;y<before.h;y++)for(let x=0;x<before.w;x++){let i=(y*before.w+x)*4;if(before.data.readUInt32BE(i)!==after.data.readUInt32BE(i)){assert.ok(allNew.has(key(x,y)));changed++}}
  assert.ok(changed>0)
  const saved=await go('scene.stage.save',{scene:first.scene,name:'Willow Market · zoned understory',expectedVersion:first.version})
  const result=await go('scene.stage.preview',{assetId:saved.assetId});assert.equal(result.data,render.result.data);assert.deepEqual(result.scene,first.scene)
  assert.equal((await go('scene.stage.preview',{assetId:recipe.sceneId})).data,base.data)
  for(const [assetId,data] of Object.entries(originals))assert.equal((await go('render.preview',{assetId})).data,data)
  assert.deepEqual((await go('style.get')).style,style)
  const portable=await go('project.export_file')
  const rp=(await app.call('project.import_file',{data:portable.data})).result.id
  const reopened=(await app.call('scene.stage.preview',{projectId:rp,assetId:saved.assetId})).result
  assert.equal(reopened.data,result.data);assert.deepEqual(reopened.scene,result.scene)
  const engine={}
  for(const target of ['godot','phaser']){
   const oldArchive=bytes((await go('scene.stage.export',{assetId:recipe.sceneId,target})).data)
   const nextArchive=bytes((await go('scene.stage.export',{assetId:saved.assetId,target})).data)
   const old=unzipSync(oldArchive),next=unzipSync(nextArchive)
   if(runtimeArchiveDir){await mkdir(runtimeArchiveDir,{recursive:true});await writeFile(join(runtimeArchiveDir,'before-'+target+'.zip'),oldArchive);await writeFile(join(runtimeArchiveDir,'after-'+target+'.zip'),nextArchive)}
   const prefix=target==='phaser'?'assets/':'', manifestName=prefix+'scene.json'
   const a=JSON.parse(Buffer.from(old[manifestName])),b=JSON.parse(Buffer.from(next[manifestName]))
   assert.deepEqual({...b,props:b.props.slice(0,a.props.length)},a)
   assert.ok(b.props.slice(a.props.length).every(p=>!p.collision&&!p.collisionFootprints))
   for(const n of Object.keys(old))if(n!==manifestName&&n!=='preview.png')assert.deepEqual(next[n],old[n],'export changed old entry '+n)
   engine[target]={manifestUnchangedExceptProps:true,baselineEntries:Object.keys(old).length,outputEntries:Object.keys(next).length,json:Object.keys(next).filter(n=>n.endsWith('.json')),runtimeExecuted:false}
  }
  if(out){await mkdir(out,{recursive:true});const board=bitmap(before.w*2+8,before.h);blit(board,before,0,0);blit(board,after,before.w+8,0)
   await Promise.all([writeFile(join(out,'before.png'),bytes(base.data)),writeFile(join(out,'after.png'),bytes(result.data)),writeFile(join(out,'comparison.png'),png(board))])
  }
  const report={source:recipe.source,sourceSha256:recipe.sourceSha256,beforeHash:hash(bytes(base.data)),afterHash:hash(bytes(result.data)),size:[before.w,before.h],originalProps:base.scene.props.length,newProps:first.scene.props.length-base.scene.props.length,changedPixels:changed,protectedAndExistingPixelsUnchanged:true,terrainPlayerCollisionUnchanged:true,sourceUnchanged:true,portableExact:true,seedReplayExact:true,memberSummary:Object.fromEntries(Object.entries(members).map(([k,v])=>[k,{layers:v.layers,colors:v.colors,opaquePixels:v.pixels.length}])),zones:first.records,engine}
  if(out)await writeFile(join(out,'proof.json'),JSON.stringify(report,null,2)+'\n')
  return report
 }finally{app.close()}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 const recipe=JSON.parse(await readFile(process.argv[2]??'sample/critic-refinement/scene-grammar/recipe.json','utf8'))
 console.log(JSON.stringify(await pilot(recipe,resolve(process.argv[3]??'sample/critic-refinement/scene-grammar'),process.argv[4]&&resolve(process.argv[4]))))
}
