import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {orderedLayers} from '../../../core/layer-placement.js'
const here=new URL('./',import.meta.url),q=JSON.parse(fs.readFileSync(new URL('catalog-proof.json',here))),e=new Engine(':memory:'),call=(t,a)=>{let r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result},group={},sha=b=>createHash('sha256').update(b).digest('hex')
function comps(cells,n8=false){let s=new Set(cells),out=[];while(s.size){let f=s.values().next().value,q=[f],arr=[];s.delete(f);while(q.length){let i=q.pop(),x=i%32,y=Math.floor(i/32);arr.push(i);for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){if(!dx&&!dy||!n8&&Math.abs(dx)+Math.abs(dy)>1)continue;let a=x+dx,b=y+dy;if(a>=0&&a<32&&b>=0&&b<32&&s.delete(b*32+a))q.push(b*32+a)}}out.push(arr)}return out.sort((a,b)=>b.length-a.length)}
try{
 for(let [name,opt]of q.presets)group[name]=call('generator.create_character',{...opt,name:'Owner diagnostic '+name,motion:'modular-study',facing:'all',actionPack:'extended'}).directionSet.members
 const p=e.store.load('woodland').p,records=[]
 for(let [tag,c]of Object.entries(q.catalog))for(let r of c.records)for(let f of r.frames){
   if(!f.edgePixels&&f.components.length===1)continue;
   const a=p.assets[group[r.character][r.direction]],im=e.store.render(a,f.index);assert.equal(sha(im.data),f.hash)
   const owners=new Map
   for(let l of orderedLayers(a.layers,a.frames[f.index].layerOrder)){if(!l.visible||l.opacity*(a.frames[f.index].overrides[l.id]?.opacity??1)===0)continue;let img=e.store.render(a,f.index,l.id);for(let i=0;i<1024;i++)if(img.data[4*i+3])owners.set(i,l.name)}
   const all=Array.from({length:1024},(_,i)=>i).filter(i=>im.data[4*i+3])
   assert.equal(owners.size,all.length)
   const key=i=>({x:i%32,y:Math.floor(i/32),owner:owners.get(i)}),fr4=comps(all).slice(1).map(a=>a.map(key)),fr8=comps(all,true).slice(1).map(a=>a.map(key)),edge=all.filter(i=>i%32===0||i%32===31||Math.floor(i/32)===0||Math.floor(i/32)===31).map(key)
   records.push({tag,character:r.character,direction:r.direction,position:f.clipPosition+1,index:f.index,fragment4:fr4,fragment8:fr8,edge})
 }
 fs.writeFileSync(new URL('owner-proof.json',here),JSON.stringify(records,null,2))
 const summary={};for(let r of records){let g=summary[r.tag]??={frames:0,f4:{},f8:{},edge:{},real8Frames:0};g.frames++;if(r.fragment8.length)g.real8Frames++;for(let [k,arr]of [['f4',r.fragment4.flat()],['f8',r.fragment8.flat()],['edge',r.edge]])for(let p of arr)g[k][p.owner]=(g[k][p.owner]??0)+1}console.log(summary)
}finally{e.store.db.close()}
