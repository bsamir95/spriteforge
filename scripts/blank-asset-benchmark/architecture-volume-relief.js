// Actual native surfaces: controlled local-height-offset test, not learned depth.
import assert from 'node:assert/strict'
import {studio} from '../../sdk.js'
import {bitmap,decode,png,blit,resize} from '../../core/raster.js'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const root=resolve(fileURLToPath(new URL('../../',import.meta.url)))
const profile=JSON.parse(readFileSync(join(root,'scripts/blank-asset-benchmark/profile.json')))
const group=join(root,'sample/blank-asset-benchmark/architecture')
const stone=['#51505b','#6b6870','#8a8580','#ada49a','#d1c5b0']
const glass=['#31535a','#47777c','#70a2a0','#a4c7b8']
const cases=[
 {name:'castle',layer:1,ramp:stone,region:[77,32,89,46],split:(x,y)=>x<84?1:2,description:'Rear keep front/side seam; separately authored flat local-height controls on visible same-material stone faces.'},
 {name:'greenhouse',layer:4,ramp:glass,region:[53,18,73,27],split:(x,y)=>x<=Math.round(69-(y-12)*16/23)?1:2,description:'Native sloping roof seam; local flat constant offsets are an analytic control, not inferred physical glass normals.'},
 {name:'anvil-tongs',layer:1,ramp:stone,region:[17,19,27,25],split:(x,y)=>x<=23?1:2,description:'Waist and shaded side of cast iron. Local flat planes deliberately offset solely to probe false cross-region derivatives.'}
]
const b64=b=>b.toString('base64'),bytes=b=>Buffer.from(b,'base64'),sha=b=>createHash('sha256').update(b).digest('hex')
const clone=b=>({...b,data:Buffer.from(b.data)})
const board=(a,b,c)=>{const r=bitmap(a.w*3+12,a.h);blit(r,a,0,0);blit(r,b,a.w+6,0);blit(r,c,2*a.w+12,0);return r}
export async function runVolumeProof(out,{legacyOnly=false}={}){
 mkdirSync(out,{recursive:true})
 const app=studio({database:':memory:'}),results=[]
 try{
  for(const spec of cases){
   const projectId=(await app.call('project.create',{name:'Analytic volume controls '+spec.name})).result.id
   const full=(t,args={})=>app.call(t,{projectId,...args}),go=async(t,args={})=>(await full(t,args)).result
   await go('style.update',{patch:profile})
   const zip=b64(readFileSync(join(group,spec.name+'.sfasset.zip')))
   const pre=await full('editable_asset.preview',{data:zip}),sourceId=(await go('editable_asset.restore',{data:zip,fingerprint:pre.result.fingerprint,expectedVersion:pre.version})).assetId
   const original=bytes((await go('render.preview',{assetId:sourceId})).data)
   assert.deepEqual(original,readFileSync(join(group,spec.name+'.png')))
   const targetId=(await go('asset.duplicate',{assetId:sourceId,name:spec.name+' reviewed volume control'})).assetId
   const target=(await go('asset.inspect',{assetId:targetId})).asset,layerId=target.layers[spec.layer].id
   const read=async(id,l)=>decode(bytes((await go('render.preview',{assetId:id,...(l?{layerId:l}:{})})).data))
   const s=decode(original),layer=await read(targetId,layerId),upper=[]
   for(const l of target.layers.slice(spec.layer+1))if(l.visible)upper.push(await read(targetId,l.id))
   const height=bitmap(s.w,s.h),labels=bitmap(s.w,s.h),mask=new Uint8Array(s.w*s.h),counts=[0,0]
   const [x0,y0,x1,y1]=spec.region
   for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
    const i=y*s.w+x,at=i*4,c='#'+s.data.subarray(at,at+3).toString('hex')
    if(layer.data[at+3]!==255||s.data.readUInt32BE(at)!==layer.data.readUInt32BE(at)||upper.some(r=>r.data[at+3])||!spec.ramp.includes(c))continue
    const tag=spec.split(x,y),value=tag===1?50:200
    labels.data.set([tag,tag,tag,255],at);height.data.set([value,value,value,255],at);mask[i]=tag;counts[tag-1]++
   }
   assert.ok(counts.every(v=>v>0))
   const guide=await go('asset.create',{name:'Explicit local-height guide',width:s.w,height:s.h}),guideLayerId=guide.asset.layers[0].id
   const planes=(await go('layer.create',{assetId:guide.assetId,name:'Reviewed plane labels'})).layerId
   const write=async (l,b)=>go('canvas.write_region',{assetId:guide.assetId,layerId:l,x:0,y:0,width:s.w,height:s.h,rgba:b64(b.data)})
   await write(guideLayerId,height);await write(planes,labels)
   await go('selection.create_mask',{assetId:targetId,mode:'rectangle',x:0,y:0,width:s.w,height:s.h})
   const recipe={assetId:targetId,layerId,guideAssetId:guide.assetId,guideLayerId,baseColors:spec.ramp,ramp:spec.ramp,light:'top-left',depth:6,radius:1,maxSteps:1,threshold:8}
   const legacy=await full('material_relief.preview',recipe)
   const legacyImage=decode(bytes(legacy.result.after))
   assert.ok(legacy.result.metrics.changedPixels>0,'actual native material seam must trigger false shading')
   const report={name:spec.name,description:spec.description,dimensions:[s.w,s.h],explicitPlanePixels:counts,legacyFalseChanges:legacy.result.metrics.changedPixels,legacyMetrics:legacy.result.metrics,sourceSha256:sha(original)}
   console.log(spec.name,report.legacyFalseChanges,counts)
   const save=(n,b)=>writeFileSync(join(out,spec.name+'-'+n),b)
   save('source.png',original);save('height.png',png(height));save('plane-labels.png',png(labels));save('legacy-false-relief.png',bytes(legacy.result.after));save('legacy-changed-mask.png',bytes(legacy.result.changedMask))
   if(!legacyOnly){
    const segmented=await full('material_relief.preview',{...recipe,guidePlaneLayerId:planes})
    assert.equal(segmented.result.metrics.changedPixels,0,'flat local planes must abstain across offsets')
    assert.deepEqual(decode(bytes(segmented.result.after)).data,s.data)
    // Genuine nonzero slope in one labelled region; opposing flat plane is unchanged.
    const slope=clone(height)
    for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
     const i=y*s.w+x;if(mask[i]!==1)continue
     const value=30+(x-x0)*12;slope.data.set([value,value,value,255],i*4)
    }
    await write(guideLayerId,slope)
    const good=await full('material_relief.preview',{...recipe,guidePlaneLayerId:planes}),after=decode(bytes(good.result.after))
    assert.ok(good.result.metrics.changedPixels>0)
    for(let i=0;i<mask.length;i++){
      assert.equal(s.data[i*4+3],after.data[i*4+3])
      if(mask[i]!==1)assert.equal(s.data.readUInt32BE(i*4),after.data.readUInt32BE(i*4))
    }
    await go('material_relief.apply',{...recipe,guidePlaneLayerId:planes,fingerprint:good.result.fingerprint,expectedVersion:good.version})
    assert.deepEqual((await read(targetId)).data,after.data)
    assert.deepEqual((await read(guide.assetId,planes)).data,labels.data)
    assert.deepEqual((await read(guide.assetId,guideLayerId)).data,slope.data)
    await go('history.undo');assert.deepEqual((await read(targetId)).data,s.data)
    await go('history.redo');assert.deepEqual((await read(targetId)).data,after.data)
    assert.deepEqual((await read(sourceId)).data,s.data)
    const portable=(await go('project.export_file')).data,re=(await app.call('project.import_file',{data:portable})).result.id
    assert.deepEqual(decode(bytes((await app.call('render.preview',{projectId:re,assetId:targetId})).result.data)).data,after.data)
    save('segmented-flat.png',bytes(segmented.result.after));save('segmented-slope.png',bytes(good.result.after));save('segmented-slope-guide.png',png(slope));const pair=board(s,legacyImage,decode(bytes(segmented.result.after)));save('comparison-1x.png',png(pair));save('comparison-3x.png',png(resize(pair,pair.w*3,pair.h*3)));save('guide-study.spriteforge',bytes(portable))
    Object.assign(report,{segmentedFalseChanges:0,planeBoundaryPixels:segmented.result.metrics.planeBoundaryPixels,realSlopeChanges:good.result.metrics.changedPixels,sourceUnchanged:true,labelsAndGuideUnchanged:true,undoRedoExact:true,portableExact:true})
   }
   results.push(report)
  }
  const summary={scope:'Three controlled local-height-plane tests on actual native architecture material surfaces; not physical reconstruction, shader render or aesthetic score',legacyOnly,results}
  writeFileSync(join(out,'report.json'),JSON.stringify(summary,null,2)+'\n');return summary
 }finally{app.close()}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)await runVolumeProof(resolve(process.argv[2]??'sample/material-relief-plane-pilot'),{legacyOnly:process.argv.includes('--legacy-only')})
