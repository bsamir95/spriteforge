import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {studio} from '../../sdk.js'
import {bitmap,decode,png,blit,resize,set} from '../../core/raster.js'
const input=new URL('../../sample/reference-multiface/external/',import.meta.url),dir=resolve(process.argv[2]||'external-multiface-review');mkdirSync(dir,{recursive:true});const out=pathToFileURL(dir+'/'),file=n=>new URL(n,out),read=n=>readFileSync(new URL(n,input)),sha=b=>createHash('sha256').update(b).digest('hex')
const tree=JSON.parse(read('tree.json')).tree,unknown=read('UNKNOWN-source.md').toString()
const base='releases/Nov-2015/'
const specimens=[
 {name:'sealed_door',path:base+'dngn/doors/sealed_door.png',rect:{x:7,y:15,width:18,height:14},classification:'flat framed gate; front candidate only; arch/background remain single native raster',reason:'Top/right faces are absent; rectangular gate interior is not the whole arch.'},
 {name:'misc_lamp',path:base+'item/misc/misc_lamp.png',rect:{x:12,y:14,width:8,height:8},classification:'curved mixed material lamp and flame',reason:'Nonplanar metal curves, open interstices, partial alpha and flame; no three planar faces.'},
 {name:'misc_box',path:base+'item/misc/misc_box.png',rect:{x:5,y:15,width:13,height:11},classification:'already-perspective stone box; visible front candidate only',reason:'Side/top already sheared; drop shadow and border belong to final raster. Cropping arbitrary rectangles is not flat-face reconstruction.'}
]
const app=studio({database:':memory:'}),call=(t,a={})=>app.call(t,a)
try{
 const results=[],board=bitmap(120,40),review=bitmap(120,40)
 for(let i=0;i<specimens.length;i++){
  const s=specimens[i],raw=read(s.name+'.png'),gitBlob=createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex'),entry=tree.find(r=>r.path===s.path)
  assert.equal(gitBlob,entry.sha);assert.ok(!unknown.includes(s.name+'.png'))
  const canonicalInput=read(s.name+'-canonical.png'),im=decode(canonicalInput)
  const originalIend=raw.indexOf(Buffer.from('IEND'))+8
  assert.deepEqual(decode(raw.subarray(0,originalIend)).data,im.data)
  let rawImportError=null,a
  try{a=(await call('image.import',{name:'CC0 external '+s.name,png:raw.toString('base64')})).result.asset}catch(e){rawImportError=e.message;a=(await call('image.import',{name:'CC0 external canonical '+s.name,png:canonicalInput.toString('base64')})).result.asset}
  const baseRender=(await call('render.preview',{assetId:a.id})).result.data,canonical=decode(Buffer.from(baseRender,'base64'))
  let visibleCanonicalExact=true,changedTransparentRgb=0
  for(let j=0;j<im.data.length;j+=4){
   assert.equal(im.data[j+3],canonical.data[j+3])
   if(im.data[j+3]){assert.deepEqual(im.data.subarray(j,j+4),canonical.data.subarray(j,j+4))}
   else if(!im.data.subarray(j,j+4).equals(canonical.data.subarray(j,j+4)))changedTransparentRgb++
  }
  const v=(await call('workspace.inspect')).version
  const fit=(await call('reference_style.fit',{assetId:a.id,expectedVersion:v})).result
  assert.equal((await call('workspace.inspect')).version,v)
  assert.equal(fit.status,'human-visual-review-required')
  const r=s.rect
  await call('selection.create_mask',{assetId:a.id,mode:'rectangle',...r})
  const region=(await call('canvas.read_region',{assetId:a.id,layerId:a.layers[0].id,...r})).result
  const rgba=Buffer.from(region.rgba,'base64');let opaque=0,partial=0,transparent=0
  for(let y=0;y<r.height;y++)for(let x=0;x<r.width;x++){
   const j=(y*r.width+x)*4,k=((r.y+y)*im.w+r.x+x)*4
   assert.deepEqual(rgba.subarray(j,j+4),canonical.data.subarray(k,k+4));const al=rgba[j+3];if(al===255)opaque++;else if(al)partial++;else transparent++
  }
  assert.equal((await call('render.preview',{assetId:a.id})).result.data,baseRender)
  await call('selection.create_mask',{assetId:a.id,mode:'clear'})
  assert.equal((await call('render.preview',{assetId:a.id})).result.data,baseRender)
  assert.equal(sha(read(s.name+'.png')),sha(raw))
  blit(board,canonical,4+i*40,4);blit(review,canonical,4+i*40,4)
  for(let x=r.x;x<r.x+r.width;x++)for(const y of [r.y,r.y+r.height-1])set(review,x+4+i*40,y+4,[236,190,72,255])
  for(let y=r.y;y<r.y+r.height;y++)for(const x of [r.x,r.x+r.width-1])set(review,x+4+i*40,y+4,[236,190,72,255])
  results.push({...s,sha256:sha(raw),gitBlob,rawImportError,canonicalSha256:sha(canonicalInput),originalTrailingBytes:raw.length-originalIend,allRGBAEqualAfterLosslessDecode:true,license:'CC0 release; exact blob verified; not listed as unknown by filename',fit,visibleCanonicalExact,changedTransparentRgb,region:{opaque,partial,transparent},sourceUnchanged:true,multiface:'abstain: not three explicitly available flat faces'})
 }
 for(const [n,im] of [['sources',board],['selection-review',review]]){writeFileSync(file(n+'-1x.png'),png(im));writeFileSync(file(n+'-4x.png'),png(resize(im,im.w*4,im.h*4)))}
 writeFileSync(file('evidence.json'),JSON.stringify(results,null,2)+'\n')
 console.log(results.map(r=>({name:r.name,region:r.region,fit:r.fit.palette,outside:r.fit.palette.outsidePixels,status:r.fit.status,sha256:r.sha256})))
}finally{await app.close()}
