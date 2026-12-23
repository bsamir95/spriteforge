import {check} from './raster.js'

const luma=(data,i)=>.2126*data[i*4]+.7152*data[i*4+1]+.0722*data[i*4+2]
const neighbors4=[[-1,0],[1,0],[0,-1],[0,1]]
const neighbors8=[...neighbors4,[-1,-1],[-1,1],[1,-1],[1,1]]
const isBlank=(source,i)=>i<0||(!source.raw.data[i*4+3]&&!source.others.data[i*4+3]&&!source.before.data[i*4+3]&&!source.protection?.data[i*4+3])
function eligible(source,i){
 const at=i*4,{raw,before,others,protection}=source
 return !protection?.data[at+3]&&!others.data[at+3]&&raw.data[at+3]===255&&
  raw.data.readUInt32BE(at)===before.data.readUInt32BE(at)&&before.data.readUInt32BE(at)!==others.data.readUInt32BE(at)
}
function colorDistance(data,i,j){
 return Math.max(...[0,1,2].map(c=>Math.abs(data[i*4+c]-data[j*4+c])))
}

// Deterministic authored-mask diagnostics: all pair counts, bounded native
// row runs, and first pixel in row-major order. Never modify either mask.
export function assertDistinctReferenceMasks(parts,w,h){
 const pairs=[],covered=new Uint8Array(w*h)
 for(let a=0;a<parts.length;a++)for(let b=a+1;b<parts.length;b++){
  const A=parts[a],B=parts[b],runs=[]
  let count=0,first=null,x0=w,y0=h,x1=-1,y1=-1,runCount=0
  for(let y=0;y<h;y++){
   let start=-1
   for(let x=0;x<=w;x++){
    const i=y*w+x,overlap=x<w&&A.image.data[i*4+3]&&B.image.data[i*4+3]
    if(overlap){
     covered[i]=1;count++
     if(!first)first=[x,y]
     x0=Math.min(x0,x);y0=Math.min(y0,y);x1=Math.max(x1,x);y1=Math.max(y1,y)
     if(start<0)start=x
    }else if(start>=0){
     runCount++
     if(runs.length<6)runs.push({y,x:start,width:x-start})
     start=-1
    }
   }
  }
  if(count)pairs.push({parts:[A.name,B.name],count,first,bounds:{x:x0,y:y0,width:x1-x0+1,height:y1-y0+1},runs,omittedRuns:runCount-runs.length})
 }
 if(pairs.length){
  const uniquePixels=covered.reduce((sum,v)=>sum+v,0)
  check(false,'Selected part regions overlap: '+JSON.stringify({uniquePixels,pairs})+'. Resolve by explicitly subtracting from one part, then review again.')
 }
}

// Conservative native-grid boundary assistance, not learned segmentation.
// Each addition must be justified by the ORIGINAL reviewed masks, never a
// previous addition. Competing adjacent owners, protected pixels and explicit
// subtraction masks are barriers; uncertain pixels stay in the residual layer.
export function refineReferenceContours(source,parts,excluded){
 const {w,h,raw}=source,owner=new Int16Array(w*h).fill(-1)
 const stats={addedPixels:0,abstainedPixels:0,contestedPixels:0,unsafePixels:0,excludedPixels:0,
  parts:parts.map(p=>({name:p.name,addedPixels:0}))}
 for(const [partIndex,p] of parts.entries())for(let i=0;i<owner.length;i++)if(p.image.data[i*4+3]){
  check(owner[i]<0,'Selected part regions overlap')
  owner[i]=partIndex
 }
 const proposed=[]
 let remaining=0
 const at=(x,y)=>x>=0&&x<w&&y>=0&&y<h?y*w+x:-1
 for(let i=0;i<owner.length;i++){
  if(owner[i]>=0)continue
  if(raw.data[i*4+3])remaining++
  const x=i%w,y=Math.floor(i/w)
  const around8=neighbors8.map(([dx,dy])=>at(x+dx,y+dy))
  const around4=around8.slice(0,4)
  const adjacent=around4.filter(j=>j>=0&&owner[j]>=0)
  if(!adjacent.length||isBlank(source,i))continue
  if(excluded[i]){stats.excludedPixels++;continue}
  if(!eligible(source,i)){stats.unsafePixels++;continue}
  const seeds=around8.filter(j=>j>=0&&owner[j]>=0),labels=new Set(seeds.map(j=>owner[j]))
  if(labels.size!==1){stats.contestedPixels++;continue}
  const label=owner[adjacent[0]],key=raw.data.readUInt32BE(i*4)
  const same=seeds.filter(j=>raw.data.readUInt32BE(j*4)===key).length
  // Exact swatch support across several seed pixels can continue a partially
  // captured local contour or a strongly enclosed gap. A straight interior
  // shared-color boundary with one neighbor stays unassigned.
  const exposed=around4.some(j=>isBlank(source,j))
  const continuation=seeds.length>=3&&same>=2&&(exposed||adjacent.length>=3)
  // A darker outline can be recovered at the true external silhouette even
  // if its color was absent from the seed. An unassigned, differently colored
  // interior neighbor makes it ambiguous; do not bridge that junction.
  const inward=seeds.reduce((n,j)=>n+luma(raw.data,j),0)/seeds.length
  const delta=inward-luma(raw.data,i)
  const foreign=around4.some(j=>j>=0&&owner[j]<0&&raw.data[j*4+3]&&colorDistance(raw.data,i,j)>28)
  const contour=exposed&&seeds.length>=3&&delta>=9&&delta<=110&&!foreign
  if(continuation||contour)proposed.push([i,label])
  else stats.abstainedPixels++
 }
 // A previously valid extraction cannot consume its last residual pixel
 // solely because the optional enhancement was enabled.
 if(proposed.length>=remaining&&proposed.length){
  stats.abstainedPixels+=proposed.length;return stats
 }
 for(const [i,label] of proposed){
  const at=i*4
  parts[label].image.data.writeUInt32BE(0xffffffff,at)
  stats.addedPixels++;stats.parts[label].addedPixels++
 }
 return stats
}
