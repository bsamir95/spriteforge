// Conservative exact native-grid diagnosis. Pixels reveal lattice, not artistic intent.
// No caller image or project mutation; candidate selection is always explicit.
import {bitmap,check} from './raster.js'
const maxSide=2048,maxPixels=4_194_304,minTransitions=3
const mod=(n,k)=>((n%k)+k)%k
const canonicalAt=(data,i)=>{
  const at=i*4
  return data[at+3]===0?0:((data[at]*0x1000000+data[at+1]*0x10000+data[at+2]*0x100+data[at+3])>>>0)
}
function input(image){
  check(image&&Number.isInteger(image.w)&&Number.isInteger(image.h)&&image.w>0&&image.h>0&&
    image.w<=maxSide&&image.h<=maxSide&&image.w*image.h<=maxPixels&&image.data instanceof Uint8Array&&
    image.data.length===image.w*image.h*4,'Pixel grid requires one RGBA frame at most 2048×2048 (4 megapixels)')
  return image
}
function inspect(image){
 const {w,h,data}=input(image)
 const pixels=new Uint32Array(w*h),xChanges=new Uint8Array(w),yChanges=new Uint8Array(h)
 const visibleColors=new Set()
 let minX=w,minY=h,maxX=-1,maxY=-1,partialAlphaPixels=0,visiblePixels=0,transparentRgbCanonicalized=0,colorsTruncated=false
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i++){
  const rgba=canonicalAt(data,i);pixels[i]=rgba
  if(rgba!==0){
    visiblePixels++;if((rgba&255)!==255)partialAlphaPixels++
    minX=Math.min(minX,x);minY=Math.min(minY,y);maxX=Math.max(maxX,x);maxY=Math.max(maxY,y)
    if(visibleColors.size<1024)visibleColors.add(rgba)
    else if(!visibleColors.has(rgba))colorsTruncated=true
  }else if(data[i*4]||data[i*4+1]||data[i*4+2])transparentRgbCanonicalized++
  if(x>0&&pixels[i-1]!==rgba)xChanges[x]=1
  if(y>0&&pixels[i-w]!==rgba)yChanges[y]=1
 }
 const xs=[],ys=[]
 for(let x=1;x<w;x++)if(xChanges[x])xs.push(x)
 for(let y=1;y<h;y++)if(yChanges[y])ys.push(y)
 return {pixels,xs,ys,evidence:{visiblePixels,partialAlphaPixels,transparentRgbCanonicalized,
   visibleColors:visibleColors.size,visibleColorsTruncated:colorsTruncated,xTransitionCoordinates:xs.length,yTransitionCoordinates:ys.length},
   content:visiblePixels?{minX,minY,maxX,maxY}:null}
}
const alignedAxis=(coords,k)=>coords.every(n=>mod(n,k)===mod(coords[0],k))
function candidate(c,xs,ys,k,w,h,ky=k){
 if(!alignedAxis(xs,k)||!alignedAxis(ys,ky))return null
 const phaseX=mod(xs[0],k),phaseY=mod(ys[0],ky)
 // Enclose all nontransparent pixels in whole blocks on the phase lattice.
 // A clipped nontransparent block is ineligible, even if its visible part
 // appears uniform. Removed padding is transparent by proof.
 const x=c.minX-mod(c.minX-phaseX,k),y=c.minY-mod(c.minY-phaseY,ky)
 const right=c.maxX+1+mod(phaseX-c.maxX-1,k),bottom=c.maxY+1+mod(phaseY-c.maxY-1,ky)
 if(x<0||y<0||right>w||bottom>h)return null
 const width=right-x,height=bottom-y
 if(width/k<3||height/ky<3)return null
 return {scale:k,...(ky!==k?{scaleY:ky}:{}),phaseX,phaseY,crop:{x,y,width,height},nativeWidth:width/k,nativeHeight:height/ky,
   transparentPadding:{left:x,top:y,right:w-right,bottom:h-bottom,discardedPixels:w*h-width*height}}
}
function diagnose(image,{includeRectangular=false}={}){
 const {w,h}=input(image),r=inspect(image),{content,xs,ys,evidence}=r
 const base={width:w,height:h,evidence,candidates:[]}
 if(!content)return {...r,result:{...base,status:'abstain',reason:'empty-image'}}
 // One-axis stripes and solid rectangles do not prove a native pixel scale.
 if(xs.length<minTransitions||ys.length<minTransitions||evidence.visibleColors<2)
  return {...r,result:{...base,status:'abstain',reason:'insufficient-two-axis-evidence'}}
 const candidates=[]
 // O(15*(W+H)): all exact block boundaries must be on a common lattice
 // per axis. Reject nonuniform blocks without W*H per candidate.
 for(let k=2;k<=16;k++){
  const item=candidate(content,xs,ys,k,w,h)
  if(item)candidates.push(item)
 }
 // Optional exact rectangular screenshot correction. Both axes must be
 // independently supported integer lattices. No approximate or one-axis fit.
 if(includeRectangular){
  for(let kx=2;kx<=16;kx++)for(let ky=2;ky<=16;ky++)if(kx!==ky){
   const item=candidate(content,xs,ys,kx,w,h,ky)
   if(item)candidates.push(item)
  }
 }
 candidates.sort((a,b)=>b.scale*(b.scaleY??b.scale)-a.scale*(a.scaleY??a.scale)||b.scale-a.scale)
 if(!candidates.length)return {...r,result:{...base,status:'abstain',reason:'no-exact-grid'}}
 return {...r,result:{...base,candidates,status:candidates.length===1?'candidate':'ambiguous',
   reason:candidates.length===1?'one-exact-grid':'multiple-exact-grid-scales'}}
}
export function detectNativePixelGrid(image,options){return diagnose(image,options).result}

// Require an explicit reviewed lattice. Recalculate against the supplied
// source; verify every canonical source RGBA pixel is recovered by exact
// nearest-neighbor expansion + transparent padding. No interpolation.
export function unzoomExactPixelGrid(image,chosen){
 check(chosen&&Number.isInteger(chosen.scale)&&Number.isInteger(chosen.phaseX)&&Number.isInteger(chosen.phaseY),
  'Choose a reviewed exact grid scale and X/Y phases')
 check(chosen.scaleY===undefined||(Number.isInteger(chosen.scaleY)&&chosen.scaleY!==chosen.scale),
  'Rectangular recovery requires a different explicit Y scale')
 const {pixels,result}=diagnose(image,{includeRectangular:chosen.scaleY!==undefined})
 const c=result.candidates.find(v=>v.scale===chosen.scale&&v.scaleY===chosen.scaleY&&v.phaseX===chosen.phaseX&&v.phaseY===chosen.phaseY)
 check(c,'Chosen pixel grid is no longer an exact supported candidate')
 const {w,h}=image,{scale:k,crop,nativeWidth,nativeHeight}=c
 const ky=c.scaleY??k
 const native=bitmap(nativeWidth,nativeHeight)
 for(let y=0;y<nativeHeight;y++)for(let x=0;x<nativeWidth;x++){
  const source=(crop.y+y*ky)*w+crop.x+x*k
  native.data.writeUInt32BE(pixels[source],(y*nativeWidth+x)*4)
 }
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
  const inCrop=x>=crop.x&&x<crop.x+crop.width&&y>=crop.y&&y<crop.y+crop.height
  const reconstructed=inCrop?native.data.readUInt32BE((Math.floor((y-crop.y)/ky)*nativeWidth+Math.floor((x-crop.x)/k))*4):0
  check(reconstructed===pixels[y*w+x],'Exact RGBA reconstruction failed; no unzoom output')
 }
 return {image:native,candidate:c,evidence:result.evidence,sourceWidth:w,sourceHeight:h,canonicalReconstructionExact:true}
}

