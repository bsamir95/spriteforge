// Native-resolution placement comparison in an existing authored scene.
// Neither scene scale, original artwork nor active scene palette is changed.
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'
import {createHash} from 'node:crypto'
import {Engine} from '../core/index.js'
import {decode,bounds,png,resize} from '../core/raster.js'
const root='sample/pro-reference-character-fit',out=join(root,'scene-context')
mkdirSync(out,{recursive:true})
const sha=b=>createHash('sha256').update(b).digest('hex'),sceneFile='sample/asset-production-pro/pilot2/willow-market.spriteforge'
const originalArchive=readFileSync(sceneFile),e=new Engine(':memory:')
const call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,r.error?.message);return r.result}
try{
 const projectId=call('project.import_file',{data:originalArchive.toString('base64')}).id
 const source=e.store.load(projectId).p,saved=source.assets['c1ae9762-a05'];assert.ok(saved?.sceneStage?.props?.length)
 const originalScene=structuredClone(saved),originalStyle=structuredClone(source.style),scene=structuredClone(saved.sceneStage)
 const before=call('scene.stage.preview',{projectId,scene}),baseline=decode(Buffer.from(before.data,'base64'))
 assert.equal(baseline.w,384);assert.equal(baseline.h,320)
 const items=[
   {name:'Native authored tall human neutral',path:'sample/night-character-variations/proof/tall-down-idle.png',x:76,y:156,kind:'native existing',anchor:[16,29]},
   {name:'AI compact neutral prepared reference',path:join(root,'compact-24x32/down-prepared.png'),x:106,y:156,kind:'AI reference derived (not native art)',anchor:[12,30]},
   {name:'AI eye-level neutral prepared reference',path:join(root,'eye-level/down-prepared.png'),x:143,y:156,kind:'AI reference derived (not native art)',anchor:[16,46]}
 ]
 for(const item of items){
  const bytes=readFileSync(item.path),image=decode(bytes),r=call('image.import',{projectId,name:item.name,png:bytes.toString('base64'),provenance:JSON.stringify({kind:item.kind,path:item.path,sourceSha256:sha(bytes),notes:'Exact static reference comparison, no style palette application'})})
  const a=e.store.load(projectId).p.assets[r.assetId]
  assert.deepEqual(e.store.render(a).data,image.data)
  call('asset.update',{projectId,assetId:a.id,patch:{pixelScale:1,tileSize:32,worldScale:32,...(item.kind.startsWith('AI')?{perspective:'Eye-level reference staging'}:{}),anchor:[item.anchor[0]/image.w,item.anchor[1]/image.h]}})
  item.assetId=a.id;item.canvas=[image.w,image.h];item.visible=bounds(image);item.sha256=sha(bytes)
  scene.props.push({assetId:a.id,x:item.x,y:item.y,anchor:item.anchor})
 }
 const review=call('scene.stage.preview',{projectId,scene}),img=decode(Buffer.from(review.data,'base64'))
 assert.equal(img.w,baseline.w);assert.equal(img.h,baseline.h)
 // All changed scene pixels are within the three newly placed exact native rasters.
 let changed=0
 for(let y=0;y<img.h;y++)for(let x=0;x<img.w;x++){
   const at=(y*img.w+x)*4
   if(img.data.readUInt32BE(at)===baseline.data.readUInt32BE(at))continue
   changed++
   assert.ok(items.some(v=>x>=v.x-v.anchor[0]&&x<v.x-v.anchor[0]+v.canvas[0]&&y>=v.y-v.anchor[1]&&y<v.y-v.anchor[1]+v.canvas[1]),'Unexpected pixel change outside fit comparison')
 }
 // Confirm each visible character RGBA exactly matches the provided static PNG
 // at scene coordinates. All three placements are distinct and nonoccluded.
 let exactVisiblePixels=0
 for(const item of items){
  const image=decode(readFileSync(item.path))
  for(let y=0;y<image.h;y++)for(let x=0;x<image.w;x++){
   const i=(y*image.w+x)*4;if(!image.data[i+3])continue
   assert.equal(image.data[i+3],255)
   const dest=((item.y-item.anchor[1]+y)*img.w+item.x-item.anchor[0]+x)*4
   assert.equal(img.data.readUInt32BE(dest),image.data.readUInt32BE(i))
   exactVisiblePixels++
  }
 }
 const {assetId}=call('scene.stage.save',{projectId,scene,name:'Native scale-check · AI reference staging'})
 assert.deepEqual(e.store.render(e.store.load(projectId).p.assets[assetId]).data,img.data)
 assert.deepEqual(e.store.load(projectId).p.assets[saved.id],originalScene)
 assert.deepEqual(e.store.load(projectId).p.style,originalStyle)
 writeFileSync(join(out,'before-native.png'),png(baseline));writeFileSync(join(out,'context-native.png'),png(img))
 writeFileSync(join(out,'context-2x.png'),png(resize(img,img.w*2,img.h*2)))
 const portable=call('project.export_file',{projectId,assetIds:[assetId]}).data
 writeFileSync(join(out,'context.spriteforge'),Buffer.from(portable,'base64'))
 const reopened=call('project.import_file',{data:portable}).id
 assert.deepEqual(e.store.render(e.store.load(reopened).p.assets[assetId]).data,img.data)
 assert.equal(sha(readFileSync(sceneFile)),sha(originalArchive))
 const proof={scope:'Actual existing Willow Market Scene Editor native terrain/props; 3 static test figures. Not AI rig or inferred perspective. Left→right native tall body, compact AI reference, oversize eye-level AI reference.',sourceSceneFile:sceneFile,originalSha256:sha(originalArchive),nativeSize:[img.w,img.h],tileSize:32,scale:1,items,changedPixels:changed,exactVisiblePixels,originalSceneAndPaletteUnchanged:true,exportReopenExact:true,outputSha256:sha(png(img))}
 writeFileSync(join(out,'proof.json'),JSON.stringify(proof,null,2)+'\n');console.log(JSON.stringify(proof,null,2))
}finally{e.store.db.close()}
