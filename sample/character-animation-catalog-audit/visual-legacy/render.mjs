// Read-only audit of the current procedural 37 action catalog, rendered
// directly by SpriteForge in a disposable in-memory project.
import fs from 'node:fs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {Engine} from '../../../core/index.js'
import {clipOrder} from '../../../core/clips.js'
import {bitmap,blit,png,bounds} from '../../../core/raster.js'
const here=new URL('./',import.meta.url),put=(n,b)=>fs.writeFileSync(new URL(n,here),b),sha=b=>createHash('sha256').update(b).digest('hex')
const e=new Engine(':memory:'),call=(t,a={})=>{const r=e.call(t,a);assert.ok(r.ok,t+' '+JSON.stringify(r.error));return r.result}
const variants=[
 ['farmer',{archetype:'farmer',character:'orchard-keeper',outfit:'#875636',hood:'#496d56',hair:'#a25538',hairstyle:'long',showScarf:false}],
 ['knight',{archetype:'temple-knight',outfit:'#44716e',scarf:'#397d78',feather:false,backpack:false}],
 ['orc',{archetype:'orc',outfit:'#825446',skin:'#93a960',bodyShape:'compact',backpack:false}]
],dirs=['down','right','up','left']
try{
 const groups={},assets=[]
 for(let [name,options]of variants){let r=call('generator.create_character',{...options,name:'Visual audit '+name,motion:'modular-study',facing:'all',actionPack:'extended'});groups[name]=r.directionSet.members;console.log(name,groups[name])}
 const p=e.store.load('woodland').p
 for(let [name]of variants)for(let d of dirs){const a=p.assets[groups[name][d]];assert.equal(a.width,32);assert.equal(a.height,32);assets.push({name,d,a})}
 const tags=assets[0].a.clips.map(c=>c.tag);assert.equal(tags.length,37);assert.equal(new Set(tags).size,37)
 const rows=[],catalog={}
 for(let tag of tags){
  let count=clipOrder(assets[0].a,tag).length
  const board=bitmap(count*32,assets.length*32),records=[]
  for(let [i,{name,d,a}]of assets.entries()){
   let order=clipOrder(a,tag);assert.equal(order.length,count)
   const r={character:name,direction:d,assetId:a.id,loop:a.clips.find(c=>c.tag===tag).loop,frames:[]}
   for(let [j,index]of order.entries()){
    let im=e.store.render(a,index),b=bounds(im);assert.ok(b,tag+' blank '+name+' '+d+' '+index)
    const opaque=[...Array(1024).keys()].filter(i=>im.data[i*4+3]),remain=new Set(opaque),comp=[]
    while(remain.size){let q=[remain.values().next().value];remain.delete(q[0]);let n=0;while(q.length){let i=q.pop(),x=i%32,y=Math.floor(i/32);n++;for(let [u,v]of [[x-1,y],[x+1,y],[x,y-1],[x,y+1]])if(u>=0&&v>=0&&u<32&&v<32&&remain.delete(v*32+u))q.push(v*32+u)}comp.push(n)}
    r.frames.push({clipPosition:j,index,event:a.frames[index].event??null,duration:a.frames[index].duration,hash:sha(im.data),bbox:b,pixels:opaque.length,components:comp.sort((a,b)=>b-a),edgePixels:opaque.filter(i=>i%32===0||i%32===31||Math.floor(i/32)===0||Math.floor(i/32)===31).length})
    blit(board,im,j*32,i*32)
   }
   r.unique=new Set(r.frames.map(f=>f.hash)).size
   records.push(r)
  }
  put(tag+'-native.png',png(board));catalog[tag]={count,records};console.log(tag,count)
 }
 put('catalog-proof.json',JSON.stringify({scope:'Current 37 procedural clips, all 3 representative forms × 4 directions; 12 native assets, no art changes',tags,groups,catalog,presets:variants,dirs,assets:assets.map(a=>({name:a.name,direction:a.d,assetId:a.a.id,frameCount:a.a.frames.length,layerNames:a.a.layers.map(l=>l.name)}))},null,2))
 console.log('Actual clip renders',Object.values(catalog).reduce((n,r)=>n+r.count*12,0))
}finally{e.store.db.close()}
