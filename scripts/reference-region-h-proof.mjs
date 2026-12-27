import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdirSync,writeFileSync} from 'node:fs'
import {join,resolve} from 'node:path'
import {studio} from '../sdk.js'
import {bitmap,blit,decode,png,resize} from '../core/raster.js'
import {fixture,geometry} from './reference-region-h-fixture.mjs'
const out=resolve(process.argv[2]??'sample/pro-reference-intelligence-h/region')
mkdirSync(out,{recursive:true})
const f=fixture(),app=studio({database:':memory:'}),hash=bytes=>createHash('sha256').update(bytes).digest('hex')
try{
 const projectId=(await app.call('project.create',{name:'Original diagnostic crank'})).result.id
 const go=async(tool,args={})=>{const r=await app.call(tool,{projectId,...args});assert.ok(r.ok,tool+': '+r.error?.message);return r}
 const a=(await go('image.import',{name:'Crank and gear',png:png(f.source).toString('base64')})).result.asset
 const base={assetId:a.id,layerId:a.layers[0].id}
 const global=(await go('material_regions.preview',{...base,mode:'connected'})).result
 const roi=await go('selection.create_mask',{assetId:a.id,mode:'rectangle',...geometry.roi}),req={...base,x:geometry.anchor[0],y:geometry.anchor[1],withinSelection:true,expectedVersion:roi.version}
 const legacy=(await go('reference_part.preview',req)).result
 const rawROI=(await go('reference_component.capture_selection',{...base,expectedVersion:roi.version})).result
 const shape=(await go('reference_part.preview',{...req,connectivity:'silhouette'})).result
 const metric=(mask,truth)=>{const im=decode(Buffer.from(mask,'base64'));let tp=0,fp=0,fn=0;for(let i=3;i<im.data.length;i+=4){const p=!!im.data[i],t=!!truth.data[i];if(p&&t)tp++;else if(p)fp++;else if(t)fn++}return {tp,fp,fn,precision:tp/(tp+fp),coverage:tp/(tp+fn)}}
 const proof={fixture:f.counts,sourceSha256:hash(png(f.source)),globalConnectedPixels:global.regions[0].pixels,colorROI:metric(legacy.mask,f.gear),rawROI:metric(rawROI.data,f.gear),shapeROI:metric(shape.mask,f.gear),shapeUnknown:shape.candidate.material==='unknown',scope:'Human-defined ROI with exact connected visible pixels; source fixture only, no semantic inference'}
 assert.deepEqual(proof.shapeROI,{tp:313,fp:0,fn:0,precision:1,coverage:1})
 const board=bitmap(f.source.w*4+12,f.source.h),arts=[f.source,decode(Buffer.from(global.data,'base64')),decode(Buffer.from(legacy.data,'base64')),decode(Buffer.from(shape.data,'base64'))]
 for(const [i,im] of arts.entries())blit(board,im,i*(im.w+4),0)
 for(const [name,im]of [['source',f.source],['gear-truth',f.gear],['frame-truth',f.frame],['bolt-truth',f.bolt],['comparison-1x',board],['comparison-4x',resize(board,board.w*4,board.h*4)]])writeFileSync(join(out,name+'.png'),png(im))
 await go('selection.create_mask',{assetId:a.id,mode:'rectangle',x:5,y:32,width:4,height:3})
 await go('protected_regions.save',{assetId:a.id,name:'Loose bolt'})
 const r0=await go('selection.create_mask',{assetId:a.id,mode:'rectangle',...geometry.roi})
 const args={...req,expectedVersion:r0.version,connectivity:'silhouette'},r=(await go('reference_part.preview',args)).result
 assert.equal(r.mask,shape.mask)
 const sel=await go('reference_part.select',{...args,fingerprint:r.fingerprint}),c1=(await go('reference_component.capture_selection',{...base,expectedVersion:sel.version})).result
 const r2=await go('selection.create_mask',{assetId:a.id,mode:'rectangle',x:29,y:6,width:19,height:33}),args2={...args,x:41,y:23,expectedVersion:r2.version},frame=(await go('reference_part.preview',args2)).result
 assert.deepEqual(metric(frame.mask,f.frame),{tp:265,fp:0,fn:0,precision:1,coverage:1})
 const sel2=await go('reference_part.select',{...args2,fingerprint:frame.fingerprint}),c2=(await go('reference_component.capture_selection',{...base,expectedVersion:sel2.version})).result
 const multi={...base,expectedVersion:sel2.version,parts:[{name:'Gear',mask:c1.data,sourceFingerprint:c1.sourceFingerprint},{name:'Frame',mask:c2.data,sourceFingerprint:c2.sourceFingerprint}]}
 const preview=(await go('reference_component.multi_preview',multi)).result,saved=await go('reference_component.multi_apply',{...multi,fingerprint:preview.fingerprint})
 const assetId=saved.result.assetId;assert.equal(saved.version,sel2.version+1);assert.equal((await go('render.preview',{assetId})).result.data,png(f.source).toString('base64'))
 const arc=(await go('project.export_file')).result.data,reopened=(await app.call('project.import_file',{data:arc})).result.id
 const parts=await Promise.all(saved.result.parts.map(async(p,i)=>{const req={projectId:reopened,assetId,layerId:p.layerId},data=Buffer.from((await app.call('render.preview',req)).result.data,'base64');assert.deepEqual(data,png([f.gear,f.frame][i]));return {name:p.name,pixels:p.pixels,sha256:hash(data)}}))
 assert.equal((await go('protected_regions.preview',{assetId})).result.data,(await go('protected_regions.preview',{assetId:a.id})).result.data)
 proof.copy={parts,residualPixels:preview.residualPixels,oneRevision:true,exactComposite:true,portableReopenExact:true,protectionOverlayExact:true}
 writeFileSync(join(out,'editable-contact.png'),Buffer.from(preview.data,'base64'))
 writeFileSync(join(out,'diagnostic-copy.spriteforge'),Buffer.from(arc,'base64'))
 writeFileSync(join(out,'proof.json'),JSON.stringify(proof,null,2)+'\n');console.log(JSON.stringify(proof))
}finally{app.close()}
