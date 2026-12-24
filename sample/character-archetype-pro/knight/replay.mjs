import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {bitmap,blit,bounds,png,resize} from '../../../core/raster.js'
import {colors,helmet,cuirass,shoulder,shield,underMetal} from './knight-art.mjs'
const here=new URL('./',import.meta.url),src=new URL('../../character-stylized-walk-pro/art/',here),read=(n,d=here)=>fs.readFileSync(new URL(n,d)),put=(n,b)=>fs.writeFileSync(new URL(n,here),b),sha=b=>createHash('sha256').update(b).digest('hex'),data=r=>Buffer.from(r.data,'base64'),W=32
const source=read('styled-walk.spriteforge',src),proof=JSON.parse(read('walk-art-proof.json',src));assert.equal(sha(source),proof.projectHash)
const e=new Engine(':memory:'),call=(t,a={})=>{let r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result},projectId=call('project.import_file',{data:source.toString('base64')}).id,go=(t,a={})=>call(t,{projectId,...a}),get=id=>e.store.load(projectId).p.assets[id],hashImage=im=>sha(im.data),sourceIds=proof.group,batch=steps=>{for(let i=0;i<steps.length;i+=100)go('workflow.batch',{steps:steps.slice(i,i+100)})}
const sourceSnapshot=Object.fromEntries(Object.entries(sourceIds).map(([d,id])=>[d,structuredClone(get(id))]))
const dirs=process.argv.includes('--three')?['down','down-right','right']:proof.dirs
const group=go('character.duplicate_direction_set',{assetId:sourceIds.down,name:'Iron warden original knight'}).directionSet.members
const shift=(m,dx,dy)=>{let out=new Map;for(let [i,c]of m){let x=i%W+dx,y=Math.floor(i/W)+dy;assert.ok(x>=0&&x<W&&y>=0&&y<W,'Outside '+x+','+y);out.set(y*W+x,c)}return out}
const asBitmap=m=>{let b=bitmap(W,W);for(let [i,c]of m)b.data.set([...Buffer.from(c.slice(1),'hex'),255],i*4);return b}
const merge=(a,b)=>new Map([...a,...b])
const draw=(assetId,layerId,m,frame)=>{let s=frame==null?[]:[{tool:'timeline.cel',args:{assetId,layerId,index:frame,op:'clear'}}];for(let y=0;y<W;y++)for(let x=0;x<W;){let c=m.get(y*W+x);if(!c){x++;continue}let n=x+1;while(n<W&&m.get(y*W+n)===c)n++;s.push({tool:'draw.stroke',args:{assetId,layerId,...(frame==null?{}:{frame}),kind:'pencil',points:[[x,y],[n-1,y]],color:c}});x=n}return s}
function connected(im){let s=new Set;for(let i=0;i<W*W;i++)if(im.data[4*i+3])s.add(i);const sizes=[];while(s.size){let q=[s.values().next().value],n=0;s.delete(q[0]);while(q.length){let i=q.pop(),x=i%W,y=Math.floor(i/W);n++;for(let[a,b]of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(a>=0&&a<W&&b>=0&&b<W&&s.delete(b*W+a))q.push(b*W+a)}sizes.push(n)}return sizes}
const defs=[{name:'Cuirass',source:'Torso',bone:'torso'},...['Far','Near'].flatMap(s=>[['thigh','Cuisses','thigh'],['shin','Greave','shin'],['boot','Sabatons','foot'],['upper arm','Pauldron','upper-arm'],['forearm','Vambrace','forearm'],['hand','Gauntlet','hand']].map(([source,role,bone])=>({name:s+' '+role,source:s+' '+source,bone:s.toLowerCase()+'-'+bone}))),{name:'Helmet',source:'Hair',bone:'head'},{name:'Shield',source:null,bone:null}]
try{
 const records={},sheet=bitmap(8*W,dirs.length*W),board=bitmap(dirs.length*W,3*W);for(let b of [sheet,board])for(let i=0;i<b.data.length;i+=4)b.data.set([218,214,196,255],i)
 for(const [di,d]of dirs.entries()){
  const assetId=group[d],o=sourceSnapshot[d],a=get(assetId),origIds=Object.fromEntries(a.layers.map(l=>[l.name,l.id])),alias=Object.keys(proof.records[d].physicalAliases).find(k=>proof.records[d].physicalAliases[k]==='left-hand'),handName=alias.startsWith('near')?'Near hand':'Far hand',ds=defs.map(t=>t.name==='Shield'?{...t,source:handName,bone:alias}:t)
  const poses=[...a.frames.keys()].map(index=>Object.fromEntries(go('skeleton.inspect_pose',{assetId,index}).joints.map(j=>[j.boneId,[j.x,j.y]])))
  const sourceOrders=a.frames.map(f=>(f.layerOrder??a.layers.map(l=>l.id)).map(id=>a.layers.find(l=>l.id===id).name))
  const desired=(def,f)=>{const j=poses[f],delta=key=>j[key].map((v,i)=>v-poses[0][key][i]),oldName=def.source,orig=o.layers.find(l=>l.name===oldName),im=e.store.render(o,f,orig.id)
    if(def.name==='Helmet'){
      // Full closed visor coverage: preserve existing head/hair silhouette
      // pixels at sparse rim gaps, only on the removable helmet layer.
      const rim=new Map,head=e.store.render(o,f,o.layers.find(l=>l.name==='Head').id);
      for(let i=0;i<1024;i++)if(im.data[4*i+3]||head.data[4*i+3])rim.set(i,colors.o);
      return merge(rim,shift(helmet(d),...delta('head')))
    }
    if(def.name==='Shield')return shield(j[alias],d)
    if(def.name==='Cuirass')return merge(underMetal(im,'undercloth'),shift(cuirass(d),...delta('torso')))
    if(def.name.endsWith('Pauldron'))return merge(underMetal(im,'undercloth'),shoulder(j[def.bone],def.name.startsWith('Near')))
    return underMetal(im,def.name.endsWith('Sabatons')?'boot':def.name.endsWith('Cuisses')?'undercloth':'steel')
  }
  const added={}
  for(const def of ds)added[def.name]=go('layer.create',{assetId,name:def.name}).layerId
  batch(ds.flatMap(def=>[...draw(assetId,added[def.name],desired(def,0)),{tool:'skeleton.bind_layer',args:{assetId,layerId:added[def.name],boneId:def.bone,pivot:poses[0][def.bone]}}]))
  const rows=[]
  for(let f=0;f<a.frames.length;f++){
    const sourceOrder=sourceOrders[f],s=[],want={},before=get(assetId)
    for(const def of ds){let m=desired(def,f),layerId=added[def.name];want[def.name]=asBitmap(m);if(!e.store.render(before,f,layerId).data.equals(want[def.name].data)){assert.ok(!['Helmet','Shield'].includes(def.name),def.name+' rigid mismatch');s.push(...draw(assetId,layerId,m,f))}
      // Armor follows source depth: far sleeve/hand and shield remain behind torso.
      const ref=def.name==='Shield'?added[(alias.startsWith('near')?'Near':'Far')+' Gauntlet']:origIds[def.source]
      s.push({tool:'timeline.layer_order',args:{assetId,index:f,layerId,referenceId:ref,position:'front'}})
    }
    batch(s)
    let v=get(assetId),actual=e.store.render(v,f),baseline=e.store.render(o,f),order=v.frames[f].layerOrder,owned=new Map
    for(const def of ds){let im=e.store.render(v,f,added[def.name]);assert.deepEqual(im.data,want[def.name].data,d+' '+f+' '+def.name);for(let i=0;i<W*W;i++)if(im.data[4*i+3]&&(i%W===0||i%W===W-1||Math.floor(i/W)===0||Math.floor(i/W)===W-1))assert.ok(baseline.data[4*i+3],'New edge '+d+' '+f+' '+def.name)}
    for(const l of o.layers)assert.deepEqual(e.store.render(v,f,origIds[l.name]).data,e.store.render(o,f,l.id).data)
    assert.deepEqual(order.filter(id=>!Object.values(added).includes(id)).map(id=>v.layers.find(l=>l.id===id).name),sourceOrder)
    assert.deepEqual(v.frames[f].bonePose,o.frames[f].bonePose)
    for(let k of Object.keys(o.frames[f]).filter(k=>!['overrides','layerOrder'].includes(k)))assert.deepEqual(v.frames[f][k],o.frames[f][k])
    for(let id of order){let im=e.store.render(v,f,id);for(let i=0;i<W*W;i++)if(im.data[4*i+3])owned.set(i,id)}
    const components=connected(actual);assert.equal(components.length,1,d+' '+f+' detached '+components)
    assert.ok([...owned.values()].every(id=>id!==origIds.Head&&id!==origIds.Hair),'Closed visor exposed source hair/face')
    let shieldPixels=[...owned].filter(([i,id])=>id===added.Shield).map(([i])=>i),hand=e.store.render(v,f,added[(alias.startsWith('near')?'Near':'Far')+' Gauntlet']),shieldIm=e.store.render(v,f,added.Shield)
    const touch=Array.from({length:1024},(_,i)=>i).some(i=>shieldIm.data[i*4+3]&&[i,i-W,i+W,i-1,i+1].some(k=>k>=0&&k<1024&&hand.data[k*4+3]&&Math.abs(i%W-k%W)+Math.abs(Math.floor(i/W)-Math.floor(k/W))<=1))
    assert.ok(touch,d+' '+f+' shield not touching actual gauntlet')
    const solved=Object.fromEntries(go('skeleton.inspect_pose',{assetId,index:f}).joints.map(j=>[j.boneId,[j.x,j.y]]));assert.deepEqual(solved,poses[f])
    rows.push({frame:f,hash:hashImage(actual),components,bounds:bounds(actual),physicalHand:'left-hand',shieldAlias:alias,shieldPivot:solved[alias],shieldVisible:shieldPixels.length,isolatedGripTouch:touch,layerHashes:Object.fromEntries(ds.map(t=>[t.name,hashImage(e.store.render(v,f,added[t.name]))])),pose:solved})
    put(d+'-'+f+'.png',png(actual));if(f>0)blit(sheet,actual,(f-1)*W,di*W)
  }
  const v=get(assetId);assert.equal(v.layers.length,31);assert.equal(v.skeleton.bindings.length,31);assert.deepEqual(v.skeleton.bones,o.skeleton.bones);assert.deepEqual(v.clips,o.clips);assert.deepEqual(v.anchor,o.anchor)
  blit(board,e.store.render(o,0),di*W,0);blit(board,e.store.render(v,0),di*W,W)
  go('layer.update',{assetId,layerId:added.Helmet,patch:{visible:false}});go('layer.update',{assetId,layerId:added.Shield,patch:{visible:false}});blit(board,e.store.render(get(assetId),0),di*W,2*W)
  go('layer.update',{assetId,layerId:added.Helmet,patch:{visible:true}});go('layer.update',{assetId,layerId:added.Shield,patch:{visible:true}})
  assert.equal(hashImage(e.store.render(get(assetId),0)),rows[0].hash)
  records[d]={assetId,sourceId:sourceIds[d],added,frames:rows,physicalAliases:proof.records[d].physicalAliases,anchor:v.anchor}
  console.log('DONE',d,'frames',rows.length,'shield visible',rows.map(x=>x.shieldVisible).join(','))
 }
 for(const [d,id]of Object.entries(sourceIds))assert.deepEqual(get(id),sourceSnapshot[d])
 const project=data(go('project.export_file')),reopen=call('project.import_file',{data:project.toString('base64')}).id,pr=e.store.load(reopen).p
 for(const r of Object.values(records))for(const f of r.frames){assert.equal(hashImage(e.store.render(pr.assets[r.assetId],f.frame)),f.hash);for(let [name,h]of Object.entries(f.layerHashes))assert.equal(hashImage(e.store.render(pr.assets[r.assetId],f.frame,r.added[name])),h)}
 put('knight.spriteforge',project);put('knight-proof.json',JSON.stringify({sourceHash:sha(source),projectHash:sha(project),group,records,dirs,frameMs:proof.frameMs,frameCount:proof.frameCount,sourceProtected:true,portableReopenExact:true,colors,scope:'Original discrete native steel plate overlays, helmet and shield editable, shared canonical 16-joint motion. Not independent knight biomechanics.'},null,2))
 put('knight-compare-1x.png',png(board));put('knight-compare-4x.png',png(resize(board,board.w*4,board.h*4)));put('knight-walk-1x.png',png(sheet));put('knight-walk-4x.png',png(resize(sheet,sheet.w*4,sheet.h*4)))
 if(dirs.length===8){put('knight-directional.zip',data(go('character.export_direction_set',{assetId:group.down,tags:['idle','walk'],columns:8})));put('knight-godot.zip',data(go('export.engine',{ids:Object.values(group),engine:'godot'})))}
 console.log('COMPLETE',dirs.length,sha(project))
}finally{e.store.db.close()}
