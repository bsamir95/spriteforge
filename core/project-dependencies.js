// A saved native project has hard identity relationships and soft, reviewable
// provenance. This graph is deliberately typed: no guessing from arbitrary
// JSON key names, no fetching historical external origins, and no automatic
// deletion or rewrite of source data.
import {check} from './raster.js'
import {scenePropAnimationPlan,scenePropAnimationMaxPixels,validScenePropAnimationCollision} from '../public/scene-prop-animation.js'
import {sceneEffectiveBlocked} from '../public/scene-terrain-collision.js'

const object=v=>v!==null&&typeof v==='object'&&!Array.isArray(v)
const own=(v,k)=>object(v)&&Object.hasOwn(v,k)
const validId=v=>typeof v==='string'&&/^[a-zA-Z0-9_-]{1,64}$/.test(v)&&v!=='__proto__'
const cardinal=['down','left','right','up']
const eight=[...cardinal,'down-left','down-right','up-left','up-right']
const canonicalDirections=m=>object(m)&&Object.keys(m).length===4?cardinal:eight
const signature=issue=>JSON.stringify([issue.scope,issue.sourceId,issue.kind,issue.targetId,issue.code])
function scan(p,owner,sourceId,scope){
  const edges=[],issues=[]
  const issue=(kind,targetId,code,message)=>issues.push({sourceId,scope,kind,targetId:typeof targetId==='string'?targetId:null,code,message})
  const add=(kind,targetId,{targetType='asset',targetAssetId,hard=true,accept,missingMessage}={})=>{
    const edge={sourceId,scope,kind,targetType,targetId,hard,...(targetAssetId===undefined?{}:{targetAssetId})}
    if(!validId(targetId)){if(hard)issue(kind,targetId,'INVALID_ID','Invalid '+kind+' dependency ID');return}
    edges.push(edge)
    if(!hard)return
    const target=targetType==='asset'?(own(p.assets,targetId)?p.assets[targetId]:undefined):
      (own(p.assets,targetAssetId)&&Array.isArray(p.assets[targetAssetId]?.layers)?p.assets[targetAssetId].layers.find(l=>l.id===targetId):undefined)
    if(!target)issue(kind,targetId,'MISSING',missingMessage??('Missing '+kind+' dependency '+targetId))
    else if(accept&&!accept(target))issue(kind,targetId,'WRONG_KIND','Invalid '+kind+' dependency type '+targetId)
  }
  const list=(kind,values,opts)=>{
    if(!Array.isArray(values)){issue(kind,null,'INVALID_LIST','Invalid '+kind+' list');return}
    values.forEach(id=>add(kind,id,opts))
  }
  return {edges,issues,issue,add,list}
}
const validMapping=m=>{
  if(!object(m))return false
  const d=canonicalDirections(m)
  return Object.keys(m).length===d.length&&d.every(k=>own(m,k)&&validId(m[k]))&&new Set(Object.values(m)).size===d.length
}
const sameMapping=(a,b)=>validMapping(a)&&validMapping(b)&&Object.keys(a).length===Object.keys(b).length&&Object.keys(a).every(k=>a[k]===b[k])
function lineage(p,a,members){
  const visited=new Set(),q=[a]
  while(q.length){
    const item=q.pop()
    if(!item||visited.has(item.id))continue
    visited.add(item.id)
    if(members.has(item.id))return true
    if(item.source==='Duplicate'&&Array.isArray(item.references))
      for(const id of item.references)if(own(p.assets,id))q.push(p.assets[id])
  }
  return false
}
const nativeOverlay=a=>a.width===32&&a.height===32&&a.frames?.length===1&&!a.atlasId&&!a.tileset&&!a.sceneStage&&!a.styleFamily
export function assetDependencies(p,a,key=a?.id){
  const g=scan(p,a,key,'asset'),{add,list,issue}=g
  if(!object(a)){issue('asset.identity',key,'INVALID','Invalid project asset');return g}
  if(a.id!==key||a.projectId!==p.id)issue('asset.identity',key,'INVALID','Invalid project asset identity')
  list('asset.reference',a.references)
  if(a.atlasId!==undefined)add('map.atlas',a.atlasId,{accept:t=>object(t.tileset)})
  if(a.tileset?.authoredSourceLayer!==undefined)add('atlas.authored-source-layer',a.tileset.authoredSourceLayer,{targetType:'layer',targetAssetId:key})
  if(a.directionSet!==undefined){
    const group=a.directionSet,m=group?.members
    if(object(m))for(const id of Object.values(m))add('direction.member',id)
    if(!object(group)||!validId(group.id)||!validMapping(m))issue('direction.mapping',null,'INVALID','Invalid saved direction set mapping')
    else{
      const members=new Set(Object.values(m))
      if(!members.has(key)&&!lineage(p,a,members))issue('direction.lineage',group.id,'INVALID','Detached direction set has no duplicate member lineage')
      for(const [direction,id] of Object.entries(m)){
        const t=own(p.assets,id)?p.assets[id]:undefined
        if(t&&(t.directionSet?.id!==group.id||!sameMapping(t.directionSet?.members,m)))
          issue('direction.reciprocal',id,'INVALID','Invalid reciprocal direction set member '+direction+' '+id)
      }
    }
  }
  if(a.sceneStage!==undefined){
    const s=a.sceneStage
    if(!object(s))issue('scene',null,'INVALID','Invalid saved scene')
    else{
      add('scene.map',s.mapId,{accept:t=>s.worldGraph!==undefined?object(t.worldSource)&&!t.grid&&!t.atlasId:Array.isArray(t.grid)&&t.grid.length>0&&validId(t.atlasId)})
      const map=own(p.assets,s.mapId)?p.assets[s.mapId]:undefined
      const columns=map?.grid?.[0]?.length,rows=map?.grid?.length
      const validGrid=Number.isInteger(columns)&&columns>0&&columns<=32&&Number.isInteger(rows)&&rows>0&&rows<=32&&
        Array.isArray(map.grid)&&map.grid.every(row=>typeof row==='string'&&row.length===columns&&/^[01]+$/.test(row))
      if(s.worldGraph===undefined&&map&&(!validGrid||map.tileSize!==32||map.width!==columns*32||map.height!==rows*32||a.width!==map.width||a.height!==map.height))
        issue('scene.map-geometry',s.mapId,'INVALID','Saved scene and linked map dimensions must match the native 32px tile grid')
      if(s.worldGraph!==undefined){
        const heights=map?.worldSource?.recipe?.elevation?.heights
        if(!Array.isArray(a.references)||!a.references.includes(s.mapId))issue('scene.map',s.mapId,'MISSING_EXPLICIT','Missing explicit saved graph world source reference')
        const binding=s.worldGraph?.binding
        if(!object(binding)||!['terrain','recipe','graph','routing'].every(k=>typeof binding[k]==='string'&&/^[a-f0-9]{64}$/.test(binding[k]))||binding.terrain!==map?.worldSource?.fingerprint)
          issue('scene.world-graph-binding',s.mapId,'INVALID','Saved graph scene is missing its reviewed source binding')
        if(map&&(a.width!==map.width||a.height!==map.height||!Array.isArray(heights)||!heights.length))
          issue('scene.map-geometry',s.mapId,'INVALID','Saved graph scene and projected Terrain World dimensions must match')
        const inside=c=>Array.isArray(c)&&c.length===2&&c.every(Number.isInteger)&&c[0]>=0&&c[1]>=0&&c[1]<heights?.length&&c[0]<heights[c[1]]?.length
        if(!inside(s.spawn))issue('scene.spawn',s.mapId,'INVALID','Saved graph scene player start is outside the logical world grid')
        if(!Array.isArray(s.blocked)||s.blocked.length||s.player||s.pathOverlay||s.terrainCollision||s.style)
          issue('scene.world-graph',s.mapId,'INVALID','Graph scenes use the authored world route only')
        if(Array.isArray(s.props))for(const [index,prop] of s.props.entries()){
          if(!Array.isArray(a.references)||!a.references.includes(prop?.assetId)||prop?.animation||prop?.collision||prop?.collisionFootprints||prop?.style)
            issue('scene.world-graph-prop:'+index,prop?.assetId,'INVALID','Graph scene needs referenced static decorative props')
          if(!Number.isInteger(prop?.x)||!Number.isInteger(prop?.y)||prop.x<0||prop.x>=map?.width||prop.y<=0||prop.y>=map?.height)
            issue('scene.prop-position:'+index,prop?.assetId,'INVALID','Graph scene prop foot anchor is outside the projected world')
        }
      }else if(validGrid){
        const inside=c=>Array.isArray(c)&&c.length===2&&c.every(Number.isInteger)&&c[0]>=0&&c[0]<columns&&c[1]>=0&&c[1]<rows
        if(!inside(s.spawn))issue('scene.spawn',s.mapId,'INVALID','Saved scene player start is outside the map')
        if(!Array.isArray(s.blocked)||!s.blocked.every(inside)||new Set(s.blocked.map(c=>c.join(','))).size!==s.blocked.length)
          issue('scene.blocked',s.mapId,'INVALID','Saved scene blocked cells must be distinct and inside the map')
        else {
          try {
            const effective=sceneEffectiveBlocked(s,map.grid)
            if(inside(s.spawn)&&effective.some(c=>c[0]===s.spawn[0]&&c[1]===s.spawn[1]))
              issue('scene.spawn',s.mapId,'BLOCKED','Saved scene player start is blocked')
          } catch(error) {issue('scene.terrain-collision',s.mapId,'INVALID',error.message)}
          if(s.terrainCollision!==undefined){
            const atlas=own(p.assets,map.atlasId)?p.assets[map.atlasId]:undefined
            if(!atlas?.tileset?.renderProfile)issue('scene.terrain-collision',s.mapId,'UNSUPPORTED','Terrain collision requires a verified Tileset Creator map')
          }
        }
        if(Array.isArray(s.props))for(const [index,prop] of s.props.entries()){
          const entry=own(p.assets,prop?.assetId)?p.assets[prop.assetId]:undefined
          if(!Number.isInteger(prop?.x)||!Number.isInteger(prop?.y)||prop.x<0||prop.x>=map.width||prop.y<=0||prop.y>map.height)
            issue('scene.prop-position:'+index,prop?.assetId,'INVALID','Saved scene prop foot anchor is outside the map')
          if(prop?.anchor!==undefined&&(!Array.isArray(prop.anchor)||prop.anchor.length!==2||!prop.anchor.every(Number.isInteger)||prop.anchor.some(v=>v<0)||entry&&(prop.anchor[0]>entry.width||prop.anchor[1]>entry.height)))
            issue('scene.prop-anchor:'+index,prop.assetId,'INVALID','Saved scene prop anchor is outside its native sprite')
        }
      }
      if(!Array.isArray(s.props))issue('scene.prop',null,'INVALID_LIST','Invalid saved scene props')
      else {
        let animationPixels=0
        for(const [index,prop] of s.props.entries()){
          add('scene.prop',prop?.assetId,{accept:t=>!t.atlasId&&!t.tileset&&!t.sceneStage})
          if(prop?.animation===undefined)continue
          const asset=own(p.assets,prop.assetId)?p.assets[prop.assetId]:undefined
          const plan=scenePropAnimationPlan(asset,prop.animation)
          if(!plan)issue('scene.prop-animation:'+index,prop.assetId,'INVALID','Invalid saved animated decorative clip or phase')
          else animationPixels+=asset.width*asset.height*plan.order.length
          if(!Array.isArray(prop.anchor)||prop.anchor.length!==2||!prop.anchor.every(Number.isInteger)||
             prop.anchor.some((v,i)=>v<0||asset&&v>[asset.width,asset.height][i]))
            issue('scene.prop-animation-anchor:'+index,prop.assetId,'INVALID','Animated decorative props require an explicit native anchor')
          if(prop.style!==undefined||!validScenePropAnimationCollision(asset,prop)||s.player?.carry!==undefined||s.player?.field!==undefined)
            issue('scene.prop-animation-mode:'+index,prop.assetId,'INVALID','Animated decorative props do not support style, collision, carry or field overrides')
          if(!Array.isArray(a.references)||!a.references.includes(prop.assetId))
            issue('scene.prop-animation-reference:'+index,prop.assetId,'MISSING_EXPLICIT','Missing explicit saved animated decorative prop reference')
        }
        if(animationPixels>scenePropAnimationMaxPixels)
          issue('scene.prop-animation-budget',s.mapId,'INVALID','Animated decorative props exceed the 16-megapixel playback budget')
      }
      if(s.pathOverlay!==undefined){
        add('scene.path',s.pathOverlay?.assetId,{accept:t=>object(t.terrainPath)})
        add('scene.path-layer',s.pathOverlay?.layerId,{targetType:'layer',targetAssetId:s.pathOverlay?.assetId,missingMessage:'Choose an existing normal raster layer of the saved continuous terrain path'})
      }
      if(s.player!==undefined){
        const player=s.player
        add('scene.player',player?.assetId,{accept:t=>!t.atlasId&&!t.tileset&&!t.sceneStage})
        const refs=new Set(Array.isArray(a.references)?a.references:[])
        const required=(kind,id)=>{if(validId(id)&&!refs.has(id))issue(kind,id,'MISSING_EXPLICIT','Missing explicit saved '+kind+' reference '+id)}
        // Legacy ordinary scene references may be absent: their typed edges
        // remain sufficient. Keep the stricter native action/path guarantees
        // already required by the portable validator.
        if(s.pathOverlay)required('scene.path',s.pathOverlay.assetId)
        if(player?.carry!==undefined){
          const idx=player.carry?.propIndex,prop=Number.isInteger(idx)&&idx>=0?s.props?.[idx]:undefined
          if(!prop)issue('scene.carry-prop',null,'MISSING','Missing saved carry prop')
          else required('scene.carry-prop',prop.assetId)
          const t=own(p.assets,player.assetId)?p.assets[player.assetId]:undefined
          if(object(t?.directionSet?.members))for(const id of Object.values(t.directionSet.members))required('scene.carry-player-view',id)
        }
        if(player?.field!==undefined){
          const f=player.field
          add('scene.field-dug',f?.dugAssetId,{accept:nativeOverlay})
          add('scene.field-wet',f?.wetAssetId,{accept:nativeOverlay})
          required('scene.map',s.mapId);required('scene.field-dug',f?.dugAssetId);required('scene.field-wet',f?.wetAssetId)
          const t=own(p.assets,player.assetId)?p.assets[player.assetId]:undefined
          if(object(t?.directionSet?.members))for(const id of Object.values(t.directionSet.members))required('scene.field-player-view',id)
          if(f?.cultivation!==undefined){
            add('scene.seed',f.cultivation?.seedAssetId,{accept:nativeOverlay})
            add('scene.crop',f.cultivation?.cropAssetId,{accept:nativeOverlay})
            required('scene.seed',f.cultivation?.seedAssetId);required('scene.crop',f.cultivation?.cropAssetId)
          }
        }
      }else if(s.pathOverlay&&Array.isArray(a.references)&&!a.references.includes(s.pathOverlay.assetId))
        issue('scene.path',s.pathOverlay.assetId,'MISSING_EXPLICIT','Missing explicit saved scene.path reference')
    }
  }
  // Brush preset pins and historical examples are deliberately soft. Their
  // public API reports stale/missing status and they can be recreated; they
  // never authorize pruning or rewriting an editable source automatically.
  for(const example of Array.isArray(a.materialExamples)?a.materialExamples:[])if(example?.layerId!==undefined)
    add('material.example-layer',example.layerId,{targetType:'layer',targetAssetId:key,hard:false})
  return g
}
export function styleDependencies(p){
  const g=scan(p,p.style,'style','project')
  g.list('style.reference',p.style?.references)
  g.list('style.master',p.style?.masters)
  return g
}
export function projectDependencies(p){
  const edges=[],issues=[]
  const append=g=>{edges.push(...g.edges);issues.push(...g.issues)}
  append(styleDependencies(p))
  const groups=new Map()
  for(const [key,a] of Object.entries(p.assets??{})){
    append(assetDependencies(p,a,key))
    const group=a?.directionSet
    if(validId(group?.id)&&validMapping(group.members)){
      const first=groups.get(group.id)
      if(first&&!sameMapping(first,group.members))issues.push({sourceId:key,scope:'asset',kind:'direction.group-id',targetId:group.id,code:'CONFLICT',message:'Conflicting direction set group ID '+group.id})
      else if(!first)groups.set(group.id,group.members)
    }
  }
  for(const preset of Array.isArray(p.propBrushPresets)?p.propBrushPresets:[]){
    const g=scan(p,preset,preset?.id,'preset')
    for(const member of Array.isArray(preset?.members)?preset.members:[])g.add('preset.prop-member',member?.assetId,{hard:false})
    append(g)
  }
  for(const preset of Array.isArray(p.materialBrushPresets)?p.materialBrushPresets:[]){
    const g=scan(p,preset,preset?.id,'preset')
    g.add('preset.material-source',preset?.sourceAssetId,{hard:false})
    g.add('preset.material-layer',preset?.sourceLayerId,{targetType:'layer',targetAssetId:preset?.sourceAssetId,hard:false})
    append(g)
  }
  return {edges,issues}
}
export function validateProjectDependencies(p){
  const {issues}=projectDependencies(p)
  check(!issues.length,issues[0]?.message??'Invalid project dependencies')
}
export function dependencyIssueKeys(p){return new Set(projectDependencies(p).issues.map(signature))}
export function validateDependencyMutation(previous,p){
  const issue=projectDependencies(p).issues.find(i=>!previous.has(signature(i)))
  check(!issue,issue?.message??'Mutation would break project dependencies','DEPENDENCY_CONFLICT')
}
export function assertAssetUnreferenced(p,assetId){
  const incoming=projectDependencies(p).edges.find(e=>e.hard&&
    !(e.scope==='asset'&&e.sourceId===assetId)&&
    (e.targetType==='asset'?e.targetId===assetId:e.targetAssetId===assetId))
  check(!incoming,incoming?'Asset still referenced by '+incoming.kind+' from '+incoming.sourceId:'Asset still referenced','DEPENDENCY_CONFLICT')
}
