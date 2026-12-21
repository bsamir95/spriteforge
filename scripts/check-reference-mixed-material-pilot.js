import assert from 'node:assert/strict'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {studio} from '../sdk.js'
import {bitmap,color,decode,get,png,set} from '../core/raster.js'

const sdk=studio({database:':memory:'})
const out=process.argv[2]
let projectId
const run=(tool,args={})=>sdk.call(tool,{projectId,...args})
const image=data=>decode(Buffer.from(data,'base64'))
try {
  projectId=(await run('project.create',{name:'Rail switch · reference holdout'})).result.id
  const {asset}=(await run('asset.create',{name:'Rail switch',width:32,height:32})).result
  const base={assetId:asset.id,layerId:asset.layers[0].id}
  const truth=bitmap(32,32),guard=bitmap(32,32),woodTruth=bitmap(32,32)
  const paint=async(x,y,w,h,ink,label)=>{
    await run('draw.stroke',{...base,kind:'rectangle',filled:true,points:[[x,y],[x+w-1,y+h-1]],color:ink})
    for(let v=y;v<y+h;v++)for(let u=x;u<x+w;u++){
      set(truth,u,v,color(label==='metal'?'#ffffffff':'#00000000'))
      set(guard,u,v,color(label==='guard'?'#ffffffff':'#00000000'))
      set(woodTruth,u,v,color([darkWood,wood,lightWood].includes(ink)?'#ffffffff':'#00000000'))
    }
  }
  const [d,m1,m2,l]=['#203749','#396579','#507f93','#9cc0cc']
  const ink='#262837',wood='#9b644b',lightWood='#d29b60',darkWood='#674940'
  for(const args of [
    [7,26,19,3,ink],[8,24,17,4,darkWood],[10,23,5,5,wood],[19,23,4,4,wood],
    [8,10,17,14,ink],[9,10,15,13,wood],[9,10,15,2,lightWood],
    [9,22,15,1,darkWood],[13,14,1,7,darkWood],[18,13,1,9,darkWood],
    [8,7,8,4,ink],[9,5,6,6,ink],[10,4,4,1,ink],
    [9,7,6,3,d,'metal'],[10,5,4,4,m1,'metal'],[10,6,4,2,m2,'metal'],[10,5,3,1,l,'metal'],
    [16,15,7,6,ink],[17,16,5,4,m2,'metal'],[17,19,5,1,m1,'metal'],
    [18,16,3,1,l,'metal'],[21,18,1,2,d,'metal'],
    [11,16,2,1,m2,'guard'],[20,13,2,1,m2,'guard'],
  ]) await paint(...args)
  const original=(await run('render.preview',{assetId:asset.id})).result.data
  const {asset:flat}=(await run('image.import',{name:'Rail switch PNG reference',png:original})).result
  const ref={assetId:flat.id,layerId:flat.layers[0].id}, tones=[d,m1,m2,l]
  const box=(x,y,width,height,combine='replace')=>run('selection.create_mask',{assetId:flat.id,mode:'rectangle',x,y,width,height,combine})
  const corners=[[11,16],[20,13]]
  for(const [x,y] of corners){await box(x,y,2,1);await run('protected_regions.save',{assetId:flat.id,name:'Retain original fastener '+x})}
  await run('selection.create_mask',{assetId:flat.id,mode:'clear'})
  const before=(await run('workspace.inspect')).version
  const seed={...ref,x:11,y:6,additionalAnchors:[[19,17]],exclude:[14,18]}
  const match=(mask)=>{
    const counts={intended:0,hit:0,spill:0,protectedSpill:0}
    for(let at=3;at<truth.data.length;at+=4){
      if(truth.data[at])counts.intended++
      if(mask?.data[at]){if(truth.data[at])counts.hit++;else counts.spill++;if(guard.data[at])counts.protectedSpill++}
    }
    return counts
  }
  const assisted=(await run('reference_part.preview',seed)).result
  const guided=match(assisted.mask?image(assisted.mask):null)
  assert.equal((await run('workspace.inspect')).version,before)
  const unsupported=(await run('reference_part.preview',{...seed,withinSelection:true,addColors:tones})).result
  assert.equal(unsupported.reason,'incompatible-refinement','never add without a user mask')
  await box(8,4,16,18)
  const guarded=(await run('reference_part.preview',{...seed,withinSelection:true,addColors:tones})).result
  assert.equal(guarded.status,'candidate')
  assert.equal(guarded.refinement.addedPixels,0,'negative seed inside user mask must veto added colors')
  assert.ok(guarded.refinement.blockedPixels>0)
  // Exclude the wood field from the drawn bounds while retaining both positive marks and protected hardware.
  await box(14,18,1,1,'subtract')
  const boundedPixels=(await run('render.preview',{assetId:flat.id,selection:true})).result.data
  const boundedVersion=(await run('workspace.inspect')).version
  const bounded={...seed,withinSelection:true}
  const boundedBase=(await run('reference_part.preview',bounded)).result
  const recipe={...bounded,addColors:tones}
  const colorPass=await run('reference_part.preview',recipe)
  assert.equal(colorPass.result.status,'candidate')
  assert.equal((await run('workspace.inspect')).version,boundedVersion)
  const boundedBaseline=match(image(boundedBase.mask))
  const boundedWithColors=match(image(colorPass.result.mask))
  assert.deepEqual([boundedBaseline.hit,boundedBaseline.spill],[28,0])
  assert.deepEqual([boundedWithColors.hit,boundedWithColors.spill,boundedWithColors.protectedSpill],[46,0,0])
  await assert.rejects(run('reference_part.select',{...bounded,fingerprint:colorPass.result.fingerprint,expectedVersion:colorPass.version}),e=>e.code==='CONFLICT')
  const confirmed=await run('reference_part.select',{...recipe,fingerprint:colorPass.result.fingerprint,expectedVersion:colorPass.version})
  assert.equal(confirmed.version,colorPass.version+1)
  assert.equal((await run('render.preview',{assetId:flat.id,selection:true})).result.data,colorPass.result.mask)
  await run('history.undo')
  assert.equal((await run('render.preview',{assetId:flat.id,selection:true})).result.data,boundedPixels)
  assert.equal((await run('render.preview',{assetId:flat.id})).result.data,original)
  // Buyer-visible fallback: choose both plate swatches, then exclude the known same-ink hardware.
  await box(8,4,16,18)
  await run('selection.keep_colors',{...ref,colors:tones})
  for(const [x,y] of corners)await box(x,y,2,1,'subtract')
  const reviewedMask=image((await run('render.preview',{assetId:flat.id,selection:true})).result.data)
  const reviewed=match(reviewedMask)
  assert.equal(reviewed.hit,reviewed.intended)
  assert.equal(reviewed.spill,0)
  const splitArgs={...ref,name:'Metal faceplates'}
  const draft=await run('reference_component.preview',splitArgs)
  assert.deepEqual(draft.result.metrics,{selectedPixels:reviewed.hit,protectedPixels:0})
  const split=await run('reference_component.apply',{...splitArgs,fingerprint:draft.result.fingerprint,expectedVersion:draft.version})
  const render=async id=>(await run('render.preview',{assetId:id})).result.data
  assert.equal(await render(split.result.assetId),original)
  await run('layer.update',{assetId:split.result.assetId,layerId:ref.layerId,patch:{name:'Wood body and retained hardware'}})
  const {profile}=(await run('style_profile.export')).result
  profile.style.materials.metal=['#3d2633','#714353','#a87570','#e2bba0']
  profile.style.materials.wood=['#584838','#735538','#a1774c','#d5ad71']
  profile.style.palette=[...profile.style.materials.metal,...profile.style.materials.wood];profile.style.locked=true
  const accept=await run('style_profile.preview',{profile})
  await run('style_profile.apply',{profile,fingerprint:accept.result.fingerprint,expectedVersion:accept.version})
  const ramp={assetId:split.result.assetId,layerId:split.result.layerId,sourceColors:tones,projectMaterial:'metal'}
  const p=await run('material_ramp.preview',ramp)
  assert.equal(p.result.metrics.changedPixels,reviewed.intended)
  assert.deepEqual(p.result.projectRamp.slots,[1,2,3,4])
  const a=await run('material_ramp.apply',{...ramp,fingerprint:p.result.fingerprint,expectedVersion:p.version})
  const first=a.result.assetId
  assert.equal(await render(flat.id),original)
  assert.equal(await render(first),p.result.after)
  const woodRef={assetId:first,layerId:ref.layerId}
  await run('selection.create_mask',{assetId:first,mode:'rectangle',x:7,y:5,width:19,height:24})
  await run('selection.keep_colors',{...woodRef,colors:[darkWood,wood,lightWood]})
  const woodMask=image((await run('render.preview',{assetId:first,selection:true})).result.data)
  let woodTarget=0
  for(let at=3;at<woodTruth.data.length;at+=4){
    assert.equal(!!woodMask.data[at],!!woodTruth.data[at])
    if(woodTruth.data[at])woodTarget++
  }
  const woodRamp={...woodRef,sourceColors:[darkWood,wood,lightWood],projectMaterial:'wood'}
  const woodPreview=await run('material_ramp.preview',woodRamp)
  assert.equal(woodPreview.result.metrics.changedPixels,woodTarget)
  assert.deepEqual(woodPreview.result.projectRamp.slots,[1,3,4])
  const second=await run('material_ramp.apply',{...woodRamp,fingerprint:woodPreview.result.fingerprint,expectedVersion:woodPreview.version})
  const id=second.result.assetId
  assert.equal(await render(id),woodPreview.result.after)
  assert.equal(await render(flat.id),original)
  const pre=image(original),metalImage=image(p.result.after),post=image(woodPreview.result.after)
  let bodyOther=0,transparent=0,protectedPixels=0
  for(let y=0;y<32;y++)for(let x=0;x<32;x++){
    const pix=get(pre,x,y),after=get(post,x,y)
    assert.equal(pix[3],after[3])
    if(!get(truth,x,y)[3]&&!get(woodTruth,x,y)[3]){assert.deepEqual(pix,after);if(pix[3])bodyOther++;else transparent++}
    if(get(truth,x,y)[3])assert.deepEqual(after,get(metalImage,x,y))
    if(get(guard,x,y)[3])protectedPixels++
  }
  const archive=(await run('project.export_file')).result
  const editable=(await run('editable_asset.export',{assetId:id})).result
  const fresh=studio({database:':memory:'})
  try {
    const reopened=(await fresh.call('project.import_file',{data:archive.data})).result.id
    const saved=await fresh.call('asset.inspect',{projectId:reopened,assetId:id})
    const pngOut=(await fresh.call('export.asset',{projectId:reopened,assetId:id,format:'png'})).result.data
    assert.deepEqual(saved.result.asset.layers.map(l=>l.name),['Wood body and retained hardware','Metal faceplates'])
    assert.deepEqual(image(pngOut).data,post.data)
    const blank=(await fresh.call('project.create',{name:'Standalone kit test'})).result.id
    const probe=await fresh.call('editable_asset.preview',{projectId:blank,data:editable.data})
    const restored=(await fresh.call('editable_asset.restore',{projectId:blank,data:editable.data,fingerprint:probe.result.fingerprint,expectedVersion:probe.version})).result.assetId
    const reloaded=(await fresh.call('asset.inspect',{projectId:blank,assetId:restored})).result.asset
    assert.deepEqual(reloaded.layers.map(l=>l.name),saved.result.asset.layers.map(l=>l.name))
    assert.equal((await fresh.call('protected_regions.list',{projectId:blank,assetId:restored})).result.regions.length,2)
    const restoredPNG=(await fresh.call('export.asset',{projectId:blank,assetId:restored,format:'png'})).result.data
    assert.deepEqual(image(restoredPNG).data,post.data)
    await fresh.call('layer.update',{projectId:blank,assetId:restored,layerId:reloaded.layers[1].id,patch:{visible:false}})
    const hidden=image((await fresh.call('render.preview',{projectId:blank,assetId:restored})).result.data)
    for(let y=0;y<32;y++)for(let x=0;x<32;x++){
      if(get(truth,x,y)[3])assert.equal(get(hidden,x,y)[3],0)
      else assert.deepEqual(get(hidden,x,y),get(post,x,y))
    }
    // Separate ambiguity check: introduce the exact approved ink outside both picked islands,
    // once inside the user box and once outside. Neither is protected.
    const probeProject=(await fresh.call('project.create',{name:'Disconnected approved ink holdout'})).result.id
    const stage=(tool,args)=>fresh.call(tool,{projectId:probeProject,...args})
    const paintVariant=image(original)
    set(paintVariant,10,20,color(m2));set(paintVariant,27,10,color(m2))
    const probeAsset=(await stage('image.import',{name:'Disconnected alias',png:png(paintVariant).toString('base64')})).result.asset
    const probeId=probeAsset.id
    for(const [x,y] of corners){
      await stage('selection.create_mask',{assetId:probeId,mode:'rectangle',x,y,width:2,height:1})
      await stage('protected_regions.save',{assetId:probeId,name:'Preserve hardware '+x})
    }
    await stage('selection.create_mask',{assetId:probeId,mode:'rectangle',x:8,y:4,width:16,height:18})
    await stage('selection.create_mask',{assetId:probeId,mode:'rectangle',x:14,y:18,width:1,height:1,combine:'subtract'})
    const probeArgs={...recipe,assetId:probeId,layerId:probeAsset.layers[0].id}
    const ambiguity=(await stage('reference_part.preview',probeArgs)).result
    assert.equal(ambiguity.status,'candidate')
    const ambiguityMask=image(ambiguity.mask)
    const disconnected={insideScope:get(ambiguityMask,10,20)[3]>0,outsideScope:get(ambiguityMask,27,10)[3]>0}
    assert.deepEqual(disconnected,{insideScope:false,outsideScope:false})
    assert.deepEqual(match(ambiguityMask),boundedWithColors)
    const reports={headlessSDK:true,disconnected,boundedBaseline,boundedWithColors,explicitColorRefinement:colorPass.result.refinement,negativeGuard:guarded.refinement,exactConfirmedSelectionAndUndo:true,assisted:{status:assisted.status,reason:assisted.reason,guided},reviewed,changed:p.result.metrics.changedPixels,protectedPixels,bodyOther,transparent,mergedEdges:p.result.mergedEdges??null,woodChanged:woodTarget,woodMergedEdges:woodPreview.result.mergedEdges??null,copyLayers:saved.result.asset.layers.length,workflowCopies:3,exactReopenedExport:true,exactEditableZipRestore:true,restoredMetalHideLeavesOtherPixels:true}
    console.log(JSON.stringify(reports))
    if(out){
      mkdirSync(out,{recursive:true})
      for(const [name,data] of [['source.png',original],['bounded-anchors-mask.png',boundedBase.mask],['bounded-explicit-colors-mask.png',colorPass.result.mask],['edit.png',pngOut],['Rail-Switch.spriteforge',archive.data],['Rail-Switch.sfasset.zip',editable.data]])writeFileSync(join(out,name),Buffer.from(data,'base64'))
      const board=bitmap(72*6,36*6),bg=color('#ded6c5')
      for(let y=0;y<board.h;y++)for(let x=0;x<board.w;x++){
        const tx=Math.floor(x/6),ty=Math.floor(y/6),pix=get(tx<36?pre:post,(tx%36)-2,ty-2)
        set(board,x,y,pix[3]?pix:bg)
      }
      writeFileSync(join(out,'comparison-6x.png'),png(board))
      writeFileSync(join(out,'report.json'),JSON.stringify(reports,null,2)+'\n')
    }
  }finally{fresh.close()}
}finally{sdk.close()}
