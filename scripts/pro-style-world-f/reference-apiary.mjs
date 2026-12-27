// Original AI reference: explicit reviewed visible-part masks only, no inferred hidden pixels.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {Engine} from '../../core/index.js'
import {bitmap,blit,bounds,decode,png,resize} from '../../core/raster.js'
const root=process.argv[2]??'sample/pro-style-world-f/reference-fit'
mkdirSync(root,{recursive:true})
const source=readFileSync(join(root,'apiary-source.png')),profile=JSON.parse(readFileSync(join(root,'../style-profile.json')))
const e=new Engine(':memory:'),sha=b=>createHash('sha256').update(b).digest('hex')
const invoke=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+': '+r.error?.message);return r}
const write=(name,bytes)=>writeFileSync(join(root,name),bytes), bytes=s=>Buffer.from(s,'base64')
try{
 const projectId=invoke('project.create',{name:'Misli Meşə · AI apiary reference'}).result.id
 const go=(t,a={})=>invoke(t,{projectId,...a}), version=()=>e.store.row(projectId).version,get=()=>e.store.load(projectId).p
 const review=go('style_profile.preview',{profile});go('style_profile.apply',{profile,fingerprint:review.result.fingerprint,expectedVersion:review.version})
 assert.deepEqual(go('style_profile.export').result.profile,profile)
 const data=source.toString('base64'),grid=go('pixel_refinement.grid_inspect',{data}).result,approx=go('pixel_refinement.approx_grid_inspect',{data}).result
 const args={data,width:48,height:48,padding:2,alphaThreshold:128}
 const prep=go('reference.prepare_preview',args)
 const prepared=go('reference.prepare_asset',{...args,name:'Apiary · prepared source',expectedVersion:prep.version,fingerprint:prep.result.fingerprint}).result
 const srcId=prepared.assetId, layerId=get().assets[srcId].layers[0].id
 go('asset.update',{assetId:srcId,patch:{category:'Props',anchor:[24/48,44/48],pivot:[.5,44/48],collision:{x:12,y:40,width:24,height:4},tileSize:32,worldScale:32,pixelScale:1,perspective:profile.style.perspective}})
 const before=e.store.render(get().assets[srcId])
 assert.deepEqual(png(before),bytes(prep.result.data))
 // Manually observed native boundaries: slate roof + cap, stone plinth,
 // warm opening. Leave uncertain shared edges in residual timber layer.
 const regions=[
  ['Slate cap and roof',(x,y)=>y<21||(y===21&&x>=18&&x<=33)],
  ['Stone plinth',(x,y)=>y>=42||(y>=39&&y<=41&&((x>=19&&x<=27)||x<=14||x>=34))],
  ['Golden opening',(x,y)=>x>=20&&x<=28&&y>=28&&y<=31]
 ]
 const masks=[]
 for(const [name,inside] of regions){
  const mask=bitmap(48,48)
  for(let y=0;y<48;y++)for(let x=0;x<48;x++){const i=(y*48+x)*4;if(before.data[i+3]===255&&inside(x,y))mask.data.writeUInt32BE(0xffffffff,i)}
  masks.push({name,mask:png(mask).toString('base64')})
 }
 const snap=structuredClone(get().assets[srcId])
 const multiArgs={assetId:srcId,layerId,parts:masks,expectedVersion:version()}
 const multi=go('reference_component.multi_preview',multiArgs);assert.equal(multi.version,version())
 write('apiary-parts-preview.png',bytes(multi.result.data))
 const applied=go('reference_component.multi_apply',{...multiArgs,fingerprint:multi.result.fingerprint}).result
 const splitId=applied.assetId,split=get().assets[splitId]
 assert.equal(split.layers.length,4);assert.deepEqual(e.store.render(split).data,before.data)
 assert.deepEqual(get().assets[srcId],snap)
 go('layer.update',{assetId:splitId,layerId:applied.residualLayerId,patch:{name:'Timber shell and legs (reviewed remainder)'}})
 const actual=Object.fromEntries(applied.parts.map(z=>[z.name,z.layerId]))
 const accents=['#49633b','#638044','#67804a','#90a35a']
 const part=(layerId,projectMaterial,pins=[])=>{
  const r=e.store.render(get().assets[splitId],0,layerId),inks=new Set()
  for(let i=0;i<r.data.length;i+=4)if(r.data[i+3])inks.add('#'+r.data.subarray(i,i+3).toString('hex'))
  return {layerId,projectMaterial,mode:'absolute-lightness',pinnedColors:pins.filter(c=>inks.has(c)),outlineColors:['#232932','#302b2b'].filter(c=>inks.has(c))}
 }
 const styleArgs={assetId:splitId,parts:[part(actual['Slate cap and roof'],'stone',accents),part(actual['Stone plinth'],'stone',accents),part(applied.residualLayerId,'wood',['#cf874a','#e2b765'])],expectedVersion:version()}
 const style=go('reference_style.adapt_preview',styleArgs).result
 assert.ok(style.canApply);const after=decode(bytes(style.after))
 for(let i=0;i<before.data.length;i+=4)assert.equal(before.data[i+3],after.data[i+3])
 const oldSplit=structuredClone(get().assets[splitId])
 const adapted=go('reference_style.adapt_apply',{...styleArgs,fingerprint:style.fingerprint,approved:true,name:'Apiary · material-role candidate'}).result
 const adaptedId=adapted.assetId
 assert.deepEqual(get().assets[splitId],oldSplit);assert.deepEqual(get().assets[srcId],snap)
 const board=bitmap(48*2+6,48);blit(board,before,0,0);blit(board,after,54,0)
 write('apiary-prepared.png',png(before));write('apiary-style-candidate.png',png(after));write('apiary-compare-4x.png',png(resize(board,board.w*4,board.h*4)))
 const portable=go('project.export_file').result.data;write('apiary-review.spriteforge',bytes(portable))
 const restored=invoke('project.import_file',{data:portable}).result.id,restoredP=e.store.load(restored).p
 for(const id of [srcId,splitId,adaptedId]){
  const a=get().assets[id],r=restoredP.assets[id];assert.equal(a.layers.length,r.layers.length)
  assert.deepEqual(e.store.render(a).data,e.store.render(r).data)
  for(const l of a.layers)assert.deepEqual(e.store.render(a,0,l.id).data,e.store.render(r,0,l.id).data)
 }
 const report={reference:'Original generated AI source, not a native sprite grid; user-guided visible parts only',sourceSha256:sha(source),sourceImage:[decode(source).w,decode(source).h],grid:{exact:{status:grid.status,reason:grid.reason},approx:{status:approx.status,reason:approx.reason}},preparation:prep.result.metrics,ids:{source:srcId,split:splitId,candidate:adaptedId},metadata:{visibleBounds:bounds(before),anchor:[24,44],collision:{x:12,y:40,width:24,height:4}},separation:{selected:multi.result.selectedPixels,residual:multi.result.residualPixels,parts:applied.parts,compositeExact:true,layerCount:4},adaptation:{changed:style.changedPixels,collapsedEdges:style.collapsedEdges.count,reversedEdges:style.reversedEdges.count,collapseFraction:style.collapseFraction,warnings:style.warnings,outsideProjectPalettePixels:style.outsideProjectPalettePixels},nativeExactAfterReopen:{composites:3,layers:9},sourceUnmodified:true}
 write('apiary-proof.json',JSON.stringify(report,null,2)+'\n');console.log(JSON.stringify(report,null,2))
}finally{e.store.db.close()}
