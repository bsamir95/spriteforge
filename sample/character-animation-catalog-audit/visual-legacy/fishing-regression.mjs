// Compare current fresh generator against the four archived pre-fix masters.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {Engine} from '../../../core/index.js'
import {orderedLayers} from '../../../core/layer-placement.js'
const here=new URL('./',import.meta.url),read=n=>fs.readFileSync(new URL(n,here)),e=new Engine(':memory:'),call=(t,a)=>{let r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result}
const cells=im=>new Set([...Array(im.w*im.h).keys()].filter(i=>im.data[4*i+3]))
function comps(s,w){s=new Set(s);let n=0;while(s.size){let i=s.values().next().value,q=[i];s.delete(i);n++;while(q.length){i=q.pop();let x=i%w,y=Math.floor(i/w);for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){let a=x+dx,b=y+dy;if((dx||dy)&&a>=0&&a<w&&b>=0&&b<w&&s.delete(b*w+a))q.push(b*w+a)}}}return n}
function actual(a,f,line,rod){const l=cells(e.store.render(a,f,line.id)),r=cells(e.store.render(a,f,rod.id)),whole=cells(e.store.render(a,f));return {union:comps(new Set([...l,...r]),a.width),whole:comps(whole,a.width),edge:[...l].filter(i=>i%a.width===0||i%a.width===a.width-1||Math.floor(i/a.width)===0||Math.floor(i/a.width)===a.height-1).length}}
function canonicalFrame(a,f,line){const ids=Object.fromEntries(a.layers.map(l=>[l.id,l.name])),r={...structuredClone(f),overrides:Object.fromEntries(Object.entries(f.overrides).filter(([id])=>id!==line.id).map(([id,v])=>[ids[id],v]))};if(r.layerOrder)r.layerOrder=r.layerOrder.map(id=>ids[id]);return r}
try{
 const reports=[]
 for(let name of ['farmer','knight','orc','courier']){
  const prefix='../legacy/'+name+'/',m=JSON.parse(read(prefix+'manifest.json')),bytes=read(prefix+'master.spriteforge'),pid=call('project.import_file',{data:bytes.toString('base64')}).id,old=e.store.load(pid).p
  const newGroup=call('generator.create_character',{...m.recipe,projectId:'woodland'}).directionSet.members,p=e.store.load('woodland').p
  let report={name,active:0,changed:0,unchangedFrameState:0,sourceRemovedOrRecolored:0,addedLocalPixels:0,beforeUnion:0,afterUnion:0,beforeVisible:0,afterVisible:0,edge:0,details:[]}
  for(let [d,id]of Object.entries(m.members)){
   let a=old.assets[id],b=p.assets[newGroup[d]],la=a.layers.find(l=>l.name==='Fishing line'),lb=b.layers.find(l=>l.name==='Fishing line'),ra=a.layers.find(l=>l.name==='Fishing rod'),rb=b.layers.find(l=>l.name==='Fishing rod')
   assert.deepEqual(a.clips,b.clips);assert.deepEqual(a.skeleton.bones,b.skeleton.bones);assert.deepEqual(a.skeleton.chains,b.skeleton.chains)
   assert.deepEqual(a.layers.map(({id,...r})=>r),b.layers.map(({id,...r})=>r))
   for(let i=0;i<a.frames.length;i++){
    const A=a.frames[i],B=b.frames[i];assert.deepEqual(canonicalFrame(a,A,la),canonicalFrame(b,B,lb));report.unchangedFrameState++
    const ap=A.overrides[la.id]?.pixels,bp=B.overrides[lb.id]?.pixels;assert.equal(Boolean(ap),Boolean(bp))
    if(!ap)continue;
    report.active++;let l1=e.store.layerPixels(a,la,A.overrides[la.id]),l2=e.store.layerPixels(b,lb,B.overrides[lb.id])
    let removed=0,added=0,recolored=0
    for(let k=0;k<l1.data.length;k+=4){if(l1.data[k+3]&&l2.data[k+3]===0)removed++;else if(l1.data[k+3]&&!l1.data.subarray(k,k+4).equals(l2.data.subarray(k,k+4)))recolored++;else if(!l1.data[k+3]&&l2.data[k+3])added++}
    report.sourceRemovedOrRecolored+=removed+recolored;report.addedLocalPixels+=added;report.changed+=Number(ap!==bp)
    const prior=actual(a,i,la,ra),after=actual(b,i,lb,rb)
    report.beforeUnion+=Number(prior.union>1);report.afterUnion+=Number(after.union>1);report.beforeVisible+=Number(prior.whole>1);report.afterVisible+=Number(after.whole>1);report.edge+=after.edge
    assert.ok(after.whole<=prior.whole,'new whole break '+name+d+i)
    assert.ok(after.union<=prior.union,'new union break '+name+d+i)
    assert.ok(after.edge<=prior.edge,'new boundary pixel '+name+d+i)
    if(ap!==bp)report.details.push({d,index:i,tag:A.tag,added,removed,recolored,prior,after})
   }
  }
  reports.push(report);console.log(name,JSON.stringify({...report,details:undefined}))
 }
 fs.writeFileSync(new URL('fishing-regression-proof.json',here),JSON.stringify(reports,null,2))
}finally{e.store.db.close()}
