// Opt-in reviewed native field action pilot. Field effects are separate
// authored tile rasters; the source terrain, actor, and atlas never mutate.
import { z, id, int } from './registry.js'
import { bounds, blit, check, region } from './raster.js'
import { findAsset } from './store.js'
import { prepareCultivation } from './scene-cultivation.js'

const tileSize=32
const tileCoord=int(0,31)
export const sceneFieldSchema=z.strictObject({
  mode:z.enum(['down-right','down-left-right']),
  cells:z.array(z.tuple([tileCoord,tileCoord])).min(1).max(64),
  dugAssetId:id,
  wetAssetId:id,
  cultivation:z.strictObject({seedAssetId:id,cropAssetId:id,ripeCells:z.array(z.tuple([tileCoord,tileCoord])).max(64)}).optional(),
})

export function nativeFieldDirections(mode){
  check(mode==='down-right'||mode==='down-left-right','Unsupported native field mode')
  return mode==='down-left-right'?['down','left','right']:['down','right']
}

const pixelEqual=(a,b)=>a.w===b.w&&a.h===b.h&&Buffer.from(a.data).equals(Buffer.from(b.data))
const binaryAlpha=b=>{
  for(let i=3;i<b.data.length;i+=4)if(b.data[i]!==0&&b.data[i]!==255)return false
  return true
}
const intersection=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y
const clonedBitmap=b=>({...b,data:Buffer.from(b.data)})

function overlay(ctx,assetId) {
  const a=findAsset(ctx.p,assetId)
  check(a.width===tileSize&&a.height===tileSize&&a.frames.length===1&&
    !a.atlasId&&!a.tileset&&!a.grid&&!a.sceneStage&&!a.styleFamily&&!a.directionSet&&!a.skeleton&&!a.rigs?.length,
  'Native field requires an independent static 32×32 overlay asset')
  const raster=ctx.store.render(a)
  check(bounds(raster)&&binaryAlpha(raster),'Native field overlay requires nonempty native binary alpha pixels')
  return raster
}

function validateCell(scene,props,pathOverlay,terrain,linked,col,row,dug,wet) {
  const {map,tileset}=linked
  const {width,height,grid,cells}=map
  check(tileset.recipe.foreground==='soil'&&tileset.recipe.background==='grass',
    'Native field requires a linked soil/grass terrain atlas')
  check(col>0&&row>0&&col<width-1&&row<height-1&&
    [-1,0,1].every(dy=>[-1,0,1].every(dx=>grid[row+dy]?.[col+dx]==='1')),
  'Native field requires a full interior soil cell, not a transition or map edge')
  const full=tileset.tiles.find(t=>t.id===tileset.lookup[255])
  const cellTile=tileset.tiles.find(t=>t.id===cells[row*width+col])
  check(full&&cellTile&&cellTile.material==='soil'&&cellTile.mask===full.mask,
    'Native field nominated tile is not full soil artwork')
  check(!scene.blocked.some(([x,y])=>x===col&&y===row),'Native field cell is blocked')
  const x=col*tileSize,y=row*tileSize,rect={x,y,w:tileSize,h:tileSize}
  for(const p of props){
    const {raster,anchor=[p.raster.w/2,p.raster.h]}=p
    const drawn={x:Math.floor(p.x-anchor[0]),y:p.y-anchor[1],w:raster.w,h:raster.h}
    check(!intersection(rect,drawn),'Native field cell overlaps a placed prop')
    const shapes=p.collisionFootprints??(p.collision?[{...p.collision,dx:0,dy:0}]:[])
    check(!shapes.some(s=>intersection(rect,{x:p.x+s.dx-s.width/2,y:p.y+s.dy-s.height/2,w:s.width,h:s.height})),
      'Native field cell overlaps a prop collision footprint')
  }
  if(pathOverlay)check(!bounds(region(pathOverlay.raster,x,y,tileSize,tileSize)),
    'Native field cell overlaps a visible path overlay')
  const base=region(terrain,x,y,tileSize,tileSize),dugState=blit(clonedBitmap(base),dug),wetState=blit(clonedBitmap(base),wet)
  check(!pixelEqual(base,dugState)&&!pixelEqual(base,wetState)&&!pixelEqual(dugState,wetState),
    'Native field bare, dug and wet tile pixels must be distinct')
  // Preserve a four-pixel soil fringe for seamless native map joins. This
  // accepts either a transparent inset patch or an opaque tile authored
  // from the matching baseline. Check every actual nominated tile variant.
  for(let v=0;v<tileSize;v++)for(let u=0;u<tileSize;u++)if(u<4||v<4||u>=28||v>=28){
    const i=(v*tileSize+u)*4
    check(base.data.readUInt32BE(i)===dugState.data.readUInt32BE(i)&&
      base.data.readUInt32BE(i)===wetState.data.readUInt32BE(i),
    'Native field overlay must preserve the actual soil tile four-pixel perimeter')
  }
}

function actionOrder(asset, facing, tag, event) {
  const tagged=asset.frames.flatMap((f,i)=>f.tag===tag?[i]:[])
  const matching=asset.clips?.filter(c=>c.tag===tag)??[]
  const order=matching[0]?.order??tagged
  check(matching.length===1&&matching[0].direction===facing&&matching[0].loop===false&&
    Array.isArray(order)&&order.length>=3&&order.length<=32&&order.length===tagged.length&&
    new Set(order).size===order.length&&order.every(i=>tagged.includes(i)&&
      Number.isInteger(asset.frames[i].duration)&&asset.frames[i].duration>=10&&
      asset.frames[i].duration<=60000&&asset.frames[i].sfx===undefined),
  'Native field requires a unique non-looping authored '+facing+' '+tag+' clip with valid order')
  const events=order.flatMap((f,i)=>asset.frames[f].event?[{pos:i,name:asset.frames[f].event}]:[])
  check(events.length===1&&events[0].name===event&&events[0].pos>0&&events[0].pos<order.length-1,
    'Native field needs exact once-only '+event+' inside '+facing+' '+tag+' clip')
  return {order,eventPosition:events[0].pos}
}
function singleLayer(asset,name) {
  const matches=asset.layers.filter(l=>l.name===name)
  check(matches.length===1&&matches[0].visible&&matches[0].opacity===1&&matches[0].blend==='normal',
    'Native field requires one visible authored '+name+' layer')
  return matches[0]
}
const touches=(a,b)=>[...a].some(i=>{
  const x=i%tileSize,y=Math.floor(i/tileSize)
  return [[x,y],[x-1,y],[x+1,y],[x,y-1],[x,y+1]].some(([u,v])=>
    u>=0&&v>=0&&u<tileSize&&v<tileSize&&b.has(v*tileSize+u))
})

// Actual visible ownership, not a guessed distance in front of the feet.
// Verify that the raw native layer colors reproduce the actual composite.
function frameOwners(ctx,a,index) {
  const f=a.frames[index],owner=new Map(),pixels=new Map(),store=ctx.store
  for(const li of f.layerOrder??a.layers.map(l=>l.id)){
    const l=a.layers.find(l=>l.id===li)
    if(!l.visible||l.opacity*(f.overrides?.[li]?.opacity??1)===0)continue
    check(l.opacity*(f.overrides?.[li]?.opacity??1)===1&&l.blend==='normal',
      'Native field ownership requires opaque normal layers')
    const im=store.render(a,index,li)
    check(binaryAlpha(im),'Native field requires binary-alpha native action layers')
    for(let i=3;i<im.data.length;i+=4)if(im.data[i]){
      const k=(i-3)/4
      owner.set(k,li);pixels.set(k,im.data.readUInt32BE(i-3))
    }
  }
  const actual=store.render(a,index)
  for(let i=0;i<actual.data.length;i+=4)check(actual.data.readUInt32BE(i)===(pixels.get(i/4)??0),
    'Native field layer owners do not reproduce actual composed pixels')
  return li=>new Set([...owner].filter(([_,id])=>id===li).map(([p])=>p))
}
function bottomOffsets(pixels,anchor) {
  const lowest=Math.max(...[...pixels].map(p=>Math.floor(p/tileSize)))
  return [...pixels].filter(p=>Math.floor(p/tileSize)===lowest)
    .map(p=>[p%tileSize-anchor[0],lowest-anchor[1]])
}

function deriveFacing(ctx,view,anchor,facing) {
  const a=view.asset
  check(a.width===tileSize&&a.height===tileSize,'Native field pilot needs the reviewed 32×32 actor')
  const tool=singleLayer(a,'Gardening spade'),soil=singleLayer(a,'Soil contact cue')
  const can=singleLayer(a,'Watering can'),drops=singleLayer(a,'Water drops')
  const near=singleLayer(a,'Near hand'),far=singleLayer(a,'Far hand')
  const dig=actionOrder(a,facing,'dig','dig_ground'),water=actionOrder(a,facing,'water','pour')
  const offsets={dig:[],water:[]}
  const inactive=(i,l)=> {
    const f=a.frames[i]
    return (f.overrides?.[l.id]?.opacity??1)===0||!bounds(ctx.store.render(a,i,l.id))
  }
  for(const tag of ['idle','walk','run'])for(const i of view.orders[tag]??[])check(
    [tool,soil,can,drops].every(l=>inactive(i,l)),
    'Native field equipment leaked into ordinary player locomotion')
  for(const [i,index]of dig.order.entries()){
    check(inactive(index,can)&&inactive(index,drops),'Native field Dig must not show watering equipment')
    if(i!==dig.eventPosition)check(inactive(index,soil),'Native field soil contact cue visible outside Dig event')
    const owned=frameOwners(ctx,a,index),t=owned(tool.id)
    check(t.size&&touches(t,owned(near.id))&&touches(t,owned(far.id)),
      'Native field Dig needs both actual visible hand/tool contacts')
    if(i===dig.eventPosition){
      const s=owned(soil.id)
      check(s.size&&touches(t,s),'Native field Dig event lacks actual blade/soil contact')
      offsets.dig=bottomOffsets(s,anchor)
    }
  }
  let visibleFlows=0
  for(const [i,index]of water.order.entries()){
    check(inactive(index,tool)&&inactive(index,soil),'Native field Water must not show digging equipment')
    const owned=frameOwners(ctx,a,index),t=owned(can.id),w=owned(drops.id)
    check(t.size&&touches(t,owned(near.id)), 'Native field Water needs actual visible hand/can contact')
    if(i>=water.eventPosition&&i<water.eventPosition+3){
      check(w.size&&touches(t,w),'Native field pour event or subsequent flow lacks actual spout/drop contact')
      offsets.water.push(...bottomOffsets(w,anchor));visibleFlows++
    }else check(inactive(index,drops)&&!w.size,'Native field drops must be confined to the three authored pour frames')
  }
  check(visibleFlows===3,'Native field must include three consecutive authored pour frames')
  for(const tag of ['dig','water']){
    const points=[...new Map(offsets[tag].map(p=>[p.join(','),p])).values()]
      .sort((a,b)=>a[1]-b[1]||a[0]-b[0])
    check(points.length&&points.length<=128&&points.every(([dx,dy])=>Number.isInteger(dx)&&Number.isInteger(dy)&&
      dx+anchor[0]>=0&&dx+anchor[0]<a.width&&dy+anchor[1]>=0&&dy+anchor[1]<a.height&&dy>=0&&
      (facing==='down'?dy>0:facing==='left'?dx<0:dx>0)),
    'Native field contact offsets are outside the reviewed native ground plane')
    offsets[tag]=points
  }
  return {offsets,orders:{'field-dig':dig.order,'field-water':water.order}}
}

export function prepareNativeField(ctx,scene,player,props,terrain,pathOverlay,linked) {
  const config=scene.player?.field
  if(!config)return
  check(!scene.player.carry,'Native field and native carry are mutually exclusive pilots')
  check(scene.player.directionMode==='eight'&&scene.player.anchorMode==='authored'&&
    nativeFieldDirections(config.mode).every(facing=>player?.views?.[facing])&&Number.isFinite(scene.player.walkSpeed)&&Number.isFinite(scene.player.walkProjectionY),
    'Native field requires eight directional views, authored integer player anchor, explicit walk speed and projection')
  check(linked&&linked.map&&linked.tileset,'Native field requires a verified editable Tileset Creator terrain')
  check(config.dugAssetId!==config.wetAssetId,'Choose distinct dug and wet native field assets')
  const dug=overlay(ctx,config.dugAssetId),wet=overlay(ctx,config.wetAssetId)
  const set=new Set(config.cells.map(c=>c.join(',')))
  check(set.size===config.cells.length,'Duplicate native field cell')
  for(const [x,y]of config.cells)validateCell(scene,props,pathOverlay,terrain,linked,x,y,dug,wet)
  const prepared=Object.fromEntries(nativeFieldDirections(config.mode).map(facing=>[
    facing,deriveFacing(ctx,player.views[facing],player.anchor,facing)]))
  for(const [facing,{orders}]of Object.entries(prepared))Object.assign(player.views[facing].orders,orders)
  const cultivation=prepareCultivation(ctx,config,player,{overlay,actionOrder,singleLayer,frameOwners,touches,binaryAlpha})
  return {
    manifest:{mode:config.mode,cells:config.cells,dugImage:'field-dug.png',wetImage:'field-wet.png',
      views:Object.fromEntries(Object.entries(prepared).map(([facing,p])=>[facing,p.offsets])),...(cultivation?{cultivation:cultivation.manifest}:{})},
    groundImages:{'field-dug.png':dug,'field-wet.png':wet,...cultivation?.groundImages},terrainExport:linked,
    ...(cultivation?{viewFrames:cultivation.viewFrames}:{})
  }
}
