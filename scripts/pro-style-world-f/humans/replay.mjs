import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {createHash} from 'node:crypto'
import {unzipSync} from 'fflate'
import {Engine} from '../../../core/index.js'
import {studio} from '../../../sdk.js'
import {bitmap,blit,png,bounds,set,decode,resize,region} from '../../../core/raster.js'
import {solveSkeleton} from '../../../core/skeleton.js'
import {clipOrder} from '../../../core/clips.js'
import {parents,bindings} from '../../../sample/human-natural-anatomy-pro/art.mjs'
import {pose,palette,dirs,timing,W,H} from './art.mjs'
const out=resolve(process.argv[2]??'sample/pro-style-world-f/humans');mkdirSync(out,{recursive:true})
const profilePath=new URL('../../../sample/pro-style-world-f/style-profile.json',import.meta.url),profileFile=readFileSync(profilePath),profile=JSON.parse(profileFile)
const refs=['../../../sample/human-native-visual-master/proof/compact-editable.spriteforge','../../../sample/compact-native-locomotion/proof/compact-locomotion-editable.spriteforge'].map(s=>new URL(s,import.meta.url))
const refBytes=refs.map(p=>readFileSync(p))
const sha=b=>createHash('sha256').update(b).digest('hex'),put=(n,b)=>writeFileSync(join(out,n),b),bytes=r=>Buffer.from(r.data,'base64')
const e=new Engine(':memory:'),call=(tool,args={})=>{const r=e.call(tool,args);assert.ok(r.ok,tool+' '+JSON.stringify(r.error));return r.result}
const rgb=c=>[...palette[c].slice(1).match(/../g).map(v=>parseInt(v,16)),255]
const layerImage=m=>{let b=bitmap(W,H);for(const[k,c]of m){assert.ok(k>=0&&k<W*H&&palette[c]);set(b,k%W,k/W|0,rgb(c))}return b}
const expected=p=>{let b=bitmap(W,H);for(const n of p.order)blit(b,layerImage(p.maps[n]),0,0);return b}
const runs=m=>{const r=[];for(let y=0;y<H;y++)for(let x=0;x<W;){const c=m.get(y*W+x);if(!c){x++;continue}let end=x+1;while(end<W&&m.get(y*W+end)===c)end++;r.push({x,y,length:end-x,color:palette[c]});x=end}return r}
const board=(w,h)=>{let b=bitmap(w,h);for(let i=0;i<b.data.length;i+=4)b.data.set([227,206,160,255],i);return b}
const components=im=>{let s=new Set;for(let k=0;k<W*H;k++)if(im.data[k*4+3])s.add(k);let result=[];while(s.size){let v=s.values().next().value,q=[v],n=1;s.delete(v);while(q.length){let k=q.pop(),x=k%W,y=k/W|0;for(const[dx,dy]of [[-1,0],[1,0],[0,-1],[0,1]])if(x+dx>=0&&x+dx<W&&y+dy>=0&&y+dy<H&&s.delete(k+dx+dy*W)){q.push(k+dx+dy*W);n++}}result.push(n)}return result}
const projectId=call('project.create',{name:'Misli Meşə · human silhouettes and locomotion'}).id,go=(t,args={})=>call(t,{projectId,...args}),project=()=>e.store.load(projectId).p,batch=steps=>{for(let k=0;k<steps.length;k+=100)go('workflow.batch',{steps:steps.slice(k,k+100)})}
const facts={},groups={},ids={},pSet=new Set(profile.style.palette);let totalLayers=0,totalFrames=0
try{
 const review=go('style_profile.preview',{profile})
 go('style_profile.apply',{profile,fingerprint:review.fingerprint,expectedVersion:review.reviewedVersion})
 assert.deepEqual(go('style_profile.export').profile,profile)
 const neutral=board(W*4,H*2),walk=board(W*8,H*4)
 for(const [ki,kind]of ['smith','traveler'].entries()){
  facts[kind]={};ids[kind]={}
  for(const[di,d]of dirs.entries()){
   const p=pose(kind,d),rest=p.joints,assetId=go('asset.create',{name:(kind==='smith'?'Misli Meşə · smith':'Misli Meşə · hooded traveler')+' • '+d,width:W,height:H,category:'Characters'}).assetId,layers={}
   const get=()=>project().assets[assetId]
   ids[kind][d]=assetId
   go('asset.update',{assetId,patch:{description:'Native human authoring with explicit original face, body and material clusters in locked Misli Meşə profile.',pivot:[.5,.5],anchor:[.5,29/32],pixelScale:1,worldScale:32,tileSize:32,perspective:'Three-quarter',tags:['native-human','misli-mese']}})
   for(const[li,n]of p.order.entries()){
    let layerId=li===0?get().layers[0].id:go('layer.create',{assetId,name:n}).layerId;if(!li)go('layer.update',{assetId,layerId,patch:{name:n}})
    layers[n]=layerId;const rr=runs(p.maps[n]);if(rr.length)go('draw.pixel_runs',{assetId,layerId,runs:rr})
   }
   const sk=[]
   for(const[boneId,parentId]of Object.entries(parents)){const xy=rest[boneId],par=parentId?rest[parentId]:[0,0];sk.push({tool:'skeleton.add_bone',args:{assetId,boneId,...(parentId?{parentId}:{}),offset:xy.map((v,k)=>v-par[k])}})}
   for(const s of ['far','near'])for(const[chainId,upperId,lowerId,endId]of [[s+'-plant',s+'-thigh',s+'-shin',s+'-foot'],[s+'-grasp',s+'-upper-arm',s+'-forearm',s+'-hand']])sk.push({tool:'skeleton.add_chain',args:{assetId,chainId,upperId,lowerId,endId,bend:d==='left'?-1:1}})
   for(const[n,boneId]of Object.entries(bindings))sk.push({tool:'skeleton.bind_layer',args:{assetId,layerId:layers[n],boneId,pivot:rest[boneId]}})
   batch(sk);go('timeline.frame',{assetId,index:0,action:'update',tag:'idle',duration:500});go('timeline.clip',{assetId,tag:'idle',direction:d,loop:true})
   facts[kind][d]={frames:[]}
   function verify(p,index,ms){
    const a=get(),im=e.store.render(a,index),bb=bounds(im)
    assert.deepEqual(im,expected(p),kind+' '+d+' '+index+' actual native art')
    assert.equal(components(im).length,1,kind+' '+d+' '+index+' silhouette connected')
    assert.ok(bb.x>0&&bb.y>0&&bb.x+bb.w<W&&bb.y+bb.h<H)
    const colors=new Set;for(let i=0;i<im.data.length;i+=4){assert.ok([0,255].includes(im.data[i+3]));if(im.data[i+3]){const c='#'+im.data.subarray(i,i+3).toString('hex');assert.ok(pSet.has(c));colors.add(c)}}
    const checks={};for(const[n,id]of Object.entries(layers)){const l=e.store.render(a,index,id);assert.deepEqual(l,layerImage(p.maps[n]),kind+' '+d+' '+index+' '+n);checks[n]=sha(l.data);totalLayers++}
    // Independent recorded boot support from isolated native layer, including
    // occluded far foot; preserve the existing authored gait sole trajectory.
    for(const c of p.contacts){const role=c.role==='near'?'Near boot':'Far boot';let pts=[...p.maps[role].keys()],maxY=Math.max(...pts.map(k=>k/W|0));assert.equal(maxY,c.sole[1]);assert.ok(pts.filter(k=>(k/W|0)===maxY).length>=2)}
    const frame={index,ms,hash:sha(png(im)),bounds:bb,layerHashes:checks,contacts:p.contacts,colors:[...colors].sort()}
    facts[kind][d].frames.push(frame);totalFrames++;return im
   }
   const neutralIm=verify(p,0,500);blit(neutral,neutralIm,W*di,H*ki)
   put(kind+'-'+d+'-idle.png',png(neutralIm))
   const idleHash=facts[kind][d].frames[0].hash
   if(kind==='smith'){
    for(const[i,ms]of timing.walk.entries()){
     const index=i+1,q=pose(kind,d,i)
     go('timeline.frame',{assetId,index:index-1,action:'insert'});go('timeline.frame',{assetId,index,action:'update',tag:'walk',duration:ms})
     batch(Object.entries(parents).map(([boneId,parentId])=>{const w=q.joints[boneId],par=parentId?q.joints[parentId]:[0,0],base=rest[boneId],bp=parentId?rest[parentId]:[0,0];return{tool:'skeleton.pose',args:{assetId,index,boneId,x:w[0]-par[0]-base[0]+bp[0],y:w[1]-par[1]-base[1]+bp[1],degrees:0}}}))
     batch(Object.entries(layers).flatMap(([n,layerId])=>[{tool:'timeline.cel',args:{assetId,index,layerId,op:'clear'}},...runs(q.maps[n]).map(r=>({tool:'draw.stroke',args:{assetId,layerId,frame:index,kind:'pencil',points:[[r.x,r.y],[r.x+r.length-1,r.y]],color:r.color}}))]))
     blit(walk,verify(q,index,ms),W*i,H*di)
    }
    go('timeline.clip',{assetId,tag:'walk',direction:d,loop:true})
    assert.deepEqual(clipOrder(get(),'walk'),[1,2,3,4,5,6,7,8])
    assert.equal(new Set(facts[kind][d].frames.slice(1).map(f=>f.hash)).size,8)
    put('smith-'+d+'-walk-1x.gif',bytes(go('export.asset',{assetId,tag:'walk',format:'gif',scale:1})))
    put('smith-'+d+'-walk-4x.gif',bytes(go('export.asset',{assetId,tag:'walk',format:'gif',scale:4})))
   }
   assert.equal(sha(png(e.store.render(get(),0))),idleHash)
   console.log('PASS',kind,d,facts[kind][d].frames.length,'frames, native layers palette and contacts')
  }
  groups[kind]=go('character.create_direction_set',{name:'Misli Meşə · '+kind,views:Object.fromEntries(dirs.map(d=>[d,{kind:'asset',assetId:ids[kind][d]}])),directionCount:4}).directionSet.members
 }
 for(const[n,b]of [['human-neutral',neutral],['smith-walk',walk]]){put(n+'-1x.png',png(b));put(n+'-4x.png',png(resize(b,b.w*4,b.h*4)))}
 const live=project(),groupIds=Object.values(groups).flatMap(g=>Object.values(g))
 const portable=go('project.export_file',{assetIds:groupIds});put('humans-editable.spriteforge',bytes(portable))
 const restored=e.store.load(call('project.import_file',{data:portable.data}).id).p
 for(const kind of Object.keys(groups))for(const d of dirs){const id=groups[kind][d],a=restored.assets[id],b=live.assets[id];assert.deepEqual(a.skeleton,b.skeleton);assert.deepEqual(a.layers,b.layers);assert.deepEqual(a.frames,b.frames);for(const [i,f]of facts[kind][d].frames.entries())assert.equal(sha(png(e.store.render(a,i))),f.hash)}
 const sdk=studio({database:':memory:'});let sdkFrames=0
 try{const id=(await sdk.call('project.import_file',{data:portable.data})).result.id;for(const kind of Object.keys(groups))for(const d of dirs)for(const [i,f]of facts[kind][d].frames.entries()){const r=await sdk.call('render.preview',{projectId:id,assetId:groups[kind][d],frame:i});assert.equal(sha(bytes(r.result)),f.hash);sdkFrames++}}finally{sdk.close()}
 const sheet=go('character.export_direction_set',{assetId:groups.smith.down,tags:['idle','walk'],columns:8}),files=unzipSync(bytes(sheet)),atlas=decode(Buffer.from(files['sheet.png']))
 for(const f of sheet.metadata.frames)assert.deepEqual(region(atlas,...f.rect),e.store.render(live.assets[f.assetId],f.index))
 const exports={}
 for(const engine of ['godot','phaser']){const pack=go('export.engine',{ids:Object.values(groups.smith),engine}),f=unzipSync(bytes(pack)),atlas=decode(Buffer.from(f['atlas.png'])),clips=JSON.parse(Buffer.from(f['animations.json']));for(const c of clips)for(const fr of c.frames){const a=live.assets[c.assetId];assert.deepEqual(region(atlas,...fr.rect),e.store.render(a,fr.index));assert.equal(fr.ms,a.frames[fr.index].duration)}exports[engine]={clips:clips.length,frames:clips.reduce((n,c)=>n+c.frames.length,0)}}
 assert.deepEqual(go('style_profile.export').profile,profile)
 for(let i=0;i<refs.length;i++)assert.deepEqual(readFileSync(refs[i]),refBytes[i]);assert.deepEqual(readFileSync(profilePath),profileFile)
 put('proof.json',JSON.stringify({scope:'original broad smith shape and hooded traveler; existing compact articulated phase geometry reused; traveler neutral only; native 1×, no runtime playback claim',styleProfileSha256:sha(profileFile),profileLocked:true,nativeCanvas:[32,32],tileSize:32,anchor:[16,29],bonesPerView:17,layersPerView:16,sourceUnchanged:true,totalFrames,totalLayers,sdkFrames,directionalAtlasExact:sheet.metadata.frames.length,exports,groups,facts,walkTiming:timing.walk,nominalWalkSpeed:20},null,2)+'\n')
 console.log('COMPLETE',JSON.stringify({groups,totalFrames,totalLayers,sdkFrames,exports}))
}finally{e.store.db.close()}
