import {z, int} from './registry.js'
import {check} from './raster.js'
export const distributionSchema=z.enum(['neighbor','quiet'])
export const variantWeightsSchema=z.strictObject({
 foreground:z.array(int(1,8)).min(1).max(4),
 background:z.array(int(1,8)).min(1).max(4),
})
const defaults={1:[1],2:[3,3],3:[3,3,1],4:[3,3,1,1]}
export function normalizeVariantDistribution(distribution,weights,foregroundCount,backgroundCount){
 check(distribution===undefined||distribution==='neighbor'||distribution==='quiet','Unknown authored distribution')
 check(weights===undefined||distribution==='quiet','Variant weights require quiet distribution')
 if(distribution!=='quiet')return undefined
 check(foregroundCount>1||backgroundCount>1,'Quiet distribution needs authored alternate tiles')
 const normalized=variantWeightsSchema.parse(weights??{foreground:defaults[foregroundCount],background:defaults[backgroundCount]})
 check(normalized.foreground.length===foregroundCount&&normalized.background.length===backgroundCount,'Variant weights must match primary and alternate tile counts')
 return normalized
}
const DIR4=[[0,-1],[1,0],[0,1],[-1,0]],DIR8=[...DIR4,[1,-1],[1,1],[-1,1],[-1,-1]]
function hash(x,y,seed){
 let n=seed^Math.imul(x+1,0x9e3779b1)^Math.imul(y+1,0x85ebca77)
 n=Math.imul(n^n>>>16,0x7feb352d);n=Math.imul(n^n>>>15,0x846ca68b)
 return (n^n>>>16)>>>0
}
function weighted(h,weights,allowed){
 let t=h%allowed.reduce((sum,i)=>sum+weights[i],0)
 for(const i of allowed){if(t<weights[i])return i;t-=weights[i]}
 return allowed.at(-1)
}
/** Coordinate-only weighted candidates. Sparse low-weight accents win a local
 * priority contest on all eight neighbors, never get introduced by repair.
 * Common choices compete only with identical cardinal candidates. Losers
 * choose among common tiles that conflict least with frozen neighbors. No
 * global traversal or map dimensions: unrelated paint cannot move a choice.
 */
export function quietVariantChoice(x,y,seed,weights){
 if(weights.length===1)return 0
 const high=Math.max(...weights)
 const ids=weights.map((_,i)=>i),accent=weights.map(v=>v*2<=high),plain=ids.filter(i=>!accent[i])
 const candidate=(u,v)=>weighted(hash(u,v,seed^0x56e67aa7),weights,ids)
 const priority=(u,v)=>hash(u,v,seed^0x8693a763)
 const greater=(u,v,a,b)=>priority(u,v)>priority(a,b)||(priority(u,v)===priority(a,b)&&(v>b||v===b&&u>a))
 const frozen=(u,v)=>{
  const c=candidate(u,v),rare=accent[c]
  return !(rare?DIR8:DIR4).some(([dx,dy])=>{
   const a=u+dx,b=v+dy,d=candidate(a,b)
   return (rare?accent[d]:d===c)&&greater(a,b,u,v)
  })
 }
 const c=candidate(x,y)
 if(frozen(x,y))return c
 const fixed=[...DIR4.map(([dx,dy])=>[x+dx,y+dy,2]),...DIR4.map(([dx,dy])=>[x+dx*2,y+dy*2,2])].filter(([u,v])=>frozen(u,v)).map(([u,v,weight])=>[candidate(u,v),weight])
 const bad=i=>fixed.reduce((sum,[v,weight])=>sum+(v===i?weight:0),0)
 const minimum=Math.min(...plain.map(bad))
 return weighted(hash(x,y,seed^0xea442d31),weights,plain.filter(i=>bad(i)===minimum))
}
