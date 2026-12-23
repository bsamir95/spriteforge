import {check} from './raster.js'

const lerp=(a,b,t)=>a+(b-a)*t
const blend=(a,b,t)=>a.map((p,i)=>lerp(p,b[i],t))
export const pathProjectionBudget=32_000_000
// Reused from the previously tested parked curved-trail prototype:
// three Chaikin corner-cutting passes, endpoint retention, half-width
// interpolated with the control polygon. No overshoot or grid snapping.
export function smoothPath(nodes){
  let points=nodes.map(({x,y,width})=>[x,y,width/2])
  for(let i=0;i<3;i++){
    const next=[points[0]]
    for(let j=1;j<points.length;j++)next.push(blend(points[j-1],points[j],.25),blend(points[j-1],points[j],.75))
    next.push(points.at(-1));points=next
  }
  return points
}
// Variable-radius projected segment coverage, union across all branches.
// Bound total projection work before rendering any pixels.
export function preparePathSegments(recipe){
  const {width,height,paths}=recipe
  const segments=[]
  let projectedSamples=0
  for(const nodes of paths){
    const points=smoothPath(nodes)
    for(let j=1;j<points.length;j++){
      const [x,y,r]=points[j-1],[u,v,t]=points[j],dx=u-x,dy=v-y,len=dx*dx+dy*dy
      // Margin covers max ±2px contour variation and the pixel center.
      const margin=Math.max(r,t)+3
      const x0=Math.max(0,Math.floor(Math.min(x,u)-margin)),x1=Math.min(width-1,Math.ceil(Math.max(x,u)+margin))
      const y0=Math.max(0,Math.floor(Math.min(y,v)-margin)),y1=Math.min(height-1,Math.ceil(Math.max(y,v)+margin))
      projectedSamples+=(x1-x0+1)*(y1-y0+1)
      check(projectedSamples<=pathProjectionBudget,'Path network exceeds the 32 million projection work budget; simplify control points or split the scene')
      segments.push({x,y,r,u,v,t,dx,dy,len,x0,x1,y0,y1})
    }
  }
  return {segments,projectedSamples}
}
export function continuousPathDistance(recipe){
  const {width,height}=recipe,{segments,projectedSamples}=preparePathSegments(recipe)
  const distance=new Float32Array(width*height);distance.fill(-1e6)
  for(const {x,y,r,u,v,t,dx,dy,len,x0,x1,y0,y1} of segments){
    for(let b=y0;b<=y1;b++)for(let a=x0;a<=x1;a++){
      const k=len?Math.min(1,Math.max(0,((a+.5-x)*dx+(b+.5-y)*dy)/len)):0
      const d=lerp(r,t,k)-Math.hypot(a+.5-lerp(x,u,k),b+.5-lerp(y,v,k))
      const i=b*width+a
      if(d>distance[i])distance[i]=d
    }
  }
  return {distance,projectedSamples}
}
