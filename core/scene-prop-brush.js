import {id,int,register,z} from './registry.js'
import {bounds,check,png} from './raster.js'
import {findAsset} from './store.js'
import {prepareSceneProp,prepareSceneStage,sceneSchema} from './scene-stage.js'
import {scenePropVariantMember} from './scene-prop-variants.js'

const pixel=int(0,1024),cell=int(0,31),cellPair=z.tuple([cell,cell])
export const propBrushMembers=z.array(scenePropVariantMember).min(1).max(8)
export const propBrushPoints=z.array(z.tuple([pixel,pixel])).min(1).max(128)
export const propBrushAllowedCells=z.array(cellPair).min(1).max(1024).optional()
export const propBrushSettings={radius:int(1,256),requestedCount:int(1,32),
  minSpacing:int(1,256),seed:int(0,2147483647).default(42),maxNeighborDistance:int(1,1024).default(96),
  allowedTerrain:z.array(z.enum(['0','1'])).min(1).max(2).optional(),avoidPathOverlay:z.boolean().optional()}
const fields={scene:sceneSchema.optional(),assetId:id.optional(),members:propBrushMembers,
  points:propBrushPoints,allowedCells:propBrushAllowedCells,...propBrushSettings}
const cap=32,budget=8192
const d2=(x,y,a,b)=>(x-a)**2+(y-b)**2
const pairKey=([x,y])=>x+','+y
function withinStroke(x,y,points,r2){
  if(points.length===1)return d2(x,y,...points[0])<=r2
  for(let i=1;i<points.length;i++){
    const [ax,ay]=points[i-1],[bx,by]=points[i],dx=bx-ax,dy=by-ay
    const t=dx||dy?Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy))):0
    if(d2(x,y,ax+t*dx,ay+t*dy)<=r2)return true
  }
  return false
}
function rng(seed){
  let n=seed>>>0
  return ()=>{n=(n+0x6d2b79f5)>>>0;let x=n;x=Math.imul(x^(x>>>15),x|1);x^=x+Math.imul(x^(x>>>7),x|61);return ((x^(x>>>14))>>>0)/4294967296}
}
function boxes(p){
  const f=p.collisionFootprints??(p.collision?[{...p.collision,dx:0,dy:0}]:[])
  return f.map(({dx,dy,width,height})=>({left:p.x+dx-width/2,right:p.x+dx+width/2,top:p.y+dy-height/2,bottom:p.y+dy+height/2}))
}
const intersects=(a,b)=>a.left<b.right&&a.right>b.left&&a.top<b.bottom&&a.bottom>b.top
function covered(b){
  const cells=[]
  for(let y=Math.floor(b.top/32);y<Math.ceil(b.bottom/32);y++)for(let x=Math.floor(b.left/32);x<Math.ceil(b.right/32);x++)cells.push([x,y])
  return cells
}
function candidate(m,x,y){return {assetId:m.assetId,x,y,anchor:m.anchor,...(m.collision?{collision:m.collision}:{}),
  ...(m.collisionFootprints?{collisionFootprints:m.collisionFootprints}:{})}}
const reasons=avoid=>({...(avoid?{pathOverlay:0}:{}),outsideStroke:0,blockedCell:0,spawnCell:0,terrainCell:0,spacing:0,worldBounds:0,colliderOverlap:0,spawnClearance:0})
// One bounded summed-area table over the visible raster path, not a guessed
// collision map. Anchors and footprint rectangles are protected; tall canopy
// artwork is still allowed to overhang the path naturally.
function pathContact(raster){
  const {w,h,data}=raster,stride=w+1,sum=new Uint32Array((w+1)*(h+1))
  for(let y=0;y<h;y++){
    let row=0
    for(let x=0;x<w;x++){
      if(data[(y*w+x)*4+3])row++
      sum[(y+1)*stride+x+1]=sum[y*stride+x+1]+row
    }
  }
  return (left,top,right,bottom)=>{
    const x0=Math.max(0,Math.floor(left)),y0=Math.max(0,Math.floor(top)),x1=Math.min(w,Math.ceil(right)),y1=Math.min(h,Math.ceil(bottom))
    return x0<x1&&y0<y1&&sum[y1*stride+x1]-sum[y0*stride+x1]-sum[y1*stride+x0]+sum[y0*stride+x0]>0
  }
}
register('scene.prop_brush.preview',
  'Read-only deterministic brush for an explicitly authored static prop family. Native-pixel point or polyline corridor, minimum anchor spacing, collision/blocked/spawn/world checks, optional exact binary map cells/classes and visible continuous path exclusion. Preserves existing animated decorators and phase; brush members remain static. No scaling, rotation, moving old props or auto-save. Returns an ordinary scene draft and PNG plus partial placement metrics.',
  fields,{assetId:'scene',members:[{assetId:'tree',anchor:[16,31],collision:{width:12,height:8}}],
    points:[[100,100],[140,110]],radius:24,requestedCount:4,minSpacing:24,allowedTerrain:['0']},
  (ctx,o)=>{
    const initial=prepareSceneStage(ctx,o),{scene,width,height,map}=initial
    check(!initial.graph,'Graph scenes currently use manual decorative placement, not the tilemap prop brush')
    // Existing props (including animated decorators and phase) are cloned
    // verbatim; only validated static members can be appended.
    const avoid=o.avoidPathOverlay===true, pathHit=avoid&&initial.pathOverlay?pathContact(initial.pathOverlay.raster):null
    const draft=structuredClone(scene),cache=new Map(),memberIds=new Set(),rasterBounds=new Map()
    for(const m of o.members){
      check(!memberIds.has(m.assetId),'Duplicate brush member');memberIds.add(m.assetId)
      check(!(m.collision&&m.collisionFootprints),'Choose one collision contract per brush member')
      check(!findAsset(ctx.p,m.assetId).styleFamily,'Linked style families are not supported by prop brush')
      const p=prepareSceneProp(ctx,scene,width,height,{assetId:m.assetId,x:0,y:1,anchor:m.anchor},0,cache)
      rasterBounds.set(m.assetId,bounds(p.raster))
    }
    check(o.points.every(([x,y])=>x<width&&y<height),'Brush points must lie within the scene')
    const blocked=new Set(initial.effectiveBlocked.map(pairKey)),spawn=pairKey(scene.spawn)
    const permitted=o.allowedCells?new Set(o.allowedCells.map(pairKey)):null
    if(permitted)check(permitted.size===o.allowedCells.length&&o.allowedCells.every(([x,y])=>y<map.grid.length&&x<map.grid[0].length),'Allowed cells must be unique and inside scene')
    const terrain=o.allowedTerrain?new Set(o.allowedTerrain):null
    if(terrain)check(terrain.size===o.allowedTerrain.length,'Allowed terrain classes must be unique')
    const cellReason=(cx,cy)=>{
      if(cx<0||cy<0||cx>=map.grid[0].length||cy>=map.grid.length)return 'worldBounds'
      const k=pairKey([cx,cy])
      if(k===spawn)return 'spawnCell'
      if(blocked.has(k))return 'blockedCell'
      if((permitted&&!permitted.has(k))||(terrain&&!terrain.has(map.grid[cy][cx])))return 'terrainCell'
      return null
    }
    const random=rng(o.seed),rejected=reasons(avoid),memberRejected=reasons(avoid),added=[],counts=new Map(o.members.map(m=>[m.assetId,0]))
    let attempts=0,eligibleCount=0
    const left=Math.max(0,Math.min(...o.points.map(p=>p[0]))-o.radius),
      right=Math.min(width-1,Math.max(...o.points.map(p=>p[0]))+o.radius),
      top=Math.max(1,Math.min(...o.points.map(p=>p[1]))-o.radius),
      bottom=Math.min(height-1,Math.max(...o.points.map(p=>p[1]))+o.radius)
    const span=right-left+1,area=span*Math.max(0,bottom-top+1),swaps=new Map()
    const existingBoxes=draft.props.flatMap(boxes),target=Math.min(o.requestedCount,cap-draft.props.length)
    // Bounded partial Fisher–Yates: each native pixel candidate is visited at
    // most once. No claim of exact Poisson disk or maximum packing.
    for(let remaining=area;remaining>0&&attempts<budget&&added.length<target;remaining--){
      const index=Math.floor(random()*remaining),v=swaps.get(index)??index,last=remaining-1
      swaps.set(index,swaps.get(last)??last);swaps.delete(last)
      const x=left+v%span,y=top+Math.floor(v/span);attempts++
      if(!withinStroke(x,y,o.points,o.radius**2)){rejected.outsideStroke++;continue}
      const reason=cellReason(Math.floor(x/32),Math.floor(y/32))
      if(reason){rejected[reason]++;continue}
      if(pathHit?.(x,y,x+1,y+1)){rejected.pathOverlay++;continue}
      if(draft.props.some(p=>d2(x,y,p.x,p.y)<o.minSpacing**2)){rejected.spacing++;continue}
      const options=[]
      for(const m of o.members){
        const p=candidate(m,x,y),b=rasterBounds.get(m.assetId),px=x-m.anchor[0]+b.x,py=y-m.anchor[1]+b.y
        const colliders=boxes(p)
        let fail=px<0||py<0||px+b.w>width||py+b.h>height?'worldBounds':null
        if(!fail)for(const collider of colliders){
          if(collider.left<0||collider.top<0||collider.right>width||collider.bottom>height){fail='worldBounds';break}
          for(const [cx,cy] of covered(collider)){fail=cellReason(cx,cy);if(fail)break}
          if(fail)break
          if(pathHit?.(collider.left,collider.top,collider.right,collider.bottom)){fail='pathOverlay';break}
          if(existingBoxes.some(other=>intersects(collider,other))){fail='colliderOverlap';break}
        }
        if(!fail){
          try{prepareSceneProp(ctx,scene,width,height,p,draft.props.length,cache)}
          catch(error){
            if(error.message==='Player start overlaps a prop collision footprint')fail='spawnClearance'
            else if(error.message==='Prop collision footprint extends outside the map')fail='worldBounds'
            else throw error
          }
        }
        if(fail){memberRejected[fail]++;continue}
        const nearby=draft.props.filter(q=>memberIds.has(q.assetId)&&d2(x,y,q.x,q.y)<=o.maxNeighborDistance**2)
        options.push({p,colliders,repeated:nearby.filter(q=>q.assetId===p.assetId).length,tie:random()})
      }
      if(!options.length)continue
      eligibleCount++
      options.sort((a,b)=>a.repeated-b.repeated||counts.get(a.p.assetId)-counts.get(b.p.assetId)||a.tie-b.tie)
      const chosen=options[0]
      counts.set(chosen.p.assetId,counts.get(chosen.p.assetId)+1)
      added.push({index:draft.props.length,...chosen.p});draft.props.push(chosen.p);existingBoxes.push(...chosen.colliders)
    }
    const final=prepareSceneStage(ctx,{scene:draft})
    return {scene:final.scene,width,height,tileSize:32,...(final.scene.terrainCollision?{effectiveBlocked:final.effectiveBlocked}:{}),requested:o.requestedCount,placed:added.length,unplaced:o.requestedCount-added.length,
      capacityLimited:Math.max(0,o.requestedCount-target),attempts,attemptLimit:Math.min(area,budget),eligibleCount,
      rejected,memberRejected,added,usage:o.members.map(m=>({assetId:m.assetId,count:counts.get(m.assetId)})),
      mimeType:'image/png',fileName:'scene-prop-brush.png',data:png(final.preview).toString('base64')}
  },'read')
