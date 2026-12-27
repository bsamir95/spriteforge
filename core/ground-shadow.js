// Illustrative native 2D ground projection, not a physical height map.
// Height is explicitly authored. Ground-profile silhouette depth is not height.
import { bitmap, check, color, blit } from './raster.js'

const lightVectors = { left: [-1,0], right:[1,0], top:[0,-1], bottom:[0,1],
  'top-left':[-1,-1], 'top-right':[1,-1], 'bottom-left':[-1,1], 'bottom-right':[1,1] }
export function projectGroundShadow(source, { sourceAnchor, height, profile, light, color: ink, opacity }) {
  const {w,h,data}=source, [ax,ay]=sourceAnchor, [lx,ly]=lightVectors[light]
  check(Number.isInteger(ax)&&Number.isInteger(ay)&&ax>=0&&ay>=0&&ax<=w&&ay<=h, 'Ground anchor must lie within the source canvas')
  check(w<=512&&h<=512,'Ground shadow supports up to 512 px per source side')
  const upper=new Int32Array(w).fill(h), lower=new Int32Array(w).fill(-1)
  let top=h, count=0
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const alpha=data[(y*w+x)*4+3]
    check(alpha===0||alpha===255,'Ground projection requires binary opaque/transparent source artwork; hide existing translucent shadows first')
    if(!alpha)continue
    upper[x]=Math.min(upper[x],y);lower[x]=Math.max(lower[x],y);top=Math.min(top,y);count++
  }
  check(count>0,'Ground projection requires visible artwork')
  const ground=profile==='low-profile', squeeze=ground?.88:.10, dx=-lx,dy=-ly*.42
  // Allocate a single common integer canvas containing the original and projection.
  // Height is bounded by schema; no clipping in negative direction.
  const pad=height+3, width=w+2*pad,heightOut=h+2*pad
  const anchor=[ax+pad,ay+pad], mask=new Uint8Array(width*heightOut)
  const put=(x,y)=>{check(x>=0&&x<width&&y>=0&&y<heightOut,'Ground projection unexpectedly crossed its bounds');mask[y*width+x]=1}
  const line=(x0,y0,x1,y1)=>{
    const stepx=Math.sign(x1-x0),stepy=Math.sign(y1-y0),nx=Math.abs(x1-x0),ny=Math.abs(y1-y0)
    let x=x0,y=y0,i=0,j=0;put(x,y)
    while(i<nx||j<ny){
      if((1+2*i)*ny<(1+2*j)*nx){x+=stepx;i++}
      else if((1+2*i)*ny>(1+2*j)*nx){y+=stepy;j++}
      else{x+=stepx;y+=stepy;i++;j++}
      put(x,y)
    }
  }
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    if(!data[(y*w+x)*4+3])continue
    const relative=ground ? Math.max(0,Math.min(1,(lower[x]-y)/Math.max(1,lower[x]-upper[x]))) : Math.max(0,Math.min(1,(ay-y)/Math.max(1,ay-top)))
    const z=height*(ground?.22+.78*relative:relative)
    const gx=x+pad, gy=Math.round(anchor[1]+(y-ay)*squeeze)
    line(gx,gy,Math.round(gx+z*dx),Math.round(gy+z*dy))
  }
  // The chosen anchor is the explicit contact point; retain a tiny contact core.
  for(const [x,y] of [[0,0],[-1,0],[1,0],[0,1]])put(anchor[0]+x,anchor[1]+y)
  const shadow=bitmap(width,heightOut), rgba=color(ink);rgba[3]=opacity
  let xmin=width,xmax=-1,ymin=heightOut,ymax=-1
  for(let y=0;y<heightOut;y++)for(let x=0;x<width;x++)if(mask[y*width+x]){
    shadow.data.set(rgba,(y*width+x)*4);xmin=Math.min(xmin,x);xmax=Math.max(xmax,x);ymin=Math.min(ymin,y);ymax=Math.max(ymax,y)
  }
  const before=blit(bitmap(width,heightOut),source,pad,pad)
  const after=blit({w:width,h:heightOut,data:Buffer.from(shadow.data)},source,pad,pad)
  return { before, after, shadow, metadata: { sourceAnchor, anchor, nativeOffset:[-pad,-pad],
    width,height:heightOut, shadowBounds:[xmin,ymin,xmax+1,ymax+1], estimatedHeight:height, profile, light,
    sourcePixelCount:count, projection:'Illustrative 2D ground projection; not physical relighting or a collider.' } }
}
