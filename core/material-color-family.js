// Shared exact four-connected hue-family grouping for review and confirmed sample prototypes.
export function family([r,g,b]) {
  const hi=Math.max(r,g,b), lo=Math.min(r,g,b), chroma=hi-lo
  // Blue-gray stone should not join saturated blue water just because their hues match.
  if (chroma<20 || chroma<hi*.34) return 8+Math.min(2,Math.floor(hi/86))
  const angle=(hi===r ? (g-b)/chroma : hi===g ? 2+(b-r)/chroma : 4+(r-g)/chroma)*60
  const hue=(angle+360)%360
  const band=hue<15 || hue>=345 ? 0 : hue<43 ? 1 : hue<70 ? 2 :
    hue<155 ? 3 : hue<200 ? 4 : hue<256 ? 5 : hue<300 ? 6 : 7
  return hi<88 ? 12+band : band
}
export function growRegion(keys,seen,w,h,start) {
  const key=keys[start],queue=[start]
  seen[start]=1
  let x0=w,y0=h,x1=0,y1=0
  const visit=n=>{
    if(!seen[n]&&keys[n]===key){seen[n]=1;queue.push(n)}
  }
  for(let j=0;j<queue.length;j++){
    const n=queue[j],x=n%w,y=(n-x)/w
    x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)
    if(x>0)visit(n-1)
    if(x+1<w)visit(n+1)
    if(y>0)visit(n-w)
    if(y+1<h)visit(n+w)
  }
  return {queue,bounds:{x:x0,y:y0,w:x1-x0+1,h:y1-y0+1}}
}
