import assert from 'node:assert/strict'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Engine } from '../core/index.js'
import { Resvg } from '@resvg/resvg-js'
import { PNG } from 'pngjs'
import { blit, bounds, decode, resize } from '../core/raster.js'
import { clipOrder } from '../core/clips.js'
import { gif } from '../core/pack.js'

const out=process.argv[2]??'docs/images/native'
const marketPath=process.argv[3]??'output/atlas-mouse-canvas/Quay-Bell.spriteforge'
mkdirSync(out,{recursive:true})
const e=new Engine(':memory:')
const run=(tool,args={},projectId='woodland')=>{
  const r=e.call(tool,{projectId,...args})
  assert.ok(r.ok,tool+': '+r.error?.message)
  return r.result
}
const image=r=>decode(Buffer.from(r.data,'base64'))
const write=(name,im)=>writeFileSync(join(out,name),PNG.sync.write({width:im.w,height:im.h,data:im.data},{deflateLevel:9}))
const svg=(w,h,body)=>decode(Buffer.from(new Resvg(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><g font-family="DejaVu Sans,sans-serif">${body}</g></svg>`
).render().asPng()))
const text=(x,y,value,size,fill='#f3e8d5',weight=500,anchor='start')=>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" font-weight="${weight}" text-anchor="${anchor}">${value}</text>`
const rect=(x,y,w,h,r,fill)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`
const colors=['#242f38','#303949','#3c3432','#293a39','#3c3344','#33383e']
function strip(name,title,subtitle,items,{scale=2,cell=128}={}){
  const n=items.length,w=960,pad=28,step=(w-2*pad)/n
  const h=cell+172
  const board=svg(w,h,rect(0,0,w,h,16,'#171f28')+
    text(28,38,title,23)+text(28,64,subtitle,13,'#bccccc')+
    items.map(([label],i)=>{
      const x=pad+step*i
      return rect(x,87,step-10,cell+40,10,colors[i%colors.length])+
        text(x+(step-10)/2,cell+113,label,13,'#f0e1c8',650,'middle')
    }).join(''))
  for(const [i,[,im]] of items.entries()){
    assert.ok(bounds(im))
    assert.ok(im.w*scale<=step-10&&im.h*scale<=cell)
    blit(board,resize(im,im.w*scale,im.h*scale),Math.round(pad+step*i+(step-10-im.w*scale)/2),87+Math.round((cell-im.h*scale)/2))
  }
  write(name,board)
}
const kit=[['Lantern','lantern'],['Potion','potion'],['Chest','chest'],
  ['Crystal','gem'],['Stone','rock'],['Mushroom','mushroom']]
const styleIds=[['Flat','flat'],['Cartoon','cartoon'],['Color Wash','wash'],['Ink','ink'],['Neon','neon']]
try{
  strip('field-kit.png','Field kit','Six native 32 px item sprites  /  one shared 3/4 projection',
    kit.map(([label,kind],i)=>[label,image(run('generator.preview',{kind,seed:[48,81,139,267,12,512][i],
      style:'pixel',width:32,height:32,resolution:32,light:'left',projection:'item-kit',shadow:false,...(['chest','potion','mushroom'].includes(kind)?{framing:'full'}:{})}))]),
    {scale:3,cell:96})
  const {id:project}=run('project.import_file',{data:readFileSync(marketPath).toString('base64')})
  const {assets}=run('workspace.inspect',{},project)
  const bell=assets.find(a=>a.name==='Quay Bell')
  const scene=assets.find(a=>a.name==='Caspian Fish Market · Quay Bell')
  assert.ok(bell&&scene)
  strip('quay-bell-styles.png','One shape, five looks','An original 36 × 42 asset drawn on the canvas. Linked geometry, not image conversion.',
    styleIds.map(([label,style])=>[label,image(run('style_family.preview',{assetId:bell.id,style},project))]),
    {scale:3,cell:126})
  const market=image(run('scene.stage.preview',{assetId:scene.id},project))
  assert.deepEqual([market.w,market.h],[384,256])
  const hero=svg(960,616,rect(0,0,960,616,15,'#16232a')+
    text(28,36,'SPRITEFORGE',15,'#8bc8b7',700)+text(28,67,'Caspian Fish Market',27)+
    text(932,62,'SCENE EDITOR · 2×',12,'#c2d5cf',650,'end')+
    rect(90,82,780,524,5,'#395a61'))
  blit(hero,resize(market,768,512),96,88)
  write('caspian-market.png',hero)

  const cast=[
    ['Orchard keeper',{archetype:'farmer',outfit:'#80553f',hood:'#64755a',hair:'#a96644',showScarf:false},'mine','mining.gif','right'],
    ['Harbor knight',{archetype:'temple-knight',outfit:'#436e72',scarf:'#496d66',feather:false,backpack:false},'block','guard.gif','right'],
    ['Ashridge runner',{archetype:'orc',outfit:'#8e604e',skin:'#9ba968',bodyShape:'compact',backpack:false},'dodge','dodge.gif','right'],
    ['Lamplight courier',{archetype:'female',outfit:'#556384',hood:'#954c4a',hair:'#613e49',handProp:'lantern',feather:false,backpack:false},'carry-walk','carry.gif','right'],
  ]
  const sprites=cast.map(([name,options,tag,file,direction])=>{
    const {directionSet}=run('generator.create_character',{...options,name,motion:'modular-study',facing:'all',actionPack:'extended'})
    const {p}=e.store.load('woodland')
    const a=p.assets[directionSet.members[direction]]
    const frames=clipOrder(a,tag).map(frame=>({asset:a,frame,image:e.store.render(a,frame)}))
    assert.ok(frames.length>1)
    writeFileSync(join(out,file),gif(frames,4,true))
    const front=p.assets[directionSet.members.down]
    return [name,e.store.render(front,clipOrder(front,'idle')[0])]
  })
  strip('character-cast.png','Four editable characters','Native layered template variants  /  actual front idle frames',sprites,{scale:4,cell:128})
  console.log('Verified native generator, character and scene art. Wrote four PNG boards and four real animation previews.')
}finally{e.store.db.close()}
