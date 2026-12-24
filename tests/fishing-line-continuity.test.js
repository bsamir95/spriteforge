import assert from 'node:assert/strict'
import test from 'node:test'
import { Engine } from '../core/index.js'
import { clipOrder } from '../core/clips.js'
import { orderedLayers } from '../core/layer-placement.js'

const presets=[
 ['farmer',{archetype:'farmer',character:'orchard-keeper',outfit:'#875636',hood:'#496d56',hair:'#a25538',hairstyle:'long',showScarf:false}],
 ['knight',{archetype:'temple-knight',outfit:'#44716e',scarf:'#397d78',feather:false,backpack:false}],
 ['orc',{archetype:'orc',outfit:'#825446',skin:'#93a960',bodyShape:'compact',backpack:false}],
 ['courier',{archetype:'female',outfit:'#4b647d',hood:'#7b493e',hair:'#483049',handProp:'lantern',showScarf:false,feather:false,backpack:false}]
]
const tags=['fish-cast','fish-wait','fish-reel']
function cells(im){return new Set(Array.from({length:im.w*im.h},(_,i)=>i).filter(i=>im.data[i*4+3]))}
function components(cells,w){let s=new Set(cells),n=0;while(s.size){let i=s.values().next().value,q=[i];s.delete(i);n++;while(q.length){i=q.pop();const x=i%w,y=Math.floor(i/w);for(let dx=-1;dx<=1;dx++)for(let dy=-1;dy<=1;dy++){const a=x+dx,b=y+dy;if((dx||dy)&&a>=0&&a<w&&b>=0&&b<w&&s.delete(b*w+a))q.push(b*w+a)}}}return n}
function call(e,t,a={}){const r=e.call(t,a);assert.ok(r.ok,t+JSON.stringify(r.error));return r.result}
export function fishingReport(e,a){
 const w=a.width,line=a.layers.find(l=>l.name==='Fishing line'),rod=a.layers.find(l=>l.name==='Fishing rod')
 assert.equal(a.skeleton.bindings.find(b=>b.layerId===line.id).boneId,'near-hand')
 const report={frames:0,localSplit:0,rodUnionSplit:0,visibleWholeSplit:0,edge:0,details:[]}
 for(const tag of tags)for(const [position,index] of clipOrder(a,tag).entries()){
   const f=a.frames[index],over=f.overrides[line.id]
   const expected=tag==='fish-wait'||tag==='fish-cast'&&position===5||tag==='fish-reel'&&position<4
   assert.equal(Boolean(over?.pixels),expected)
   if(!expected)continue
   report.frames++
   const local=cells(e.store.layerPixels(a,line,over)),l=cells(e.store.render(a,index,line.id)),r=cells(e.store.render(a,index,rod.id))
   const owner=new Map
   for(const p of orderedLayers(a.layers,f.layerOrder))if(p.visible&&p.opacity*(f.overrides[p.id]?.opacity??1)>0)for(const i of cells(e.store.render(a,index,p.id)))owner.set(i,p.name)
   const im=e.store.render(a,index),whole=cells(im),union=new Set([...l,...r]),visibleLine=new Set([...owner].filter(([i,n])=>n==='Fishing line').map(([i])=>i))
   assert.equal(whole.size,owner.size)
   const localSplit=components(local,w)>1,rodSplit=components(union,w)>1,wholeSplit=components(whole,w)>1,edge=[...visibleLine].filter(i=>i%w===0||i%w===w-1||Math.floor(i/w)===0||Math.floor(i/w)===w-1).length
   report.localSplit+=Number(localSplit);report.rodUnionSplit+=Number(rodSplit);report.visibleWholeSplit+=Number(wholeSplit);report.edge+=edge
   report.details.push({tag,position,index,localSplit,rodSplit,wholeSplit,edge})
 }
 return report
}
test('generated native fishing line retains connected visible pose after localized sampling correction',()=>{
 const e=new Engine(':memory:')
 try{
  let reports=[]
  for(const [name,opt] of presets){const group=call(e,'generator.create_character',{...opt,name,motion:'modular-study',facing:'all',actionPack:'extended'}).directionSet.members,p=e.store.load('woodland').p
   let per=Object.entries(group).map(([dir,id])=>({dir,...fishingReport(e,p.assets[id])}))
   assert.equal(per.reduce((n,r)=>n+r.frames,0),36);assert.equal(per.reduce((n,r)=>n+r.localSplit,0),0);assert.equal(per.reduce((n,r)=>n+r.edge,0),0);assert.equal(per.reduce((n,r)=>n+r.visibleWholeSplit,0),0,name+' visible line disconnected')
   reports.push({name,per})
  }
  assert.equal(reports.length,4)
  const group=call(e,'generator.create_character',{...presets[0][1],name:'Double density farmer',motion:'modular-study',facing:'all',actionPack:'extended',scale:2}).directionSet.members,p=e.store.load('woodland').p,per=Object.entries(group).map(([dir,id])=>({dir,...fishingReport(e,p.assets[id])}))
  assert.equal(per.reduce((n,r)=>n+r.frames,0),36);assert.equal(per.reduce((n,r)=>n+r.localSplit,0),0);assert.equal(per.reduce((n,r)=>n+r.edge,0),0)
  // Representative scale2 remains within authored raster scope; do not
  // assert all possible body profiles/rotations merely from scale1.
  console.log('fishing line counts',reports.map(r=>[r.name,r.per.reduce((n,x)=>n+x.rodUnionSplit,0),r.per.reduce((n,x)=>n+x.visibleWholeSplit,0)]), 'scale2 farmer',per.map(x=>[x.dir,x.rodUnionSplit,x.visibleWholeSplit]))
 }finally{e.store.db.close()}
})
