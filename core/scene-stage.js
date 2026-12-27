import { z, id, int, label, register, update } from './registry.js'
import { bitmap, blit, bounds, check, png } from './raster.js'
import { digest, findAsset, editable } from './store.js'
import { zip, jsonFile } from './pack.js'
import { sceneGodotProjectFiles } from './scene-godot-project.js'
import { scenePhaserProjectFiles } from './scene-phaser-project.js'
import { godotEditableFilenames, tilesetGodotProjectFiles } from './tileset-godot-project.js'
import { linkedTerrainExport } from './tileset-pilot.js'
import { renderFrameSfx } from './frame-sfx.js'
import { clipOrder } from './clips.js'
import { scenePlayerClips, scenePlayerViews } from '../public/scene-player-clips.js'
import { familyStyles, styleId } from './style-family-schema.js'
import { styleFamilyRaster } from './style-family.js'
import {maxBuildingFootprints,maxSceneFootprints,extendedFootprints,validateExtendedBuildingProp} from './building-scene-placement.js'
import {scenePathOverlaySchema,prepareScenePathOverlay} from './scene-path-overlay.js'
import {sceneCarrySchema,prepareNativeCarry} from './scene-carry.js'
import {sceneFieldSchema,prepareNativeField} from './scene-field.js'
import {drawInitialCultivation} from './scene-cultivation.js'
import {scenePropAnimationPlan,scenePropAnimationMaxPixels,validScenePropAnimationCollision} from '../public/scene-prop-animation.js'
import {bindLinkedSceneRenderer} from './scene-linked-refresh.js'
import {sceneEffectiveBlocked} from '../public/scene-terrain-collision.js'
import {worldGraphSchema,prepareWorldSceneStage,worldSceneEngineFiles,validateGraphSceneBudget} from './scene-world-stage.js'

const tileSize = 32
const stageSize = 32
const tileCoordinate = int(0, stageSize - 1)
const cell = z.tuple([tileCoordinate,tileCoordinate])
const point = int(0, stageSize * tileSize)
const collisionSpec = z.strictObject({ width: int(1,64), height: int(1,64) })
const localOffset=z.number().min(-256).max(256).multipleOf(0.5)
const footprintSpec = z.strictObject({ dx:localOffset, dy:localOffset, width:int(1,256), height:int(1,256) })
const propAnimationSpec = z.strictObject({ tag:label, phaseMs:int(0,1920000).optional(), collisionMode:z.literal('fixed-root').optional() })
export const sceneSchema = z.strictObject({
  mapId: id,
  pathOverlay: scenePathOverlaySchema.optional(),
  spawn: cell,
  style: styleId.optional(),
  player: z.strictObject({ assetId: id, walkSpeed: z.number().min(1).max(512).optional(), runSpeed: z.number().min(1).max(512).optional(), walkProjectionY: z.number().min(0.25).max(1).optional(), directionMode:z.literal('eight').optional(), anchorMode:z.literal('authored').optional(), carry:sceneCarrySchema.optional(), field:sceneFieldSchema.optional() }).optional(),
  props: z.array(z.strictObject({ assetId: id, x: point, y: point, style: styleId.optional(), collision: collisionSpec.optional(), collisionFootprints:z.array(footprintSpec).min(1).max(maxBuildingFootprints).optional(), anchor: z.tuple([int(0,256),int(0,256)]).optional(), animation:propAnimationSpec.optional() })).max(32),
  blocked: z.array(cell).max(stageSize ** 2),
  terrainCollision: z.strictObject({blockedClass:z.enum(['0','1']),passable:z.array(cell).max(stageSize ** 2)}).optional(),
})
export const sceneStageSchema=sceneSchema.extend({worldGraph:worldGraphSchema.optional()})
const fields = { scene: sceneStageSchema.optional(), assetId: id.optional() }

// Native Scene preview blits at whole-pixel coordinates. An explicitly
// authored anchor must resolve to exact native pixels, not be rounded from
// an arbitrary fractional position. Allow floating representation noise only.
function nativePlayerAnchor(asset){
  const normalized=asset.anchor
  check(Array.isArray(normalized)&&normalized.length===2&&normalized.every(v=>Number.isFinite(v)&&v>=0&&v<=1),
    'Authored player anchor must be a valid normalized point')
  const pixel=normalized.map((v,i)=>v*[asset.width,asset.height][i])
  check(pixel.every(v=>Math.abs(v-Math.round(v))<=1e-8),
    'Authored player anchor must align to native whole pixels')
  return pixel.map(Math.round)
}
function preparePlayer(ctx, player) {
  if (!player) return undefined
  check(player.walkProjectionY===undefined||player.walkSpeed!==undefined, 'Walk projection Y requires an explicit walk speed')
  const runEnabled = player.runSpeed !== undefined
  check(!runEnabled || player.walkSpeed!==undefined && player.runSpeed>player.walkSpeed,
    'Run requires an explicit walk speed and a faster run speed')
  const selected = findAsset(ctx.p, player.assetId)
  const views = scenePlayerViews(selected, id => ctx.p.assets[id], player.directionMode, runEnabled)
  check(!runEnabled || views, 'Run requires a complete linked four- or eight-direction set with aligned anchors and valid looping Run clips in every view')
  check(player.directionMode!=='eight'||views,
    'Eight-direction playback requires eight distinct linked Idle and Walk views with identical native canvas and integer anchor')
  const asset = views?.down.asset ?? selected
  const orders = views?.down.orders ?? scenePlayerClips(asset)
  check(orders, 'Choose a player with an Idle clip and a Walk clip with at least two frames (up to 32 frames per clip).')
  const still = ctx.store.render(asset, orders.idle[0])
  const visible = bounds(still)
  check(visible, 'The first Idle frame has no visible pixels.')
  // Use the first Idle frame's baseline as a stable ground point. Preserve
  // the full source canvas and use this SAME anchor for every frame.
  let anchor = [Math.floor(asset.width / 2), visible.y + visible.h]
  if(player.anchorMode==='authored'){
    check(!selected.directionSet||views,'Authored player anchor needs every linked cardinal view available')
    anchor=nativePlayerAnchor(asset)
    if(views)for(const {asset:view} of Object.values(views)){
      const point=nativePlayerAnchor(view)
      check(point.every((v,i)=>v===anchor[i]),player.directionMode==='eight'
        ? 'Authored player anchors must match in all eight directional views' : 'Authored player anchors must match in all four directional views')
    }
  }
  return { asset, still, orders, anchor, views, ...(player.walkSpeed===undefined?{}:{walkSpeed:player.walkSpeed}),
    ...(player.walkProjectionY===undefined?{}:{walkProjectionY:player.walkProjectionY}), ...(player.runSpeed===undefined?{}:{runSpeed:player.runSpeed}), ...(player.directionMode===undefined?{}:{directionMode:player.directionMode}) }
}

function exportPlayer(ctx, player) {
  if (!player) return {}
  const { asset, orders, anchor, views, walkSpeed, walkProjectionY, directionMode, runSpeed } = player
  const speed={...(walkSpeed===undefined?{}:{walkSpeed}),...(walkProjectionY===undefined?{}:{walkProjectionY}),...(runSpeed===undefined?{}:{runSpeed})}
  const playerFrames = {}, playerAudio = {}
  const addAudio = (frame, image) => {
    if (!frame.event || !frame.sfx) return {}
    const sound = image.replace(/\.png$/, '.wav')
    playerAudio[sound] ??= renderFrameSfx(frame.sfx)
    return { sound }
  }
  if (views) {
    if(directionMode!=='eight')for (const { asset: view, orders: sequence } of Object.values(views)) {
      const mine = clipOrder(view, 'mine')
      if (mine.length && mine.length <= 32) sequence.mine = mine
    }
    const frameCount = Object.values(views).reduce((sum, {orders}) =>
      sum + Object.values(orders).reduce((n, indices)=>n+indices.length,0),0)
    check(frameCount * asset.width * asset.height <= 16777216, 'Scene player frames exceed the export budget')
    const frameNames = new Map()
    const exported = Object.fromEntries(Object.entries(views).map(([direction,{asset:view,orders:sequences}]) => [
      direction, Object.fromEntries(Object.entries(sequences).map(([tag,indices]) => [tag,indices.map(index => {
        const key = view.id + ':' + index
        const carryFrame = player.carry?.viewFrames[direction]?.get(index)
        if (!frameNames.has(key)) {
          const image = 'player-' + frameNames.size + '.png'
          const pixels = carryFrame?.pixels ?? player.field?.viewFrames?.[direction]?.get(index) ?? (view === asset && index === orders.idle[0] ? player.still : ctx.store.render(view,index))
          check(bounds(pixels), 'Player ' + direction + ' ' + tag + ' frame ' + (index+1) + ' has no visible pixels.')
          frameNames.set(key,image)
          playerFrames[image] = png(pixels)
        }
        const {duration,event} = view.frames[index]
        const image = frameNames.get(key)
        return {image,duration,...(event ? {event} : {}),...(['mine','dig'].includes(tag) ? addAudio(view.frames[index], image) : {}),...(carryFrame?{ownership:carryFrame.ownership,objectOffset:carryFrame.objectOffset}:{})}
      })])),
    ]))
    const {idle,walk} = exported.down
    return {actor:{width:asset.width,height:asset.height,anchor,...speed,...(directionMode==='eight'?{directionMode}:{}),clips:{idle,walk,...(runSpeed===undefined?{}:{run:exported.down.run})},views:exported,...(player.carry?{carry:player.carry.manifest}:{}),...(player.field?{field:player.field.manifest}:{})},playerFrames,playerAudio}
  }
  const clips = Object.fromEntries(Object.entries(orders).map(([state, indices]) => [state, indices.map(index => {
    const image = 'player-' + index + '.png'
    const pixels = index === orders.idle[0] ? player.still : ctx.store.render(asset, index)
    check(bounds(pixels), 'Player ' + state + ' frame ' + (index + 1) + ' has no visible pixels.')
    playerFrames[image] = png(pixels)
    return { image, duration: asset.frames[index].duration }
  })]))
  return { actor: { width: asset.width, height: asset.height, anchor,...speed, clips }, playerFrames }
}

function validateScenePropFootprints(asset,entry,width,height,playerX,playerY) {
    check(!(entry.collision && entry.collisionFootprints), 'Choose either a legacy collision or native collision footprints')
    const footprints=entry.collisionFootprints??(entry.collision?[{...entry.collision,dx:0,dy:0}]:[])
    if(extendedFootprints(footprints)) check(asset.buildingConstruction,'Ordinary props support at most 4 collision footprints with integer offsets and 64px dimensions')
    for(const footprint of footprints) {
      const rx=footprint.width/2, ry=footprint.height/2
      const x=entry.x+footprint.dx,y=entry.y+footprint.dy
      check(x-rx>=0 && x+rx<=width && y-ry>=0 && y+ry<=height,
        'Prop collision footprint extends outside the map')
      const dx=Math.max(0,Math.abs(playerX-x)-rx),dy=Math.max(0,Math.abs(playerY-y)-ry)
      check(dx*dx+dy*dy>25, 'Player start overlaps a prop collision footprint')
    }
}

export function prepareSceneProp(ctx,scene,width,height,entry,i,propRasters=new Map()) {
  const {p,store}=ctx
  const playerX=scene.spawn[0]*tileSize+16,playerY=scene.spawn[1]*tileSize+16
    const asset=findAsset(p,entry.assetId)
    if(entry.animation===undefined)check(!asset.atlasId && !asset.tileset && !asset.sceneStage &&
      asset.width<=256 && asset.height<=256 && asset.frames.length===1, 'Choose a static prop sprite up to 256×256')
    check(entry.x>=0 && entry.x<width && entry.y>0 && entry.y<height, 'Prop foot anchor is outside the map')
    if(entry.animation!==undefined) {
      const plan=scenePropAnimationPlan(asset,entry.animation)
      check(plan,'Choose an explicit looping decorative clip with 2–32 tagged native playback frames and a valid phase')
      check(!entry.style&&validScenePropAnimationCollision(asset,entry),'Animated decorative props do not support style or collision overrides; fixed-root needs the exact authored integer anchor and source collision rectangle')
      if(plan.collisionMode==='fixed-root')validateScenePropFootprints(asset,entry,width,height,playerX,playerY)
      check(!scene.player?.carry&&!scene.player?.field,'Animated decorative props do not support native carry or field action scenes')
      check(entry.anchor&&entry.anchor[0]<=asset.width&&entry.anchor[1]<=asset.height,'Animated decorative props require an explicit native anchor inside the sprite')
      const animationFrames=plan.order.map(index=>{
        const key='animation:'+asset.id+':'+index
        if(!propRasters.has(key)){
          const image=store.render(asset,index)
          check(image.w===asset.width&&image.h===asset.height&&bounds(image),'Decorative clip frames must keep native dimensions and visible pixels')
          propRasters.set(key,image)
        }
        return {raster:propRasters.get(key),duration:asset.frames[index].duration}
      })
      check(new Set(animationFrames.map(({raster})=>digest(raster.data))).size>=2,'Decorative clip must have at least two distinct rendered frames')
      if(plan.collisionMode==='fixed-root'){
        const c=asset.collision
        let common=false
        // At least one authored opaque root texel must stay visible in the
        // identical fixed source rectangle for every playback occurrence.
        for(let y=c.y;y<c.y+c.height&&!common;y++)for(let x=c.x;x<c.x+c.width&&!common;x++)
          common=animationFrames.every(({raster})=>raster.data[(y*raster.w+x)*4+3]===255)
        check(common,'Fixed-root animation needs a common opaque root pixel inside the authored footprint in every frame')
      }
      return {...entry,raster:animationFrames[plan.initialIndex].raster,image:'prop-'+i+'.png',animationFrames,animationPlan:plan}
    }
    validateScenePropFootprints(asset,entry,width,height,playerX,playerY)
    check(!entry.style || asset.styleFamily, 'A prop style requires linked artwork')
    const style=asset.styleFamily ? entry.style ?? scene.style : undefined
    const key=asset.id+':'+(style??'')
    if (!propRasters.has(key)) {
      const raster=style ? styleFamilyRaster(p,asset,style) : store.render(asset)
      check(bounds(raster), 'Prop has no visible pixels')
      propRasters.set(key,raster)
    }
    const raster=propRasters.get(key)
    validateExtendedBuildingProp(ctx,asset,entry,raster)
    if(entry.anchor) check(entry.anchor[0]<=raster.w && entry.anchor[1]<=raster.h, 'Native prop anchor is outside the sprite')
  return {...entry,raster,image:'prop-'+i+'.png'}
}

export function prepareSceneStage(ctx, o) {
  check(Boolean(o.scene) !== Boolean(o.assetId), 'Choose a scene draft or saved scene')
  const {p,store} = ctx
  const saved = o.assetId ? findAsset(p,o.assetId) : null
  check(!saved || saved.sceneStage, 'Choose a saved scene stage')
  const scene = sceneStageSchema.parse(saved ? saved.sceneStage : o.scene)
  check(!(scene.player?.field&&scene.player?.carry),'Native field and native carry are mutually exclusive pilots')
  const map = findAsset(p,scene.mapId)
  if(scene.worldGraph!==undefined){
    check(!saved||scene.worldGraph.binding,'Saved graph scene is missing its reviewed source binding')
    return prepareWorldSceneStage(ctx,scene,map)
  }
  check(map.atlasId && map.tileSize === tileSize && Array.isArray(map.grid) && map.grid.length,
    'Choose a linked 32px tilemap from Tileset Creator')
  const atlas = findAsset(p,map.atlasId)
  check(atlas.tileset?.tileSize === tileSize, 'Scene tilemap has no compatible atlas')
  const columns=map.grid[0].length, rows=map.grid.length
  const width=columns*tileSize, height=rows*tileSize
  check(columns>0 && columns<=stageSize && rows<=stageSize &&
    map.grid.every(row => typeof row === 'string' && row.length === columns && /^[01]+$/.test(row)) &&
    width===map.width && height===map.height, 'Scene tilemap dimensions must match a 1–32 cell grid')
  const inGrid = ([x,y]) => x<columns && y<rows
  check(inGrid(scene.spawn), 'Player start is outside the map')
  check(scene.blocked.every(inGrid), 'Blocked cell is outside the map')
  check(new Set(scene.blocked.map(p => p.join(','))).size===scene.blocked.length, 'Duplicate blocked cell')
  let effectiveBlocked
  try{effectiveBlocked=sceneEffectiveBlocked(scene,map.grid)}catch(error){check(false,error.message)}
  check(!effectiveBlocked.some(([x,y])=>x===scene.spawn[0]&&y===scene.spawn[1]), 'Player start is blocked')
  const terrain=store.render(map)
  const terrainExport=scene.terrainCollision?linkedTerrainExport(ctx,map,terrain):undefined
  if(scene.terrainCollision)check(terrainExport,'Terrain collision requires a verified Tileset Creator map')
  const effectiveScene=scene.terrainCollision?{...scene,blocked:effectiveBlocked}:scene
  const pathOverlay=prepareScenePathOverlay(ctx,scene,width,height)
  const playerX = scene.spawn[0]*tileSize+16, playerY = scene.spawn[1]*tileSize+16
  const propRasters=new Map()
  check(scene.props.reduce((n,p)=>n+(p.collisionFootprints?.length??(p.collision?1:0)),0)<=maxSceneFootprints,'Scene collision budget exceeds 128 footprints')
  let animationPixels=0
  for(const entry of scene.props)if(entry.animation!==undefined){
    const asset=findAsset(p,entry.assetId),plan=scenePropAnimationPlan(asset,entry.animation)
    check(plan,'Choose an explicit looping decorative clip with 2–32 tagged native playback frames and a valid phase')
    animationPixels+=asset.width*asset.height*plan.order.length
  }
  check(animationPixels<=scenePropAnimationMaxPixels,'Animated decorative props exceed the 16-megapixel playback budget')
  const props=scene.props.map((entry,i)=>prepareSceneProp(ctx,scene,width,height,entry,i,propRasters))
  const player=preparePlayer(ctx,scene.player)
  const carry=prepareNativeCarry(ctx,effectiveScene,player,props,width,height)
  if(carry) player.carry=carry
  const field=scene.player?.field?prepareNativeField(ctx,effectiveScene,player,props,terrain,pathOverlay,terrainExport??linkedTerrainExport(ctx,map,terrain)):undefined
  if(field) player.field=field
  const drawn=props.map(({x,y,raster,anchor})=>({x,y,raster,anchor:anchor??[raster.w/2,raster.h]}))
  if (player) drawn.push({x:playerX,y:playerY,raster:player.still,anchor:player.anchor})
  const preview=blit(bitmap(width,height),terrain)
  if(pathOverlay)blit(preview,pathOverlay.raster)
  drawInitialCultivation(preview,field)
  for (const {x,y,raster,anchor} of drawn.sort((a,b)=>a.y-b.y)) {
    blit(preview,raster,Math.floor(x-anchor[0]),y-anchor[1])
  }
  return {scene,map,width,height,terrain,pathOverlay,props,preview,player,effectiveBlocked,terrainExport}
}

bindLinkedSceneRenderer(prepareSceneStage)
export { linkedScenesToRefresh, verifyLinkedSceneSnapshot, refreshLinkedScenePreview } from './scene-linked-refresh.js'
const publicResult = p => ({ scene:p.scene,width:p.width,height:p.height,tileSize,...(p.scene.terrainCollision?{effectiveBlocked:p.effectiveBlocked}:{}),...(p.graph?{terrainMode:'projected-graph',graph:p.graph}:{}) })
const example = {scene:{mapId:'existing-tileset-map',spawn:[1,1],blocked:[],props:[]}}
register('scene.stage.preview','Read-only preview: linked tilemap props, blocked cells and player, or saved Terrain World (worldGraph) with static decor and connected spawn.',
  fields,example,(ctx,o) => {
    const p=prepareSceneStage(ctx,o)
    return {...publicResult(p),data:png(p.preview).toString('base64'),mimeType:'image/png',fileName:'scene-preview.png'}
  },'read')

register('scene.stage.compare_styles',
  'Compare the same scene viewport at 1× across five linked styles. Only linked props change; terrain, player and placement stay fixed.',
  {...fields,focusPropIndex:int(0,31).optional()},example,(ctx,o)=>{
    const p=prepareSceneStage(ctx,o)
    check(!p.graph,'Graph scene style comparison is not supported')
    const w=Math.min(480,p.width), h=Math.min(320,p.height)
    const focus=o.focusPropIndex===undefined?null:p.props[o.focusPropIndex]
    check(o.focusPropIndex===undefined||focus,'Choose a placed prop to focus')
    const x=Math.max(0,Math.min(p.width-w,Math.floor((focus?.x??p.width/2)-w/2)))
    const y=Math.max(0,Math.min(p.height-h,Math.floor((focus?focus.y-(focus.anchor?.[1]??focus.raster.h)+focus.raster.h/2:p.height/2)-h/2)))
    const visible=p.props.map(prop=>({...prop,asset:findAsset(ctx.p,prop.assetId),left:Math.floor(prop.x-(prop.anchor?.[0]??prop.raster.w/2)),top:prop.y-(prop.anchor?.[1]??prop.raster.h)}))
      .filter(prop=>prop.left<x+w&&prop.top<y+h&&prop.left+prop.raster.w>x&&prop.top+prop.raster.h>y)
    const linked=visible.filter(prop=>prop.asset.styleFamily)
    check(linked.length,'Place a linked-style prop in the comparison area.')
    const drawn=[...visible]
    if(p.player) drawn.push({raster:p.player.still,left:p.scene.spawn[0]*32+16-p.player.anchor[0],
      top:p.scene.spawn[1]*32+16-p.player.anchor[1],y:p.scene.spawn[1]*32+16})
    drawn.sort((a,b)=>a.y-b.y)
    const items=familyStyles.map(style=>{
      const images=new Map()
      const view=blit(bitmap(w,h),p.terrain,-x,-y)
      if(p.pathOverlay)blit(view,p.pathOverlay.raster,-x,-y)
      drawInitialCultivation(view,p.player?.field,x,y)
      for(const prop of drawn) {
        // An explicit placement override stays fixed, just as it does when applying the scene default.
        if(prop.asset?.styleFamily&&!prop.style&&!images.has(prop.assetId))images.set(prop.assetId,styleFamilyRaster(ctx.p,prop.asset,style.id))
        blit(view,prop.style?prop.raster:images.get(prop.assetId)??prop.raster,prop.left-x,prop.top-y)
      }
      return {...style,mimeType:'image/png',data:png(view).toString('base64')}
    })
    return {viewport:{x,y,width:w,height:h},linkedProps:linked.length,items}
  },'read')

register('scene.stage.save','Save a new scene, or explicitly update a saved scene by passing scene and replaceAssetId. Neither changes the source map or props.',
  {...fields,name:label.optional(),replaceAssetId:id.optional()},example,(ctx,o) => {
    check(!o.replaceAssetId || (o.scene && !o.assetId),'Pass a scene draft to update a saved scene')
    const p=prepareSceneStage(ctx,o)
    const actors = p.player?.views ? Object.values(p.player.views).map(({asset})=>asset.id) : p.scene.player ? [p.scene.player.assetId] : []
    const references=[...new Set([p.scene.mapId,...p.scene.props.map(prop=>prop.assetId),...(p.scene.pathOverlay?[p.scene.pathOverlay.assetId]:[]),...(p.scene.player?.field?[p.scene.player.field.dugAssetId,p.scene.player.field.wetAssetId]:[]),...(p.scene.player?.field?.cultivation?[p.scene.player.field.cultivation.seedAssetId,p.scene.player.field.cultivation.cropAssetId]:[]),...actors])]
    const meta={sceneStage:p.scene,references,...(p.graph?{}:{tileSize})}
    if(p.graph)validateGraphSceneBudget(ctx.p,{id:o.replaceAssetId,width:p.width,height:p.height})
    if(o.replaceAssetId){
      const target=findAsset(ctx.p,o.replaceAssetId)
      check(target.sceneStage,'Choose a saved scene stage to update')
      editable(target)
      check(target.sceneStage.mapId===p.scene.mapId,'Save as a copy to use a different map')
      const layer=target.layers[0]
      check(target.layers.length===1 && layer.locked && !layer.mask && !layer.vector && !layer.attachment &&
        !layer.x && !layer.y && layer.opacity===1 && layer.visible && layer.blend==='normal' &&
        target.frames.length===1 && !Object.keys(target.frames[0].overrides).length,
      'This scene preview has custom edits. Save as a copy to preserve the original.')
      Object.assign(target,meta,{width:p.width,height:p.height,...(o.name ? {name:o.name} : {})})
      layer.pixels=ctx.store.put(p.preview)
      update(target,[layer.id])
      return {...publicResult(p),assetId:target.id}
    }
    const saved=ctx.store.add(ctx.p,o.name??'Playable scene','Environments',[{name:'Scene preview',image:p.preview}],
      {...meta,source:'Scene Editor'})
    saved.layers[0].locked=true
    return {...publicResult(p),assetId:saved.id}
  })

register('scene.stage.export','Export a playable Godot 4 project or an offline Phaser 4 project, with Idle and Walk and an optional linked four-direction player and Dig action. Native Phaser needs a linked 32px Tileset Creator map. Opt-in worldGraph exports the original route: static Godot/Phaser or animated water in Godot.',
  {...fields,target:z.enum(['godot','phaser']).default('godot')},example,(ctx,o) => {
    const p=prepareSceneStage(ctx,o)
    if(p.graph){
      if(o.assetId)check(ctx.store.render(findAsset(ctx.p,o.assetId)).data.equals(p.preview.data),
        'Saved graph scene preview is stale or edited. Reopen and review the scene before export.')
      const entries=Object.fromEntries(Object.entries(worldSceneEngineFiles(p,o.target)).map(([name,value])=>[name,typeof value==='string'?Buffer.from(value):value]))
      return {...publicResult(p),target:o.target,data:zip(entries,{mtime:new Date(2000,0,1)}).toString('base64'),mimeType:'application/zip',fileName:'terrain-graph-scene-'+o.target+'.zip'}
    }
    const terrain=png(p.terrain)
    const editable=p.player?.field?.terrainExport??p.terrainExport??linkedTerrainExport(ctx,p.map,p.terrain)
    const terrainMode=editable ? 'tilemap' : 'image'
    if (o.target === 'phaser')
      check(editable, 'Phaser export needs a map saved in Tileset Creator. Save or import a 32px map there first.')
    const files={}
    const props=p.props.map(({raster,assetId,animationFrames,animationPlan,...info},i)=>{
      const bytes=png(raster)
      files[info.image]=bytes
      if(animationPlan){
        const frames=animationFrames.map(({raster,duration},j)=>{
          const image='prop-'+i+'-anim-'+j+'.png',frameBytes=png(raster)
          files[image]=frameBytes
          return {image,sha256:digest(frameBytes),duration}
        })
        info.animation={tag:animationPlan.tag,loop:true,phaseMs:animationPlan.phaseMs,...(animationPlan.collisionMode==='fixed-root'?{collisionMode:'fixed-root'}:{}),frames}
      }
      return {...info,width:raster.w,height:raster.h,sha256:digest(bytes)}
    })
    if(p.player?.carry?.manifest.mode==='three')for(const [image,raster] of Object.entries(p.player.carry.groundImages))files[image]=png(raster)
    if(p.player?.field)for(const [image,raster] of Object.entries(p.player.field.groundImages))files[image]=png(raster)
    const overlayBytes=p.pathOverlay?png(p.pathOverlay.raster):null
    const overlayInfo=p.pathOverlay?{image:p.pathOverlay.image,width:p.width,height:p.height,sha256:digest(overlayBytes)}:null
    const { actor, playerFrames, playerAudio }=exportPlayer(ctx,p.player)
    const manifest={schemaVersion:1,width:p.width,height:p.height,tileSize,terrainMode,
      spawn:p.scene.spawn,blocked:p.effectiveBlocked,props,terrainSha256:digest(terrain),...(overlayInfo?{pathOverlay:overlayInfo}:{}),...(p.scene.style ? {style:p.scene.style} : {}),...(actor ? {player:actor} : {})}
    let entries
    if (o.target === 'phaser') {
      entries=scenePhaserProjectFiles({manifest,...editable,props:files,playerFrames,playerAudio,pathOverlay:overlayBytes})
    } else {
      entries={'terrain.png':terrain,'preview.png':png(p.preview)}
      if(overlayInfo)entries[overlayInfo.image]=overlayBytes
      if (editable) {
        entries['atlas.png']=editable.atlas
        entries['tileset.json']=jsonFile(editable.tileset)
        entries['map.json']=jsonFile(editable.map)
        const native=tilesetGodotProjectFiles(editable.tileset,editable.map)
        for (const name of godotEditableFilenames) entries[name]=Buffer.from(native[name],'utf8')
      }
      Object.assign(entries,files,playerFrames,playerAudio)
      entries['scene.json']=jsonFile(manifest)
      for (const [name,contents] of Object.entries(sceneGodotProjectFiles({ nativeTerrain: !!editable, pathOverlay:!!overlayInfo, animatedProps:props.some(prop=>prop.animation), rootedAnimatedProps:props.some(prop=>prop.animation?.collisionMode==='fixed-root'), animatedPlayer: !!actor, explicitWalkSpeed: actor?.walkSpeed!==undefined, explicitWalkProjectionY: actor?.walkProjectionY!==undefined, eightDirections:actor?.directionMode==='eight', explicitRunSpeed:actor?.runSpeed!==undefined, nativeCarry:!!actor?.carry, directionalCarry:actor?.carry?.mode==='three', nativeField:!!actor?.field, directionalField:actor?.field?.mode==='down-left-right', cultivationField:!!actor?.field?.cultivation, explicitPropAnchors: props.some(prop=>prop.anchor), multiPropFootprints:props.some(prop=>prop.collisionFootprints), extendedPropFootprints:props.some(prop=>extendedFootprints(prop.collisionFootprints)) }))) entries[name]=Buffer.from(contents,'utf8')
    }
    const archive=zip(entries,{mtime:new Date(2000,0,1)})
    return {...publicResult(p),target:o.target,terrainMode,data:archive.toString('base64'),mimeType:'application/zip',
      fileName:'playable-scene-'+o.target+'.zip'}
  },'read')
