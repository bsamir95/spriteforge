import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Engine} from '../../core/index.js'
import {studio} from '../../sdk.js'
import {bitmap,blit,png,decode,region,resize,get,set,bounds} from '../../core/raster.js'
import {clipOrder} from '../../core/clips.js'
import {art,W,H,pivot,anchor} from './art.mjs'
const out=resolve(process.argv[2]??'sample/pro-reference-mechanical-animation-h');mkdirSync(out,{recursive:true})
const styleBytes=readFileSync(new URL('../pro-style-world-f/style-profile.json',import.meta.url)),profile=JSON.parse(styleBytes)
const sha=b=>createHash('sha256').update(b).digest('hex'),put=(n,b)=>writeFileSync(join(out,n),b),bytes=r=>Buffer.from(r.data,'base64')
const e=new Engine(':memory:'),call=(t,args={})=>{const r=e.call(t,args);assert.ok(r.ok,t+' '+JSON.stringify(r.error));return r.result}
const id=call('project.create',{name:'Original editable winding station'}).id,go=(t,args={})=>call(t,{projectId:id,...args}),project=()=>e.store.load(id).p
const source=art(),sourcePng=png(source.flat),colors=new Set(profile.style.palette)
const facts=[],angles=[0,45,90,135,180,225,270,315]
function count8(im){const s=new Set;for(let k=0;k<W*H;k++)if(im.data[k*4+3])s.add(k);let count=0;while(s.size){count++;const v=s.values().next().value,q=[v];s.delete(v);while(q.length){const k=q.pop(),x=k%W,y=k/W|0;for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++)if((dx||dy)&&x+dx>=0&&x+dx<W&&y+dy>=0&&y+dy<H&&s.delete(k+dx+dy*W))q.push(k+dx+dy*W)}}return count}
const rgbaCheck=im=>{for(let i=0;i<im.data.length;i+=4){assert.ok([0,255].includes(im.data[i+3]));if(im.data[i+3])assert.ok(colors.has('#'+im.data.subarray(i,i+3).toString('hex')))}}
try{
 const pre=go('style_profile.preview',{profile});go('style_profile.apply',{profile,expectedVersion:pre.reviewedVersion,fingerprint:pre.fingerprint})
 assert.deepEqual(go('style_profile.export').profile,profile)
 const ref=go('image.import',{name:'Original winding station · native reference',category:'Props',png:sourcePng.toString('base64'),license:'Original project artwork',provenance:'Manually authored native mechanical reference; visible source geometry only'}).asset
 go('asset.update',{assetId:ref.id,patch:{anchor:[anchor[0]/W,anchor[1]/H],pivot:[pivot[0]/W,pivot[1]/H],pixelScale:1,tileSize:32,worldScale:32,perspective:'Three-quarter'}})
 const before=structuredClone(project().assets[ref.id]),sourceHash=sha(png(e.store.render(before,0)))
 const args={assetId:ref.id,layerId:ref.layers[0].id,expectedVersion:e.store.load(id).row.version,parts:source.names.slice(1).map((name,i)=>({name,mask:png(source.masks[i+1]).toString('base64')}))}
 const review=go('reference_component.multi_preview',args);put('review-parts.png',bytes(review))
 const result=go('reference_component.multi_apply',{...args,fingerprint:review.fingerprint}),assetId=result.assetId,getAsset=()=>project().assets[assetId]
 const [rotor,rim,hub]=result.parts.map(p=>p.layerId),residual=result.residualLayerId,layers=[residual,rotor,rim,hub]
 go('layer.update',{assetId,layerId:residual,patch:{name:source.names[0]}})
 go('asset.update',{assetId,patch:{name:'Winding station · editable rotating spokes',tags:['native','mechanical-prop']}})
 assert.deepEqual(e.store.render(getAsset()),source.flat)
 for(let i=0;i<layers.length;i++){assert.deepEqual(e.store.render(getAsset(),0,layers[i]),source.isolated[i]);put('part-'+i+'.png',png(source.isolated[i]));put('review-mask-'+i+'.png',png(source.masks[i]))}
 go('timeline.frame',{assetId,index:0,action:'update',tag:'idle',duration:500});go('timeline.clip',{assetId,tag:'idle',direction:'none',loop:true})
 for(let i=0;i<8;i++){go('timeline.frame',{assetId,index:i,action:'duplicate'});go('timeline.frame',{assetId,index:i+1,action:'update',tag:'spin',duration:110})}
 for(const layerId of layers)for(let i=1;i<=8;i++)go('timeline.cel',{assetId,layerId,index:i,from:0,op:'link'})
 const sourceFrame=structuredClone(getAsset().frames[0]),beforeRotation=structuredClone(getAsset())
 // Existing bake operation; specifically verifies the safe detachment fix for moving cels.
 go('timeline.rotate_group',{assetId,layerIds:[rotor],sourceFrame:0,start:1,end:8,pivot,startAngle:0,endAngle:315,ease:'linear'})
 go('timeline.clip',{assetId,tag:'spin',direction:'none',loop:true})
 assert.deepEqual(clipOrder(getAsset(),'spin'),[1,2,3,4,5,6,7,8])
 assert.deepEqual(getAsset().frames[0],sourceFrame)
 const board=bitmap(W*4,H*2);for(let i=0;i<board.data.length;i+=4)board.data.set([227,206,160,255],i)
 let fixedLayerChecks=0
 for(const[i,angle]of angles.entries()){
  const index=i+1,a=getAsset(),im=e.store.render(a,index),moving=e.store.render(a,index,rotor),assembly=bitmap(W,H)
  rgbaCheck(im);rgbaCheck(moving)
  assert.equal(a.frames[index].overrides[rotor].celLink,undefined)
  for(const k of [0,2,3]){assert.deepEqual(a.frames[index].overrides[layers[k]],beforeRotation.frames[index].overrides[layers[k]]);assert.deepEqual(e.store.render(a,index,layers[k]),source.isolated[k]);fixedLayerChecks++}
  // Independent forward cardinal pixel permutation (no resampling) at 0/90/180/270.
  if(angle%90===0){const expected=bitmap(W,H),n=angle/90;for(let y=0;y<H;y++)for(let x=0;x<W;x++){let dx=x-pivot[0],dy=y-pivot[1];for(let j=0;j<n;j++)[dx,dy]=[-dy,dx];const c=get(source.isolated[1],x,y);if(c[3])set(expected,pivot[0]+dx,pivot[1]+dy,c)}assert.deepEqual(moving,expected)}
  blit(assembly,moving,0,0);blit(assembly,source.isolated[2],0,0);blit(assembly,source.isolated[3],0,0)
  assert.equal(count8(assembly),1,'wheel assembly disconnected at '+angle)
  const bb=bounds(moving);assert.ok(bb.x>0&&bb.y>0&&bb.x+bb.w<W&&bb.y+bb.h<H)
  let gold=0,opaque=0;for(let k=0;k<moving.data.length;k+=4){if(moving.data[k+3])opaque++;if(moving.data[k+3]&&moving.data.subarray(k,k+3).toString('hex')==='e2b765')gold++}assert.ok(gold>0,'rotating brass marker lost')
  const center=get(im,...pivot);assert.deepEqual(center,get(source.isolated[3],...pivot),'fixed front axle must remain above spokes')
  facts.push({index,angle,ms:a.frames[index].duration,compositeSha:sha(png(im)),rotorSha:sha(png(moving)),fixedAxleCenter:center,movingOpaque:opaque,markerPixels:gold,wheelComponents:1})
  put('frame-'+i+'.png',png(im));blit(board,im,(i%4)*W,Math.floor(i/4)*H)
 }
 assert.equal(new Set(facts.map(f=>f.compositeSha)).size,8)
 const initialFrames=getAsset().frames.map((_,i)=>sha(png(e.store.render(getAsset(),i))))
 // Real follow-up edit after baking proves no linked source/other cels corrupted.
 go('draw.set_pixel',{assetId,layerId:rotor,frame:2,x:47,y:12,color:'#e3cea0'})
 assert.notEqual(sha(png(e.store.render(getAsset(),2))),initialFrames[2])
 for(const [i,h]of initialFrames.entries())if(i!==2)assert.equal(sha(png(e.store.render(getAsset(),i))),h)
 go('history.undo');assert.deepEqual(getAsset().frames.map((_,i)=>sha(png(e.store.render(getAsset(),i)))),initialFrames)
 assert.deepEqual(project().assets[ref.id],before);assert.equal(sha(png(e.store.render(before,0))),sourceHash);assert.equal(sha(png(e.store.render(getAsset(),0))),sourceHash)
 for(const scale of [1,4]){const request={assetId,format:'gif',tag:'spin',scale},g=go('export.asset',request),again=go('export.asset',request);assert.equal(g.data,again.data);put('spin-'+scale+'x.gif',bytes(g))}
 const live=structuredClone(getAsset()),archive=bytes(go('project.export_file',{assetIds:[ref.id,assetId]}));put('winding-station-editable.spriteforge',archive)
 const restored=e.store.load(call('project.import_file',{data:archive.toString('base64')}).id).p
 assert.deepEqual(restored.assets[assetId].frames,live.frames)
 assert.deepEqual(restored.assets[assetId].layers,live.layers)
 const sdk=studio({database:':memory:'});let sdkFrames=0
 try{const pid=(await sdk.call('project.import_file',{data:archive.toString('base64')})).result.id;for(const [i,h]of initialFrames.entries()){assert.equal(sha(bytes((await sdk.call('render.preview',{projectId:pid,assetId,frame:i})).result)),h);sdkFrames++}}finally{sdk.close()}
 const exports={}
 for(const engine of ['godot','phaser']){const pack=go('export.engine',{ids:[assetId],engine}),f=unzipSync(bytes(pack)),atlas=decode(Buffer.from(f['atlas.png'])),clips=JSON.parse(Buffer.from(f['animations.json']));for(const c of clips)for(const fr of c.frames){assert.deepEqual(region(atlas,...fr.rect),e.store.render(live,fr.index));assert.equal(fr.ms,live.frames[fr.index].duration)}exports[engine]={clips:clips.length,frames:clips.reduce((n,c)=>n+c.frames.length,0)}}
 put('source.png',sourcePng);put('spin-native.png',png(board));put('spin-nearest-3x.png',png(resize(board,board.w*3,board.h*3)))
 put('proof.json',JSON.stringify({scope:'original native winding station; reviewed visible parts only; moving spokes, fixed rim light and axle; no full mechanism physics/hidden surface inference',assetId,sourceId:ref.id,pivot,anchor,layerIds:layers,reviewParts:review.parts,sourceUnchanged:true,sourceFrameUnchanged:true,exactIsolatedSourceParts:4,fixedLayerChecks,actualManualEditIndependent:true,portableReopenExact:true,sdkFrames,exports,frames:facts,clip:{tag:'spin',frameOrder:[1,2,3,4,5,6,7,8],durationMs:880,angleStep:45},profileLocked:true,metadata:{pixelScale:1,tileSize:32,worldScale:32},sourceHash},null,2)+'\n')
 console.log('PASS reviewed parts, actual native 8-frame wheel loop, independent edit and portable/engine packs')
}finally{e.store.db.close()}
