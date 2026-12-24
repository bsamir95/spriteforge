// Native front-facing Plant/Harvest pilot. World art and actor-held art are
// two separate ownership domains; the source rig, layers and frames remain
// editable and unchanged. Only scene export strips already persistent pixels.
import { bitmap, bounds, blit, check, region } from './raster.js'
const side=32
const activePixels=im=>Array.from({length:side*side},(_,p)=>p).filter(p=>im.data[p*4+3])
const equal=(a,b)=>a.w===b.w&&a.h===b.h&&Buffer.from(a.data).equals(Buffer.from(b.data))
const matchCrop=(a,b)=>{
  const x=bounds(a),y=bounds(b)
  return x&&y&&x.w===y.w&&x.h===y.h&&equal(region(a,x.x,x.y,x.w,x.h),region(b,y.x,y.y,y.w,y.h))
}
const contains=(source,part)=>activePixels(part).every(i=>source.data.readUInt32BE(i*4)===part.data.readUInt32BE(i*4))
const inactive=(ctx,a,index,l)=>(a.frames[index].overrides?.[l.id]?.opacity??1)===0||!bounds(ctx.store.render(a,index,l.id))
function exactWorldPlacement(source,target,anchor,event){
  check(matchCrop(source,target),'Cultivation overlay must exactly match the native authored world pixels, translated only')
  const a=bounds(source),b=bounds(target)
  const dx=b.x-a.x,dy=b.y-a.y,root=[anchor[0]+dx,anchor[1]+dy]
  check(root.every(v=>Number.isInteger(v)&&v>=0&&v<side),'Cultivation overlay requires a native actor root within the target cell')
  check(equal(blit(bitmap(side,side),source,dx,dy),target),'Cultivation overlay has pixels outside the exact translated world artwork')
  const offsets=activePixels(source).map(i=>[i%side-anchor[0],Math.floor(i/side)-anchor[1]])
  check(offsets.length>0&&offsets.length<=128&&offsets.every(([x,y])=>root[0]+x>=4&&root[0]+x<28&&root[1]+y>=4&&root[1]+y<28),
    'Cultivation world pixels must retain a transparent four-pixel tile perimeter')
  return {offsets,root,event}
}
function spriteWithoutWorld(ctx,a,index,layer,source){
  // Original frame ownership has already been checked by frameOwners.
  // Compose normal binary-alpha visible layers again at native coords.
  const out=bitmap(side,side),f=a.frames[index],remove=activePixels(source)
  for(const id of f.layerOrder??a.layers.map(l=>l.id)){
    const l=a.layers.find(l=>l.id===id)
    if(!l.visible||!(f.overrides?.[id]?.opacity??1))continue
    const im=ctx.store.render(a,index,id)
    if(id===layer.id)for(const p of remove)im.data.fill(0,p*4,p*4+4)
    blit(out,im)
  }
  // The actual same-position world sprite behind the actor must reconstruct
  // every source RGBA byte, including where a hand occludes part of a crop.
  check(equal(blit(blit(bitmap(side,side),source),out),ctx.store.render(a,index)),
    'Cultivation ownership split cannot reproduce the exact native composite')
  return out
}
export function prepareCultivation(ctx,config,player,{overlay,actionOrder,singleLayer,frameOwners,touches,binaryAlpha}){
  const c=config.cultivation
  if(!c)return
  check(config.mode==='down-left-right','Cultivation requires the explicit three-facing native field mode')
  const selected=new Set(config.cells.map(cell=>cell.join(','))),ripe=new Set(c.ripeCells.map(cell=>cell.join(',')))
  check(ripe.size===c.ripeCells.length&&[...ripe].every(key=>selected.has(key)),'Cultivation ripe cells must be a unique explicit subset of field cells')
  check(new Set([config.dugAssetId,config.wetAssetId,c.seedAssetId,c.cropAssetId]).size===4,'Cultivation requires distinct native soil, seed and crop assets')
  const seed=overlay(ctx,c.seedAssetId),crop=overlay(ctx,c.cropAssetId)
  const view=player.views.down,a=view.asset,anchor=player.anchor
  const pouch=singleLayer(a,'Seed pouch'),seedLayer=singleLayer(a,'Planting seed')
  const planted=singleLayer(a,'Harvest planted turnip'),held=singleLayer(a,'Harvest held turnip')
  const near=singleLayer(a,'Near hand'),far=singleLayer(a,'Far hand')
  const excluded=['Gardening spade','Soil contact cue','Watering can','Water drops'].map(name=>singleLayer(a,name))
  const plant=actionOrder(a,'down','plant','plant_seed'),harvest=actionOrder(a,'down','harvest','harvest_grasp')
  check(plant.eventPosition>=2&&plant.eventPosition+3<plant.order.length&&harvest.eventPosition>=1,
    'Cultivation requires authored seed release/settle/recover and pre-grasp crop phases')
  const settled=ctx.store.render(a,plant.order[plant.eventPosition+1],seedLayer.id)
  const worldCrop=ctx.store.render(a,harvest.order[0],planted.id)
  check(binaryAlpha(settled)&&activePixels(settled).length===3&&binaryAlpha(worldCrop)&&activePixels(worldCrop).length>0,
    'Cultivation requires the native settled seed and planted crop artwork')
  const actions={plant:exactWorldPlacement(settled,seed,anchor,'plant_seed'),harvest:exactWorldPlacement(worldCrop,crop,anchor,'harvest_grasp')}
  const replacements=new Map()
  for(const tag of ['idle','walk','run','field-dig','field-water'])for(const i of view.orders[tag]??[])
    check([pouch,seedLayer,planted,held].every(l=>inactive(ctx,a,i,l)),'Cultivation equipment leaks into ordinary action clips')
  let heldSeedContacts=0
  for(const [pos,index]of plant.order.entries()){
    check([planted,held,...excluded].every(l=>inactive(ctx,a,index,l)),'Plant must not show unrelated equipment')
    const owned=frameOwners(ctx,a,index),seeds=owned(seedLayer.id),raw=ctx.store.render(a,index,seedLayer.id)
    check(owned(pouch.id).size&&touches(owned(pouch.id),owned(far.id)),'Plant requires a real visible pouch grip')
    if(pos<plant.eventPosition){
      check(activePixels(settled).every(p=>!raw.data[p*4+3]),'Plant world seed must not exist before its release event')
      if(seeds.size){
        check(touches(seeds,owned(near.id)),'Plant seed must contact the visible hand before release')
        heldSeedContacts++
      }
    }else if(pos<=plant.eventPosition+2){
      check(contains(raw,settled)&&activePixels(settled).every(p=>seeds.has(p)),'Plant release and settle must contain the exact visible world seed')
      if(pos===plant.eventPosition)check(seeds.size>activePixels(settled).length&&touches(seeds,owned(near.id)),'Plant event must include actual visible seed-hand release')
      else check(equal(raw,settled),'Plant settled seed must remain unchanged')
      replacements.set(index,spriteWithoutWorld(ctx,a,index,seedLayer,settled))
    }else check(!seeds.size,'Plant recovered pose must not keep a second world seed')
  }
  check(heldSeedContacts>=2,'Plant requires at least two real held seed contact poses')
  for(const [pos,index]of harvest.order.entries()){
    check([pouch,seedLayer,...excluded].every(l=>inactive(ctx,a,index,l)),'Harvest must not show unrelated equipment')
    const owned=frameOwners(ctx,a,index),raw=ctx.store.render(a,index,pos<harvest.eventPosition?planted.id:held.id)
    if(pos<harvest.eventPosition){
      check(inactive(ctx,a,index,held)&&equal(raw,worldCrop)&&owned(planted.id).size,'Harvest pre-grasp world crop must remain fixed and visible')
      replacements.set(index,spriteWithoutWorld(ctx,a,index,planted,worldCrop))
    }else{
      check(inactive(ctx,a,index,planted)&&owned(held.id).size&&touches(owned(held.id),owned(near.id))&&matchCrop(raw,worldCrop),
        'Harvest must preserve the exact crop and visible hand grip with exclusive held ownership')
      if(pos===harvest.eventPosition)check(equal(raw,worldCrop),'Harvest grasp must transfer at the identical native world location')
    }
  }
  Object.assign(view.orders,{'field-plant':plant.order,'field-harvest':harvest.order})
  return {manifest:{seedImage:'field-seed.png',cropImage:'field-crop.png',ripeCells:c.ripeCells,actions},
    groundImages:{'field-seed.png':seed,'field-crop.png':crop},
    viewFrames:{down:replacements}}
}
export function drawInitialCultivation(image,field,x=0,y=0){
  const c=field?.manifest.cultivation
  if(c)for(const [col,row]of c.ripeCells){
    blit(image,field.groundImages['field-wet.png'],col*side-x,row*side-y)
    blit(image,field.groundImages[c.cropImage],col*side-x,row*side-y)
  }
  return image
}
