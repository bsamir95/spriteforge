import fs from 'node:fs'
import assert from 'node:assert/strict'
import {Engine} from '../../../core/index.js'
import {orderedLayers} from '../../../core/layer-placement.js'
const here=new URL('./',import.meta.url),q=JSON.parse(fs.readFileSync(new URL('catalog-proof.json',here))),e=new Engine(':memory:'),call=(t,a)=>{let r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result},group={}
function comps(cells){let s=new Set(cells),arr=[];while(s.size){let f=s.values().next().value,q=[f],out=[];s.delete(f);while(q.length){let i=q.pop(),x=i%32,y=Math.floor(i/32);out.push([x,y]);for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){if(!dx&&!dy)continue;let a=x+dx,b=y+dy;if(a>=0&&a<32&&b>=0&&b<32&&s.delete(b*32+a))q.push(b*32+a)}}arr.push(out)}return arr.sort((a,b)=>b.length-a.length)}
const cells=im=>new Set([...Array(1024).keys()].filter(i=>im.data[4*i+3]))
try{
 for(let [name,opt]of q.presets)group[name]=call('generator.create_character',{...opt,name:'Fishing diagnostic '+name,motion:'modular-study',facing:'all',actionPack:'extended'}).directionSet.members
 const p=e.store.load('woodland').p,records=[]
 for(let tag of ['fish-cast','fish-wait','fish-reel'])for(let r of q.catalog[tag].records)for(let f of r.frames){
 const a=p.assets[group[r.character][r.direction]],fr=a.frames[f.index],line=a.layers.find(l=>l.name==='Fishing line'),rod=a.layers.find(l=>l.name==='Fishing rod'),lo=fr.overrides[line.id],ro=fr.overrides[rod.id]
 if(!lo?.pixels)continue
 const local=cells(e.store.layerPixels(a,line,lo)),l=cells(e.store.render(a,f.index,line.id)),rr=cells(e.store.render(a,f.index,rod.id))
 const owners=new Map;for(let lay of orderedLayers(a.layers,fr.layerOrder)){if(!lay.visible||lay.opacity*(fr.overrides[lay.id]?.opacity??1)===0)continue;for(let i of cells(e.store.render(a,f.index,lay.id)))owners.set(i,lay.name)}
 const vis=new Set([...owners].filter(([_,v])=>v==='Fishing line').map(([i])=>i)),visRod=new Set([...owners].filter(([_,v])=>v==='Fishing rod').map(([i])=>i)),union=new Set([...l,...rr]),visUnion=new Set([...vis,...visRod])
 records.push({character:r.character,direction:r.direction,tag,position:f.clipPosition+1,index:f.index,localComponents:comps(local),renderedComponents:comps(l),rodLineUnion:comps(union),visibleComponents:comps(vis),visibleRodLineUnion:comps(visUnion),visibleWholeComponents:comps(owners.keys()).map(x=>x.length),occludedLinePixels:[...l].filter(i=>!vis.has(i)).length,contactOverlap:[...l].filter(i=>rr.has(i)).length})
 }
 fs.writeFileSync(new URL('fishing-line-after-proof.json',here),JSON.stringify(records,null,2));let sum={frames:records.length,localSplit:records.filter(r=>r.localComponents.length>1).length,renderSplit:records.filter(r=>r.renderedComponents.length>1).length,isolatedUnionSplit:records.filter(r=>r.rodLineUnion.length>1).length,visibleUnionSplit:records.filter(r=>r.visibleRodLineUnion.length>1).length,wholeSplit:records.filter(r=>r.visibleWholeComponents.length>1).length,isolatedOverlapZero:records.filter(r=>r.contactOverlap===0).length}
 console.log(sum)
 for(let r of records.filter(r=>r.visibleWholeComponents.length>1).slice(0,10))console.log(r.character,r.direction,r.tag,r.position,{local:r.localComponents.map(c=>c.length),render:r.renderedComponents.map(c=>c.length),union:r.rodLineUnion.map(c=>c.length),visibleUnion:r.visibleRodLineUnion.map(c=>c.length),occluded:r.occludedLinePixels,overlap:r.contactOverlap})
}finally{e.store.db.close()}
