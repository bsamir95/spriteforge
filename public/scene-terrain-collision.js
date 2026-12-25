// Shared deterministic native grid collision contract. Grid class roles are
// explicitly chosen by the author, never inferred from raster palette.
// Overridden passable cells persist across terrain edits (e.g. a bridge).
export function sceneEffectiveBlocked(scene,grid){
  if(scene.terrainCollision===undefined)return scene.blocked
  const rule=scene.terrainCollision
  const inside=p=>Array.isArray(p)&&p.length===2&&p.every(Number.isInteger)&&p[0]>=0&&p[1]>=0&&p[1]<grid.length&&p[0]<grid[0].length
  if(!rule||!['0','1'].includes(rule.blockedClass)||!Array.isArray(rule.passable)||rule.passable.length>1024)
    throw Error('Choose one blocked terrain grid class and explicit passable cells')
  if(!rule.passable.every(inside))throw Error('Passable terrain override is outside the map')
  const passable=new Set(rule.passable.map(p=>p.join(',')))
  if(passable.size!==rule.passable.length)throw Error('Duplicate passable terrain override')
  const manual=new Set(scene.blocked.map(p=>p.join(',')))
  if([...passable].some(key=>manual.has(key)))throw Error('A cell cannot be both manually blocked and passable')
  return grid.flatMap((row,y)=>Array.from(row,(klass,x)=>[x,y]).filter(([x,y])=>{
    const key=x+','+y
    return manual.has(key)||(row[x]===rule.blockedClass&&!passable.has(key))
  }))
}
