import {id,int,register,z} from './registry.js'
import {check,png} from './raster.js'
import {findAsset} from './store.js'
import {prepareSceneProp,prepareSceneStage,sceneSchema} from './scene-stage.js'

export const scenePropVariantMember=z.strictObject({assetId:id,anchor:z.tuple([int(0,256),int(0,256)]),
  collision:z.strictObject({width:int(1,64),height:int(1,64)}).optional(),
  collisionFootprints:z.array(z.strictObject({dx:int(-256,256),dy:int(-256,256),width:int(1,64),height:int(1,64)})).min(1).max(4).optional()})
const family=z.strictObject({id, members:z.array(scenePropVariantMember).min(2).max(8)})
const fields={scene:sceneSchema.optional(),assetId:id.optional(),families:z.array(family).min(1).max(8),
  seed:int(0,2147483647).default(42),maxNeighborDistance:int(1,1024).default(96)}
const same=(a,b)=>JSON.stringify(a??null)===JSON.stringify(b??null)
function hash(seed,...values){
  let x=seed|0
  for(const s of values)for(const c of String(s))x=Math.imul(x^c.charCodeAt(0),0x01000193)
  x=Math.imul(x^(x>>>16),0x7feb352d)
  return (x^(x>>>15))>>>0
}
const info=p=>({assetId:p.assetId,...(p.anchor?{anchor:p.anchor}:{}),...(p.collision?{collision:p.collision}:{}),...(p.collisionFootprints?{collisionFootprints:p.collisionFootprints}:{})})
const replacement=(p,m)=>({assetId:m.assetId,x:p.x,y:p.y,anchor:m.anchor,
  ...(m.collision?{collision:m.collision}:{}),...(m.collisionFootprints?{collisionFootprints:m.collisionFootprints}:{})})
const countPairs=(neighbors,assigned)=>neighbors.reduce((sum,ns,i)=>sum+ns.filter(j=>j>i&&assigned[i]===assigned[j]).length,0)

register('scene.prop_variants.preview',
 'Read-only deterministic variation of explicitly authored static prop families at fixed scene coordinates. Member native anchors and collision metadata are declared by the caller; source placements must match exactly. Validate every candidate and avoid nearby equal family members when feasible. Returns ordinary scene draft, PNG and same-neighbor metrics; no automatic save or inferred style families.',
 fields,{assetId:'scene',families:[{id:'trees',members:[{assetId:'tree-a',anchor:[16,31]},{assetId:'tree-b',anchor:[18,33]}]}]},
 (ctx,o)=>{
  const initial=prepareSceneStage(ctx,o),{scene,width,height}=initial
  check(!initial.graph,'Graph scenes currently use manual decorative placement, not prop variety')
  check(!scene.props.some(prop=>prop.animation!==undefined),'Static prop variants do not support scenes containing animated decorative props')
  const draft=structuredClone(scene),cache=new Map(),allIds=new Set(),familyIds=new Set(),changes=[],usage=[]
  let beforeSameNeighborPairs=0,afterSameNeighborPairs=0,ineligiblePlacements=0,eligibleCandidateCount=0
  for(const f of o.families){
    check(!familyIds.has(f.id),'Duplicate variant family id');familyIds.add(f.id)
    const members=new Map()
    for(const m of f.members){
      check(!allIds.has(m.assetId),'A prop cannot appear twice in variant families');allIds.add(m.assetId);members.set(m.assetId,m)
      check(!(m.collision&&m.collisionFootprints),'Choose one collision contract per variant member')
      const a=findAsset(ctx.p,m.assetId)
      check(!a.styleFamily,'Linked style families are not supported by prop variants')
      // Validate even an unused member's static raster and anchor without placing its collider.
      prepareSceneProp(ctx,scene,width,height,{assetId:m.assetId,x:0,y:1,anchor:m.anchor},0,cache)
    }
    const indices=scene.props.flatMap((p,i)=>members.has(p.assetId)?[i]:[])
    if(!indices.length){usage.push({familyId:f.id,members:f.members.map(m=>({assetId:m.assetId,count:0})),placements:0});continue}
    const current=indices.map(i=>scene.props[i]),orig=current.map(p=>p.assetId)
    const candidates=current.map((p,n)=>{
      const m=members.get(p.assetId),raster=initial.props[indices[n]].raster
      check(!p.style,'Linked style entries are not supported by prop variants')
      check(same(p.anchor??[raster.w/2,raster.h],m.anchor)&&same(p.collision,m.collision)&&same(p.collisionFootprints,m.collisionFootprints),
        'Existing prop placement '+indices[n]+' does not match its declared native anchor/collision')
      return f.members.filter(candidate=>{
        try{prepareSceneProp(ctx,scene,width,height,replacement(p,candidate),indices[n],cache);eligibleCandidateCount++;return true}
        catch(e){
          if(e.message==='Prop collision footprint extends outside the map'||e.message==='Player start overlaps a prop collision footprint'){
            ineligiblePlacements++;return false
          }
          throw e
        }
      }).map(m=>m.assetId)
    })
    const neighbors=current.map((p,i)=>current.flatMap((q,j)=>j!==i&&
      (p.x-q.x)**2+(p.y-q.y)**2<=o.maxNeighborDistance**2?[j]:[]))
    const assigned=Array(indices.length).fill(null),counts=new Map(f.members.map(m=>[m.assetId,0]))
    // DSATUR-style ordering: most constrained placement first; balance usage
    // after immediate local repetition, deterministic seeded tie-breaking.
    const unseen=new Set(indices.map((_,i)=>i))
    while(unseen.size){
      const saturation=i=>new Set(neighbors[i].map(j=>assigned[j]).filter(Boolean)).size
      const [i]=[...unseen].sort((a,b)=>candidates[a].length-candidates[b].length||
        saturation(b)-saturation(a)||neighbors[b].length-neighbors[a].length||
        hash(o.seed,f.id,indices[a])-hash(o.seed,f.id,indices[b])||a-b)
      unseen.delete(i)
      const repeated=id=>neighbors[i].filter(j=>assigned[j]===id).length
      const [chosen]=[...candidates[i]].sort((a,b)=>repeated(a)-repeated(b)||counts.get(a)-counts.get(b)||
        hash(o.seed,indices[i],a)-hash(o.seed,indices[i],b)||a.localeCompare(b))
      check(chosen,'No valid variant at placement '+indices[i])
      assigned[i]=chosen;counts.set(chosen,counts.get(chosen)+1)
    }
    // One bounded local pass: strictly reduce collisions with equal neighbors.
    for(let i=0;i<assigned.length;i++){
      const conflict=id=>neighbors[i].filter(j=>assigned[j]===id).length
      const [best]=[...candidates[i]].sort((a,b)=>conflict(a)-conflict(b)||hash(o.seed,indices[i],a)-hash(o.seed,indices[i],b)||a.localeCompare(b))
      if(conflict(best)<conflict(assigned[i]))assigned[i]=best
    }
    const before=countPairs(neighbors,orig),after=countPairs(neighbors,assigned)
    // Never worsen the explicit metric relative to the input arrangement.
    if(after>before)assigned.splice(0,assigned.length,...orig)
    beforeSameNeighborPairs+=before;afterSameNeighborPairs+=countPairs(neighbors,assigned)
    indices.forEach((index,i)=>{
      if(assigned[i]===orig[i])return
      const p=replacement(scene.props[index],members.get(assigned[i]))
      draft.props[index]=p
      changes.push({index,familyId:f.id,from:orig[i],to:assigned[i],before:info(scene.props[index]),after:info(p)})
    })
    usage.push({familyId:f.id,placements:indices.length,members:f.members.map(m=>({assetId:m.assetId,count:assigned.filter(id=>id===m.assetId).length}))})
  }
  const final=prepareSceneStage(ctx,{scene:draft})
  return {scene:final.scene,width,height,tileSize:32,...(final.scene.terrainCollision?{effectiveBlocked:final.effectiveBlocked}:{}),beforeSameNeighborPairs,afterSameNeighborPairs,changes,
    usage,ineligiblePlacements,eligibleCandidateCount,mimeType:'image/png',fileName:'scene-variants.png',data:png(final.preview).toString('base64')}
 },'read')
