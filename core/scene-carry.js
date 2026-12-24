// Opt-in, native front-only world crate pilot. Keep the source artwork and
// its occlusion: body-only frames are emitted only while the prop is in the
// world, and all held frames use the original authored composite.
import { z, int } from './registry.js'
import { blit, bounds, check, region } from './raster.js'

export const sceneCarrySchema = z.strictObject({
  propIndex: int(0, 31),
  carrySpeed: z.number().min(1).max(512),
})

const tags = ['floor-pickup', 'floor-putdown', 'carry-idle', 'carry-walk']
const pixelEqual = (a, b) => a.w === b.w && a.h === b.h && Buffer.from(a.data).equals(Buffer.from(b.data))
const binaryAlpha = b => {
  for (let i = 3; i < b.data.length; i += 4) if (b.data[i] !== 0 && b.data[i] !== 255) return false
  return true
}
const equalPoint = (a, b) => a?.length === 2 && b?.length === 2 && a.every((x, i) => x === b[i])

// Touch is same pixel or a four-connected neighbour, not merely overlapping
// bounding boxes. An isolated contact is not asserted to be visible through
// another body layer.
function touches(a,b) {
  for(let y=0;y<a.h;y++)for(let x=0;x<a.w;x++) {
    if(!a.data[(y*a.w+x)*4+3]) continue
    for(const [u,v] of [[x,y],[x-1,y],[x+1,y],[x,y-1],[x,y+1]])
      if(u>=0&&u<b.w&&v>=0&&v<b.h&&b.data[(v*b.w+u)*4+3]) return true
  }
  return false
}

function ordersFor(asset) {
  return Object.fromEntries(tags.map(tag => {
    const matching = asset.clips?.filter(c => c.tag === tag) ?? []
    const loop = tag.startsWith('carry-')
    const tagged = asset.frames.flatMap((f, index) => f.tag === tag ? [index] : [])
    const order = matching[0]?.order ?? tagged
    check(matching.length === 1 && matching[0].direction === 'down' && matching[0].loop === loop &&
      Array.isArray(order) && order.length >= (tag === 'carry-idle' ? 1 : 2) && order.length <= 32 &&
      order.length === tagged.length && new Set(order).size === order.length && order.every(index =>
        tagged.includes(index) && Number.isInteger(asset.frames[index].duration) &&
        asset.frames[index].duration >= 10 && asset.frames[index].duration <= 60000),
    'Native carry needs a unique, authored front ' + tag + ' clip with valid order and loop')
    return [tag, order]
  }))
}

function eventPositions(asset, order, expected, tag) {
  const events = order.flatMap((index, i) => {
    const f = asset.frames[index]
    check(f.sfx === undefined, 'Native carry does not support frame SFX in ' + tag)
    return f.event ? [{ event: f.event, position: i }] : []
  })
  check(events.length === expected.length && events.every((item, i) => item.event === expected[i]),
    'Native carry needs ordered, once-only events in ' + tag + ': ' + expected.join(', '))
  return events.map(e => e.position)
}

function validateInitialApproach(scene, props, prop, floorOffset, width, height, objectAnchor) {
  check(prop.x - objectAnchor[0] >= 0 && prop.y - objectAnchor[1] >= 0 &&
    prop.x - objectAnchor[0] + prop.raster.w <= width && prop.y - objectAnchor[1] + prop.raster.h <= height,
  'Native carry prop raster extends outside the scene')
  const x = prop.x - floorOffset[0], y = prop.y - floorOffset[1]
  const radius = 5
  check(x - radius >= 0 && x + radius <= width && y - radius >= 0 && y + radius <= height,
    'Native carry has no valid front approach in the map')
  const blocked = (cx, cy, w, h) => {
    const dx = Math.max(0, Math.abs(x-cx)-w/2), dy = Math.max(0, Math.abs(y-cy)-h/2)
    return dx*dx+dy*dy <= radius*radius
  }
  const left=prop.x-objectAnchor[0], top=prop.y-objectAnchor[1]
  const right=left+prop.raster.w, bottom=top+prop.raster.h
  const propOverlaps=(cx,cy,w,h) => left < cx+w/2 && right > cx-w/2 && top < cy+h/2 && bottom > cy-h/2
  check(!scene.blocked.some(([col,row]) => blocked(col*32+16,row*32+16,32,32)),
    'Native carry front approach overlaps a blocked tile')
  check(!scene.blocked.some(([col,row]) => propOverlaps(col*32+16,row*32+16,32,32)),
    'Native carry initial prop overlaps a blocked tile')
  for (const obj of props) {
    const shapes = obj.collisionFootprints ?? (obj.collision ? [{...obj.collision, dx:0, dy:0}] : [])
    check(!shapes.some(s => blocked(obj.x+s.dx,obj.y+s.dy,s.width,s.height)),
      'Native carry front approach overlaps a prop collision footprint')
    check(!shapes.some(s => propOverlaps(obj.x+s.dx,obj.y+s.dy,s.width,s.height)),
      'Native carry initial prop overlaps a prop collision footprint')
  }
}

export function prepareNativeCarry(ctx, scene, player, props, width, height) {
  const config = scene.player?.carry
  if (!config) return
  check(scene.player.directionMode === 'eight' && scene.player.anchorMode === 'authored' &&
    player?.views?.down && Number.isFinite(scene.player.walkSpeed) &&
    Number.isFinite(scene.player.walkProjectionY) && config.carrySpeed <= scene.player.walkSpeed,
  'Native carry requires eight directional views, authored anchor, explicit walk speed and projection, and carry speed no faster than walk')
  const prop = props[config.propIndex]
  check(prop && !prop.collision && !prop.collisionFootprints && !prop.style &&
    !ctx.p.assets[prop.assetId]?.styleFamily,
  'Native carry requires one selected static non-colliding native prop without style variants')
  const view = player.views.down
  const asset = view.asset
  const layers = asset.layers.filter(l => l.name === 'Wooden floor crate')
  check(layers.length === 1 && layers[0].visible && layers[0].opacity === 1 &&
    layers[0].blend === 'normal' && !layers[0].vector && !layers[0].mask && !layers[0].attachment,
  'Native carry requires one visible normal Wooden floor crate authored layer')
  const layer = layers[0], cloned = structuredClone(asset)
  const palms = ['Near hand','Far hand'].map(name => {
    const matches=asset.layers.filter(l => l.name===name)
    check(matches.length===1 && matches[0].visible && matches[0].opacity===1,
      'Native carry requires the authored near and far hand layers')
    return matches[0]
  })
  cloned.layers.find(l => l.id === layer.id).visible = false
  const orders = ordersFor(asset)
  const [grasp, lifted] = eventPositions(asset, orders['floor-pickup'], ['crate_grasp', 'crate_lifted'], 'floor-pickup')
  const [grounded, release] = eventPositions(asset, orders['floor-putdown'], ['crate_grounded', 'crate_release'], 'floor-putdown')
  check(grasp > 0 && lifted > grasp && lifted < orders['floor-pickup'].length-1 &&
    grounded > 0 && release > grounded && release < orders['floor-putdown'].length-1,
  'Native carry clip events do not leave safe world and held phases')
  eventPositions(asset, orders['carry-idle'], [], 'carry-idle')
  eventPositions(asset, orders['carry-walk'], [], 'carry-walk')
  const store = ctx.store
  const isolate = index => {
    const over = asset.frames[index].overrides?.[layer.id]
    check((over?.opacity ?? 1) === 1, 'Native carry object layer must be opaque in every action frame')
    const pixels = store.render(asset, index, layer.id)
    const box = bounds(pixels)
    check(box && binaryAlpha(pixels), 'Native carry object layer requires nonempty binary-alpha native pixels')
    return { pixels, box, crop: region(pixels, box.x, box.y, box.w, box.h) }
  }
  const ground = isolate(orders['floor-pickup'][0])
  const objectAnchor = [Math.floor(ground.box.w/2), ground.box.h]
  const floorOffset = [ground.box.x + objectAnchor[0] - player.anchor[0], ground.box.y + objectAnchor[1] - player.anchor[1]]
  check(floorOffset[1] > 0, 'Native front carry requires the world prop in front of the player foot anchor')
  check(equalPoint(prop.anchor, objectAnchor) && pixelEqual(prop.raster, ground.crop),
    'Native carry prop must exactly match the cropped authored floor crate and its integer native anchor')
  validateInitialApproach(scene, props, prop, floorOffset, width, height, objectAnchor)

  // The opt-in must not expose crate pixels in ordinary locomotion or other
  // established actions; the selected native actor should be truly empty-handed.
  for (const index of new Set(Object.values(view.orders).flat())) {
    check(pixelEqual(store.render(asset,index), store.render(cloned,index)),
      'Native carry crate leaks into an ordinary player clip')
  }
  const frames = new Map(), full = new Map()
  for (const tag of tags) {
    for (const [i,index] of orders[tag].entries()) {
      const {pixels, box, crop} = isolate(index)
      check(pixelEqual(crop, ground.crop), 'Native carry object raster changed shape, palette or scale')
      const offset = [box.x + objectAnchor[0] - player.anchor[0], box.y + objectAnchor[1] - player.anchor[1]]
      const world = tag === 'floor-pickup' ? i < grasp : tag === 'floor-putdown' ? i >= release : false
      const grips=palms.map(palm=>{
        check((asset.frames[index].overrides?.[palm.id]?.opacity??1)===1,
          'Native carry hand opacity changed in an action frame')
        return touches(pixels,store.render(asset,index,palm.id))
      })
      check(grips.every(contact=>contact===!world),
        'Native carry needs both isolated hand contacts while held and neither before grasp or after release')
      if(tag.startsWith('carry-'))check(offset[1]<floorOffset[1],
        'Native carry held object must be above ground in every carry loop frame')
      // Both exact contact boundary frames must use the same ground pixels,
      // even though the object is still held at the authored contact instant.
      const floor = tag === 'floor-pickup' && i <= grasp ||
        tag === 'floor-putdown' && i >= grounded
      if (floor) check(equalPoint(offset,floorOffset) && pixelEqual(pixels,ground.pixels),
        'Native carry floor object moves before grasp or after ground contact')
      const composite = store.render(asset,index)
      const body = store.render(cloned,index)
      check(bounds(body) && binaryAlpha(body) && binaryAlpha(composite),
        'Native carry requires nonempty binary-alpha native body and composite')
      if (world) {
        // World prop draws after body because its front ground anchor is
        // lower. Reject any authored frame where separate Y-sorting changes
        // native pixels (such as a hidden front limb over an unheld crate).
        check(pixelEqual(blit({...body,data:Buffer.from(body.data)}, pixels),composite),
          'Native carry separated ground prop changes authored composite pixels')
      }
      frames.set(index,{pixels:world ? body : composite, ownership:world ? 'world' : 'held', objectOffset:offset})
      full.set(index,composite)
    }
  }
  const end = full.get(orders['floor-pickup'].at(-1))
  check(pixelEqual(end,full.get(orders['floor-putdown'][0])) &&
    pixelEqual(end,full.get(orders['carry-idle'][0])),
    'Native carry hold, first carry-idle and putdown start must match exact authored pixels')
  check(frames.get(orders['floor-pickup'][lifted]).objectOffset[1] < floorOffset[1],
    'Native carry lift event does not lift the authored object')
  Object.assign(view.orders,orders)
  return { manifest:{propIndex:config.propIndex,carrySpeed:config.carrySpeed,facing:'down',floorOffset,objectAnchor}, frames }
}
