// Explicit lossy native size conversion. Not a pixel-grid detector.
// Center-sampled binary alpha is authoritative; this function only chooses
// existing project-palette colors inside that fixed mask.
import {bitmap,check,color,hex,nearest,resize} from '../../../core/raster.js'
export function resampleNative(source,w,h,palette,detailColors=[]){
  check(source&&Number.isInteger(source.w)&&Number.isInteger(source.h)&&source.w>=1&&source.h>=1&&source.w<=2048&&source.h<=2048&&source.data instanceof Uint8Array&&source.data.length===4*source.w*source.h,'Native resampling requires a bounded RGBA input')
  check(Number.isInteger(w)&&Number.isInteger(h)&&w<=128&&h<=128&&w<=source.w&&h<=source.h&&w>=1&&h>=1,'Native resampling only supports bounded downscaling')
  check(Array.isArray(palette)&&palette.length>=1&&palette.length<=256&&palette.every(v=>/^#[0-9a-f]{6}$/i.test(v)),'Native resampling requires 1–256 project palette colors')
  const inks=palette.map(v=>v.toLowerCase()), pins=detailColors.map(v=>v.toLowerCase())
  check(new Set(inks).size===inks.length,'Project palette must not contain duplicate colors')
  check(pins.length<=4&&new Set(pins).size===pins.length&&pins.every(c=>inks.includes(c)),'Choose up to four distinct project-palette detail colors')
  const index=new Map(inks.map((ink,i)=>[ink,i]))
  const snap=nearest(inks), rgb=inks.map(color)
  // Bounded input (2048² at reference decode). One index per source sample.
  const labels=new Int16Array(source.w*source.h).fill(-1)
  for(let i=0;i<labels.length;i++){
    let p=4*i
    check(source.data[p+3]===0||source.data[p+3]===255,'Review binary alpha cutoff first')
    if(source.data[p+3])labels[i]=index.get(hex(snap(source.data.subarray(p,p+4))))
  }
  const base=resize(source,w,h),out=bitmap(w,h),votes=new Float64Array(inks.length)
  const minCoverage=.15, maxContrast=80**2
  const metric={method:'area-vote',silhouette:'legacy-nearest-binary-alpha',changedColorPixels:0,detailPromotions:0,
    detailConflicts:0,detailUnrepresentedCells:0,ambiguousCells:0,centerDetailPreserved:0,detailColors:pins,
    nearestCoverageLoss:0,outputCoverageLoss:0,visibleArea:0,visibleCells:0,detailEvidenceCells:0}
  const pinIds=pins.map(v=>index.get(v))
  // Integer overlap area in denominator w*h; every output bin has exactly source.w*source.h area.
  // No float tie instability for arbitrary aspect-preserving size.
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const dst=(y*w+x)*4
    const x0=x*source.w,x1=(x+1)*source.w,y0=y*source.h,y1=(y+1)*source.h
    const sx0=Math.floor(x0/w),sx1=Math.ceil(x1/w),sy0=Math.floor(y0/h),sy1=Math.ceil(y1/h)
    votes.fill(0)
    let visibleArea=0
    for(let sy=sy0;sy<sy1;sy++)for(let sx=sx0;sx<sx1;sx++){
      const id=labels[sy*source.w+sx]
      if(id<0)continue
      const area=(Math.min(x1,(sx+1)*w)-Math.max(x0,sx*w))*(Math.min(y1,(sy+1)*h)-Math.max(y0,sy*h))
      votes[id]+=area;visibleArea+=area
    }
    const qualified=pinIds.filter(id=>votes[id]>=minCoverage*source.w*source.h)
    if(qualified.length)metric.detailEvidenceCells++
    if(!base.data[dst+3]){
      if(qualified.length)metric.detailUnrepresentedCells++
      continue
    }
    metric.visibleCells++
    const center=labels[Math.floor((y+.5)*source.h/h)*source.w+Math.floor((x+.5)*source.w/w)]
    let winner=center
    for(let id=0;id<votes.length;id++)if(votes[id]>votes[winner])winner=id
    const strong=id=>rgb[id].slice(0,3).reduce((n,c,k)=>n+(c-rgb[winner][k])**2,0)>=maxContrast
    if(votes[winner]<.55*visibleArea){winner=center;metric.ambiguousCells++}
    let selected=winner
    // Explicit minority emphasis only. Competing selected swatches abstain.
    if(qualified.length>1)metric.detailConflicts++
    if(pinIds.includes(center)){selected=center;metric.centerDetailPreserved++}
    else if(qualified.length===1&&qualified[0]!==winner&&strong(qualified[0])){
      selected=qualified[0];metric.detailPromotions++
    }
    if(qualified.length&&!qualified.includes(selected))metric.detailUnrepresentedCells++
    if(selected!==center)metric.changedColorPixels++
    metric.visibleArea+=visibleArea
    metric.nearestCoverageLoss+=visibleArea-votes[center]
    metric.outputCoverageLoss+=visibleArea-votes[selected]
    out.data.set(rgb[selected],dst);out.data[dst+3]=base.data[dst+3]
  }
  metric.nearestCoverageLossFraction=metric.visibleArea?metric.nearestCoverageLoss/metric.visibleArea:0
  metric.outputCoverageLossFraction=metric.visibleArea?metric.outputCoverageLoss/metric.visibleArea:0
  return {image:out,metrics:metric}
}
