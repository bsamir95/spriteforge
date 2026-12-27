// Page-local clipboard of selected native artwork. Existing read_region,
// render.preview and atomic workflow.batch are the only server operations.
export function rasterClipboardLayer(a,l,{target=false}={}){
 return Boolean(a&&l&&a.width<=256&&a.height<=256&&a.frames?.length===1&&
  !a.skeleton&&!a.rigs?.length&&!a.atlasId&&!a.tileset&&!a.grid&&!a.sceneStage&&!a.terrainPath&&
  !a.styleFamily&&!a.directionSet&&!a.direction&&!a.buildingConstruction&&!a.modularComponent&&
  !a.clips?.length&&!a.layers.some(x=>x.vector||x.attachment)&&
  !l.vector&&!l.attachment&&l.visible&&l.opacity===1&&l.blend==='normal'&&!l.x&&!l.y&&!l.hasMask&&
  !Object.keys(a.frames[0].overrides??{}).length&&
  (!target||(!a.approved&&!l.locked&&!l.hasNativeContour&&!a.protectedRegionCount&&!a.materialMaskCount&&!a.hasSelection)))
}
const check=(v,msg)=>{if(!v)throw Error(msg)}
export const decodeBytes=data=>Uint8Array.from(atob(data),x=>x.charCodeAt(0))
function encodeBytes(bytes){
 let s=''
 for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192))
 return btoa(s)
}
export async function selectionAlpha(data,width,height){
 // Decode only the mask, never source artwork: browser color conversion and
 // premultiplication must not change the original RGBA bytes.
 const im=await createImageBitmap(new Blob([decodeBytes(data)],{type:'image/png'}))
 try{
  check(im.width===width&&im.height===height,'Selection dimensions changed. Copy again.')
  const c=document.createElement('canvas');c.width=width;c.height=height
  const ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(im,0,0)
  return ctx.getImageData(0,0,width,height).data.filter((_,i)=>i%4===3)
 }finally{im.close()}
}
export function selectedArtwork(raw,mask,width,height){
 check(raw.length===width*height*4&&mask.length===width*height,'Selection dimensions changed. Copy again.')
 let x0=width,y0=height,x1=-1,y1=-1,pixels=0
 const selected=new Uint8Array(raw.length)
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const i=y*width+x,at=i*4,alpha=Math.round(raw[at+3]*mask[i]/255)
  if(!alpha)continue
  selected.set(raw.subarray(at,at+3),at);selected[at+3]=alpha
  x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y);pixels++
 }
 check(pixels,'Select at least one visible pixel on the active layer.')
 const w=x1-x0+1,h=y1-y0+1,bytes=new Uint8Array(w*h*4)
 for(let y=0;y<h;y++)bytes.set(selected.subarray(((y+y0)*width+x0)*4,((y+y0)*width+x0+w)*4),y*w*4)
 return {x:x0,y:y0,w,h,bytes,pixels}
}
export function targetPlacement(c,a,x,y){
 check(Number.isInteger(x)&&Number.isInteger(y)&&x>=0&&y>=0&&x+c.w<=a.width&&y+c.h<=a.height,
 'The copied pixels must fit entirely inside the target canvas.')
}
export function artworkPasteSteps(c,targetBytes,a,l,x,y,style){
 targetPlacement(c,a,x,y)
 check(targetBytes.length===c.w*c.h*4,'Target dimensions changed. Review again.')
 const allowed=style.locked?new Set(style.palette.map(v=>v.toLowerCase())):null
 const boxes=[], rows=new Map()
 for(let v=0;v<c.h;v++){
  const next=new Map()
  for(let u=0;u<c.w;){
   if(!c.bytes[(v*c.w+u)*4+3]){u++;continue}
   const start=u
   while(u<c.w&&c.bytes[(v*c.w+u)*4+3]){
    const at=(v*c.w+u)*4
    check(!targetBytes[at+3],'Copied pixels overlap visible pixels on the target layer. Choose an empty area or a new layer.')
    const hex='#'+Array.from(c.bytes.subarray(at,at+3),x=>x.toString(16).padStart(2,'0')).join('')
    check(!allowed||allowed.has(hex),'Copied colors are outside the locked project palette.')
    u++
   }
   const key=start+':'+u,previous=rows.get(key)
   const b=previous||{x:start,y:v,w:u-start,h:0}
   if(!previous)boxes.push(b)
   b.h++;next.set(key,b)
  }
  rows.clear();for(const [key,b] of next)rows.set(key,b)
 }
 check(boxes.length&&boxes.length<=100,'Selection is too fragmented for one safe paste. Copy a smaller part.')
 // Write only nontransparent source rectangles, never transparent holes or
 // even invisible RGB on the destination. One bounded batch = one Undo.
 return boxes.map(b=>{
  const bytes=new Uint8Array(b.w*b.h*4)
  for(let row=0;row<b.h;row++){
   const at=((b.y+row)*c.w+b.x)*4
   bytes.set(c.bytes.subarray(at,at+b.w*4),row*b.w*4)
  }
  return {tool:'canvas.write_region',args:{assetId:a.id,layerId:l.id,x:x+b.x,y:y+b.y,width:b.w,height:b.h,rgba:encodeBytes(bytes)}}
 })
}
