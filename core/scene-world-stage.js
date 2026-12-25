import {z} from './registry.js'
import {bitmap,blit,bounds,check,png} from './raster.js'
import {digest,findAsset} from './store.js'
import {renderWorld,worldSchema} from './terrain-world.js'
import {worldEngineData,worldEngineFiles} from './world-engine-project.js'
import {prepareWorldWaterMotion} from './world-water-motion.js'
import {worldMotionGodotFiles} from './world-motion-godot.js'
import {jsonFile} from './pack.js'

export const worldSourceSchema=z.strictObject({recipe:worldSchema,fingerprint:z.string().regex(/^[a-f0-9]{64}$/)})
const hash=z.string().regex(/^[a-f0-9]{64}$/)
const graphBindingSchema=z.strictObject({terrain:hash,recipe:hash,graph:hash,routing:hash})
export const worldGraphSchema=z.strictObject({waterMotion:z.boolean().optional(),binding:graphBindingSchema.optional()})
export function validateGraphSceneBudget(p,candidate){
  const scenes=Object.values(p.assets).filter(a=>a.sceneStage?.worldGraph!==undefined&&a.id!==candidate?.id)
  if(candidate)scenes.push(candidate)
  check(scenes.length<=48&&scenes.reduce((n,a)=>n+a.width*a.height,0)<=16_777_216,
    'Graph scenes exceed the 48-scene or 16-megapixel replay budget')
}

// Keep logical cells, projected anchor coordinates and per-pixel water routing
// separate. A projected world is never a native scene tilemap.
export function prepareWorldSceneStage(ctx,scene,map) {
  check(map.worldSource&&!map.atlasId&&!map.grid&&!map.tileset&&!map.sceneStage,
    'Graph scene requires a saved Terrain World source, not a tilemap')
  check(!scene.player&&!scene.pathOverlay&&!scene.terrainCollision&&!scene.style&&!scene.blocked.length,
    'Graph scenes use the authored world route only: no custom player, tile collision, path overlay or style override')
  const source=worldSourceSchema.parse(map.worldSource),world=renderWorld(source.recipe)
  const native=ctx.store.render(map),{w:width,h:height}=world.image
  check(map.frames.length===1&&map.width===width&&map.height===height&&
    digest(png(world.image))===source.fingerprint&&native.data.equals(world.image.data),
    'Saved Terrain World raster differs from its recipe. Reopen the recipe and save a fresh world copy.')
  const runtime=worldEngineData(world), usable=new Set(runtime.edges.flat())
  const binding={terrain:source.fingerprint,recipe:digest(JSON.stringify(world.recipe)),graph:digest(JSON.stringify(runtime)),routing:digest(png(world.routing))}
  if(scene.worldGraph.binding)check(Object.keys(binding).every(k=>scene.worldGraph.binding[k]===binding[k]),
    'Graph scene source recipe or routing changed. Choose and review a new world scene.')
  scene={...scene,worldGraph:{...scene.worldGraph,binding}}
  const startNode=runtime.nodes.findIndex(a=>a.x===scene.spawn[0]&&a.y===scene.spawn[1])
  check(usable.has(startNode),'Choose a connected Terrain World graph spawn anchor')
  // Elevated actors follow the existing graph. First scene pilot admits only
  // decorative, non-colliding level-zero props at connected ground anchors.
  // Prop canvas must fit the projected image and avoid possible raised
  // ownership across the full vertical projection offset.
  const nodes=runtime.nodes.map((node,index)=>({...node,connected:usable.has(index)}))
  const propNodes=new Map(nodes.filter(n=>n.connected&&n.level===0).map(n=>[n.pixel.join(','),n]))
  const heights=world.recipe.elevation.heights
  const props=scene.props.map((entry,i)=>{
    check(!entry.animation&&!entry.collision&&!entry.collisionFootprints&&!entry.style,
      'Graph scenes accept static decorative props only; no collision, animation or style override')
    const asset=findAsset(ctx.p,entry.assetId)
    check(!asset.atlasId&&!asset.grid&&!asset.tileset&&!asset.sceneStage&&!asset.worldSource&&
      asset.frames.length===1&&asset.width<=256&&asset.height<=256,
      'Choose a static prop sprite up to 256×256')
    check(propNodes.has([entry.x,entry.y].join(',')),'Graph scene prop must stand on a connected level-zero projected anchor')
    const raster=ctx.store.render(asset), visible=bounds(raster)
    check(visible,'Graph scene prop has no visible pixels')
    const anchor=entry.anchor??[Math.floor(raster.w/2),raster.h]
    check(anchor[0]<=raster.w&&anchor[1]<=raster.h,'Native prop anchor is outside the sprite')
    const left=entry.x-anchor[0]+visible.x,top=entry.y-anchor[1]+visible.y
    const right=left+visible.w-1,bottom=top+visible.h-1
    check(left>=0&&top>=runtime.originY&&right<width&&bottom<height,
      'Graph scene prop visible bounds cross the projected world boundary')
    // Block possible elevated ownership in this visual rectangle including
    // the existing 5px art guard. Do not invent hill/prop occlusion semantics.
    for(let y=Math.max(0,(top-runtime.originY-6)>>5);y<=Math.min(heights.length-1,(bottom+6)>>5);y++)
      for(let x=Math.max(0,(left-6)>>5);x<=Math.min(heights[0].length-1,(right+6)>>5);x++)
        check(heights[y][x]==='0','Graph scene prop may overlap projected elevation; choose clear level-zero ground')
    return {...entry,anchor,raster,image:'prop-'+i+'.png'}
  })
  const overlay=bitmap(width,height)
  for(const prop of [...props].sort((a,b)=>a.y-b.y))blit(overlay,prop.raster,prop.x-prop.anchor[0],prop.y-prop.anchor[1])
  const preview=blit(blit(bitmap(width,height),world.image),overlay)
  // The original motion tool authoritatively rejects worlds without visible
  // animated-water candidates. This opt-in is a Godot runtime feature only.
  if(scene.worldGraph.waterMotion===true)prepareWorldWaterMotion(world.recipe)
  return {scene,map,width,height,terrain:world.image,props,preview,world,overlay,runtime,startNode,
    graph:{mode:'projected-graph',logicalCellSize:runtime.tileSize,originY:runtime.originY,nodes,links:world.metadata.links,
      connectedBridges:runtime.crossings.filter(c=>c.connection).length,waterMotion:scene.worldGraph.waterMotion===true,
      sourceFingerprint:source.fingerprint,routingSha256:binding.routing}}
}

export function worldSceneEngineFiles(p,target) {
  check(target==='godot'||!p.scene.worldGraph.waterMotion,
    'Animated Terrain World graph scenes currently export to Godot only; turn water motion off for static Phaser')
  const stage={startNode:p.startNode,overlay:p.overlay}
  const files=p.scene.worldGraph.waterMotion?worldMotionGodotFiles(p.world.recipe,stage):worldEngineFiles(p.world,target,stage)
  const overlay=files['scene-overlay.png']
  const props=p.props.map(({raster,...prop})=>{
    const bytes=png(raster);files[prop.image]=bytes
    return {...prop,width:raster.w,height:raster.h,sha256:digest(bytes)}
  })
  files['preview.png']=png(p.preview)
  files['scene.json']=jsonFile({schemaVersion:1,terrainMode:'projected-graph',worldSource:p.map.worldSource,
    mapId:p.map.id,width:p.width,height:p.height,spawn:p.scene.spawn,startNode:p.startNode,sourceBinding:p.scene.worldGraph.binding,props,
    overlay:{image:'scene-overlay.png',sha256:digest(overlay),mode:'static-decorative; test marker above'},
    terrainSha256:digest(files['world.png']),routingSha256:p.graph.routingSha256,waterMotion:p.graph.waterMotion})
  return files
}
