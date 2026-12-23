import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {join,resolve} from 'node:path'
import {studio} from '../../../sdk.js'
import {bitmap,blit,decode,png} from '../../../core/raster.js'
import {unzipSync} from 'fflate'

const out=resolve(process.argv[2]??'sample/asset-production-pro/pilot6-presets')
await mkdir(out,{recursive:true})
const app=studio({database:':memory:'})
try{
 const sourceFile='sample/asset-production-pro/pilot4/variant-families.spriteforge',source=await readFile(sourceFile)
 let projectId=(await app.call('project.import_file',{data:source.toString('base64')})).result.id
 const call=(tool,args={})=>app.call(tool,{projectId,...args})
 const assets=(await call('workspace.inspect')).result.assets
 const byName=new Map(assets.map(a=>[a.name,a]))
 function member(name){
  const a=byName.get(name);assert.ok(a,name)
  const anchor=a.pivot.map((n,i)=>Math.round(n*(i?a.height:a.width)))
  const c=a.collision;assert.ok(c)
  const width=Math.min(64,c.width-(c.width%2&&c.width>1?1:0)),height=Math.min(64,c.height-(c.height%2&&c.height>1?1:0))
  // Explicit integer-centered inset of original collision, never extend
  // artwork's authored foot plane to fit a scene's integer schema.
  const dx=Math.floor(c.x+c.width/2)-anchor[0],dy=Math.floor(c.y+c.height/2)-anchor[1]
  assert.ok(anchor[0]+dx-width/2>=c.x&&anchor[1]+dy-height/2>=c.y)
  assert.ok(anchor[0]+dx+width/2<=c.x+c.width&&anchor[1]+dy+height/2<=c.y+c.height)
  return {assetId:a.id,anchor,collisionFootprints:[{dx,dy,width,height}]}
 }
 const alde=['Wind-bent alder','Wind-swept alder','Twin-stem alder'].map(member)
 const slate=['Split Slate Strata Cluster','Shattered Slate Shards','Leaning Slate Fault Ridge'].map(member)
 const definitions=[
  {name:'Alder grove · open canopy',members:alde,settings:{radius:52,requestedCount:7,minSpacing:65,seed:126,maxNeighborDistance:130,allowedTerrain:['0']}},
  {name:'Slate outcrops · dispersed clusters',members:slate,settings:{radius:46,requestedCount:6,minSpacing:51,seed:137,maxNeighborDistance:120,allowedTerrain:['0']}}
 ]
 const sourceArt=new Map()
 const read=async assetId=>(await call('render.preview',{assetId})).result.data
 for(const d of definitions)for(const m of d.members)sourceArt.set(m.assetId,await read(m.assetId))
 // Create both named presets once, independently from either new map.
 const presets=[]
 for(const d of definitions){
  const v=(await call('workspace.inspect')).version
  const saved=await call('scene.prop_brush_preset.save',{...d,expectedVersion:v})
  assert.equal(saved.version,v+1)
  assert.ok(saved.result.preset.id)
  assert.equal(saved.result.preset.status,'ready')
  presets.push(saved.result.preset)
  assert.deepEqual(saved.result.preset.members,d.members)
  assert.deepEqual(saved.result.preset.settings,d.settings)
 }
 // The last preset is itself one undoable revision.
 await call('history.undo')
 assert.ok(!(await call('scene.prop_brush_preset.list')).result.presets.some(p=>p.id===presets[1].id))
 await call('history.redo')
 const listed=(await call('scene.prop_brush_preset.list')).result.presets
 assert.ok(presets.every(p=>listed.some(l=>l.id===p.id&&l.name===p.name)))
 const projectFile=(await call('project.export_file')).result.data
 const preMapExport=Buffer.from(projectFile,'base64')
 await writeFile(join(out,'saved-presets.spriteforge'),preMapExport)
 // Deliberately reopen saved project before replay on any map.
 projectId=(await app.call('project.import_file',{data:projectFile})).result.id
 for(const p of presets){
  const reopened=(await call('scene.prop_brush_preset.get',{presetId:p.id})).result.preset
  assert.equal(reopened.status,'ready');assert.deepEqual(reopened.members,p.members);assert.deepEqual(reopened.settings,p.settings);assert.equal(reopened.name,p.name)
 }
 function horizontalGrid(cols,rows,track){
  return Array.from({length:rows},(_,y)=>track.map((r,x)=>(
   y===r||y===r-1||(x>0&&track[x-1]===r-1&&y===r-2)||(x>0&&track[x-1]===r+1&&y===r+1))?'1':'0').join(''))
 }
 const gridA=horizontalGrid(16,12,[6,6,6,6,5,5,5,5,5,6,6,6,7,7,7,7])
 const verticalTrack=[8,8,8,8,9,9,9,10,10,10,9,9,9,8,8]
 const gridB=verticalTrack.map((c,y)=>Array.from({length:20},(_,x)=>(
  x===c||x===c-1||(y>0&&verticalTrack[y-1]===c-1&&x===c-2)||(y>0&&verticalTrack[y-1]===c+1&&x===c+1))?'1':'0').join(''))
 const maps=[
  {slug:'alder-meadow',name:'Alder meadow',grid:gridA,spawn:[1,6],seed:18,
   points:[[[66,114],[155,98],[249,108],[350,113],[458,150]],[[57,290],[156,268],[252,300],[350,321],[462,327]]]},
  {slug:'slate-crossing',name:'Slate crossing',grid:gridB,spawn:[8,1],seed:87,
   points:[[[425,115],[497,145],[480,251],[515,340],[431,420]],[[96,105],[170,180],[100,251],[165,335],[112,417]]]}
 ]
 const report=[]
 for(const map of maps){
  const mapId=(await call('tileset.save',{materialPair:'grass-soil',surface:'natural',preset:'project',seed:map.seed,grid:map.grid,name:map.name+' · 32px trail'})).result.assetId
  const scene={mapId,spawn:map.spawn,blocked:[],props:[]}
  const before=await call('scene.stage.preview',{scene})
  const initial=await call('scene.stage.save',{scene,name:map.name+' · before preset replay',expectedVersion:before.version})
  let draft=scene;const records=[]
  // Only scene and authored stroke path vary. Named preset settings/members
  // are loaded by the tool, not reconstructed or hand-placed.
  for(const [i,p] of presets.entries()){
   const args={presetId:p.id,scene:draft,points:map.points[i]}
   const preview=await call('scene.prop_brush_preset.preview',args)
   assert.equal(preview.version,initial.version)
   const replay=await call('scene.prop_brush_preset.preview',args)
   assert.equal(preview.result.data,replay.result.data);assert.deepEqual(preview.result.scene,replay.result.scene)
   const direct=await call('scene.prop_brush.preview',{scene:draft,points:map.points[i],members:p.members,...p.settings})
   assert.equal(preview.result.data,direct.result.data);assert.deepEqual(preview.result.scene,direct.result.scene)
   assert.deepEqual(preview.result.scene.props.slice(0,draft.props.length),draft.props)
   assert.equal(preview.result.placed,p.settings.requestedCount)
   const {data,...metrics}=preview.result
   records.push({presetId:p.id,name:p.name,points:map.points[i],metrics})
   draft=metrics.scene
  }
  const width=map.grid[0].length*32,height=map.grid.length*32,boxes=[]
  for(const p of draft.props){
   assert.equal(map.grid[Math.floor(p.y/32)][Math.floor(p.x/32)],'0')
   for(const f of p.collisionFootprints){
    const b={left:p.x+f.dx-f.width/2,right:p.x+f.dx+f.width/2,top:p.y+f.dy-f.height/2,bottom:p.y+f.dy+f.height/2}
    assert.ok(b.left>=0&&b.right<=width&&b.top>=0&&b.bottom<=height)
    for(let y=Math.floor(b.top/32);y<Math.ceil(b.bottom/32);y++)for(let x=Math.floor(b.left/32);x<Math.ceil(b.right/32);x++)assert.equal(map.grid[y][x],'0')
    assert.ok(!boxes.some(o=>b.left<o.right&&b.right>o.left&&b.top<o.bottom&&b.bottom>o.top))
    boxes.push(b)
   }
  }
  const connected=new Set([scene.spawn.join(',')]),q=[scene.spawn]
  while(q.length){
   const [x,y]=q.shift()
   for(const [nx,ny] of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]]){const k=nx+','+ny
    if(map.grid[ny]?.[nx]==='1'&&!connected.has(k)){connected.add(k);q.push([nx,ny])}
   }
  }
  assert.equal(connected.size,map.grid.join('').split('1').length-1)
  const final=await call('scene.stage.preview',{scene:draft})
  const saved=await call('scene.stage.save',{scene:draft,name:map.name+' · replayed saved presets',expectedVersion:initial.version})
  assert.equal(saved.version,initial.version+1)
  assert.equal((await call('scene.stage.preview',{assetId:saved.result.assetId})).result.data,final.result.data)
  await call('history.undo');await assert.rejects(call('scene.stage.preview',{assetId:saved.result.assetId}))
  await call('history.redo')
  assert.equal((await call('scene.stage.preview',{assetId:saved.result.assetId})).result.data,final.result.data)
  assert.equal((await call('scene.stage.preview',{assetId:initial.result.assetId})).result.data,before.result.data)
  const b=decode(Buffer.from(before.result.data,'base64')),a=decode(Buffer.from(final.result.data,'base64')),board=bitmap(b.w+a.w+8,a.h)
  blit(board,b,0,0);blit(board,a,b.w+8,0)
  await writeFile(join(out,map.slug+'-before.png'),Buffer.from(before.result.data,'base64'))
  await writeFile(join(out,map.slug+'-native.png'),Buffer.from(final.result.data,'base64'))
  await writeFile(join(out,map.slug+'-comparison.png'),png(board))
  for(const type of ['godot','phaser']){
   const exported=await call('scene.stage.export',{assetId:saved.result.assetId,target:type})
   const zip=Buffer.from(exported.result.data,'base64'),files=unzipSync(zip),prefix=type==='phaser'?'assets/':''
   const manifest=JSON.parse(Buffer.from(files[prefix+'scene.json']).toString())
   for(const [i,p] of manifest.props.entries()){
    const expected=draft.props[i];assert.deepEqual(p.anchor,expected.anchor);assert.deepEqual(p.collisionFootprints,expected.collisionFootprints)
    assert.deepEqual(Buffer.from(files[prefix+p.image]),Buffer.from(sourceArt.get(expected.assetId),'base64'))
   }
   await writeFile(join(out,map.slug+'-'+type+'.zip'),zip)
  }
  report.push({name:map.name,slug:map.slug,width,height,grid:map.grid,records,final:draft,connectedTrailCells:connected.size,savedAssetId:saved.result.assetId,originalAssetId:initial.result.assetId,finalData:final.result.data})
 }
 const savedProject=(await call('project.export_file')).result.data
 await writeFile(join(out,'two-map-preset-proof.spriteforge'),Buffer.from(savedProject,'base64'))
 projectId=(await app.call('project.import_file',{data:savedProject})).result.id
 for(const r of report){
  assert.equal((await call('scene.stage.preview',{assetId:r.savedAssetId})).result.data,r.finalData)
  delete r.finalData
 }
 for(const [id,original] of sourceArt)assert.equal(await read(id),original)
 for(const p of presets){
  const reopened=(await call('scene.prop_brush_preset.get',{presetId:p.id})).result.preset
  assert.equal(reopened.status,'ready');assert.deepEqual(reopened.settings,p.settings);assert.deepEqual(reopened.members,p.members)
 }
 assert.deepEqual(await readFile(sourceFile),source)
 await writeFile(join(out,'preset-proof.json'),JSON.stringify({sourceFile,presets,maps:report,exactSeedReplay:true,plainBrushParity:true,sourceUnchanged:true,connectedPaths:true,zeroOverlap:true},null,2))
 console.log(JSON.stringify({presets:presets.map(({id,name})=>({id,name})),maps:report.map(r=>({name:r.name,props:r.final.props.length,trailCells:r.connectedTrailCells,usage:r.records.map(x=>x.metrics.usage)})),exactSeedReplay:true,plainBrushParity:true,zeroOverlap:true}))
}finally{app.close()}
