// Portable project's vector blobs are generated SVG documents, not arbitrary
// web documents. Accept the closed, inert SVG subset produced by SpriteForge.
// Never invoke a browser, a network resolver or an XML entity parser here.
import { TextDecoder } from 'node:util'
import { check } from './raster.js'

export const MAX_VECTOR_BYTES = 4_000_000
const maxNodes = 65_536, maxDepth = 64, maxNumber = 1e9
const svgNS = 'http://www.w3.org/2000/svg'
const number = '[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:[eE][+-]?\\d+)?'
const singleNumber = new RegExp('^'+number+'$')
const numberToken = new RegExp(number,'g')
const finite = value => value.length<=64 && singleNumber.test(value) && Number.isFinite(Number(value)) && Math.abs(Number(value)) <= maxNumber
const positive = value => finite(value)&&Number(value)>0
const nonnegative=value=>finite(value)&&Number(value)>=0
const unit=value=>nonnegative(value)&&Number(value)<=1
const numberList=(value,min,max)=>{
  if(value.length>4096)return false
  const tokens=value.match(numberToken)??[]
  return tokens.length>=min&&tokens.length<=max&&tokens.every(finite)&&/^[ ,\t\r\n]*$/.test(value.replace(numberToken,''))
}
const validId=value=>/^[A-Za-z0-9_-]{1,128}$/.test(value)
const rgb=value=>/^#[0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?$/.test(value)
const localRef=value=>/^url\(#[A-Za-z0-9_-]{1,128}\)$/.test(value)
const paint=value=>value==='none'||rgb(value)||localRef(value)
const allowed=(...values)=>value=>values.includes(value)
const units=allowed('objectBoundingBox','userSpaceOnUse')
const fillRule=allowed('nonzero','evenodd')
const linejoin=allowed('round','miter','bevel')
const linecap=allowed('round','butt','square')
const input=validId
function transform(value) {
  if(value.length>4096)return false
  const re=/(matrix|translate|scale|rotate|skewX|skewY)\(([0-9eE+.,\- \t\r\n]+)\)/gy
  let pos=0,n=0
  while(pos<value.length){
    while(pos<value.length&&/[ \t\r\n]/.test(value[pos]))pos++
    if(pos===value.length)break
    re.lastIndex=pos
    const m=re.exec(value)
    if(!m||++n>32)return false
    const limits={matrix:[6,6],translate:[1,2],scale:[1,2],rotate:[1,3],skewX:[1,1],skewY:[1,1]}[m[1]]
    if(!numberList(m[2],...limits)||m[1]==='rotate'&&(m[2].match(numberToken)?.length===2))return false
    pos=re.lastIndex
  }
  return n>0
}
const path=value=>value.length<=32768&&/^[Mm][MmZzLlHhVvCcSsQqTtAa0-9eE., +\-\t\r\n]*$/.test(value)&&
 (value.match(numberToken)??[]).every(finite)
const viewBox=value=>{
  const v=value.match(numberToken)??[]
  return numberList(value,4,4)&&Number(v[2])>0&&Number(v[3])>0
}
const presentation={
  id:validId, fill:paint,stroke:paint,'stroke-width':nonnegative,opacity:unit,'fill-opacity':unit,'stroke-opacity':unit,
  'stroke-linejoin':linejoin,'stroke-linecap':linecap,'fill-rule':fillRule,'clip-rule':fillRule,
}
const position={x:finite,y:finite,width:positive,height:positive}
const gradient={id:validId,gradientTransform:transform,gradientUnits:units}
const attrs={
  svg:{xmlns:value=>value===svgNS,width:v=>positive(v)&&Number(v)<=2048,height:v=>positive(v)&&Number(v)<=2048,viewBox,'stroke-linejoin':linejoin,'stroke-linecap':linecap},
  g:{...presentation,transform,filter:localRef,'clip-path':localRef,mask:localRef},
  path:{...presentation,d:path,transform},
  ellipse:{...presentation,cx:finite,cy:finite,rx:nonnegative,ry:nonnegative,transform},
  rect:{...presentation,...position,rx:nonnegative,ry:nonnegative,transform},
  defs:{},
  linearGradient:{...gradient,x1:finite,y1:finite,x2:finite,y2:finite},
  radialGradient:{...gradient,cx:finite,cy:finite,r:positive,fx:finite,fy:finite},
  stop:{offset:unit,'stop-color':rgb,'stop-opacity':unit},
  pattern:{id:validId,...position,patternUnits:units,patternContentUnits:units,viewBox},
  clipPath:{id:validId,clipPathUnits:units},
  mask:{id:validId,...position,maskUnits:units,maskContentUnits:units,'mask-type':allowed('alpha','luminance')},
  filter:{id:validId,...position,filterUnits:units},
  feGaussianBlur:{in:input,stdDeviation:v=>nonnegative(v)&&Number(v)<=64,result:validId},
  feOffset:{in:input,dx:finite,dy:finite,result:validId},
  feFlood:{'flood-color':rgb,'flood-opacity':unit,result:validId},
  feComposite:{in:input,in2:input,operator:allowed('in'),result:validId},
  feMerge:{},feMergeNode:{in:input},
  title:{},desc:{},
}
const shapes=['g','path','ellipse','rect','title','desc']
const definitionNames=['linearGradient','radialGradient','pattern','clipPath','mask','filter']
const child={
  svg:['defs',...shapes],
  g:shapes,
  defs:definitionNames,
  linearGradient:['stop'],radialGradient:['stop'],
  pattern:['path','rect','ellipse'],clipPath:['path'],mask:['path'],
  filter:['feGaussianBlur','feOffset','feFlood','feComposite','feMerge'],feMerge:['feMergeNode'],
}
const refTargets={
  fill:['linearGradient','radialGradient','pattern'],stroke:['linearGradient','radialGradient','pattern'],
  filter:['filter'],mask:['mask'],'clip-path':['clipPath'],
}
const err='Unsafe or invalid vector SVG blob'
const fail=()=>check(false,err)

export function validateVectorSvg(data,{prefix}={}) {
  if(prefix!==undefined)check(validId(prefix),err)
  check(Buffer.isBuffer(data)&&data.length>0&&data.length<=MAX_VECTOR_BYTES,err)
  let svg
  try { svg=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(data) } catch { fail() }
  // No BOM, declarations, processing instructions, CDATA, comments, DTDs,
  // entity expansion, control characters or malformed surrogate encodings.
  check(!/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f\ufeff]/.test(svg),err)
  const name=/[A-Za-z][A-Za-z0-9-]*/y
  const ws=/[ \t\r\n]+/y
  const attr=/([A-Za-z][A-Za-z0-9-]*)="([^"<&]*)"/y
  const stack=[],ids=new Map(),refs=[],renames=[]
  let i=0,nodes=0,root=false
  while(i<svg.length){
    if(svg[i]!=='<'){
      const next=svg.indexOf('<',i),end=next<0?svg.length:next
      const text=svg.slice(i,end),tag=stack.at(-1)
      if(tag==='title'||tag==='desc')check(!/[&]/.test(text.replace(/&(amp|lt|gt|quot|apos);/g,''))&&!text.includes(']]>'),err)
      else check(/^[ \t\r\n]*$/.test(text),err)
      i=end;continue
    }
    i++
    const close=svg[i]==='/'
    if(close)i++
    name.lastIndex=i
    const matched=name.exec(svg)
    if(!matched)fail()
    const tag=matched[0]
    i=name.lastIndex
    if(close){
      check(stack.at(-1)===tag,err)
      ws.lastIndex=i;if(ws.exec(svg))i=ws.lastIndex
      check(svg[i]==='>',err)
      stack.pop();i++;continue
    }
    check(Object.hasOwn(attrs,tag)&&++nodes<=maxNodes,err)
    const parent=stack.at(-1)
    if(!parent){check(!root&&tag==='svg',err);root=true}
    else check(child[parent]?.includes(tag),err)
    const seen=new Set()
    let selfClosing=false
    for(;;){
      const before=i
      ws.lastIndex=i;if(ws.exec(svg))i=ws.lastIndex
      if(svg[i]==='>'){i++;break}
      if(svg.slice(i,i+2)==='/>'){i+=2;selfClosing=true;break}
      check(i>before,err)
      attr.lastIndex=i
      const a=attr.exec(svg)
      if(!a)fail()
      const [,key,value]=a
      i=attr.lastIndex
      check(Object.hasOwn(attrs[tag],key)&&!seen.has(key)&&attrs[tag][key](value),err)
      seen.add(key)
      if(key==='id'){
        check(!ids.has(value),err);ids.set(value,tag)
        if(prefix)renames.push({at:i-value.length-1,text:prefix})
      }
      if(value.startsWith('url(#')){
        check(Object.hasOwn(refTargets,key)&&!stack.includes('defs'),err)
        refs.push({id:value.slice(5,-1),tags:refTargets[key]})
        if(prefix)renames.push({at:i-value.length-1+5,text:prefix})
      }
    }
    if(tag==='svg')check(seen.has('xmlns')&&seen.has('width')&&seen.has('height')&&seen.has('viewBox'),err)
    if(tag==='path')check(seen.has('d'),err)
    if(definitionNames.includes(tag))check(seen.has('id'),err)
    if(!selfClosing){stack.push(tag);check(stack.length<=maxDepth,err)}
  }
  check(root&&!stack.length&&refs.every(r=>r.tags.includes(ids.get(r.id))),err)
  if(!renames.length)return svg
  // Rename only attributes that were actually parsed and checked. Textual
  // titles containing 'id="' or 'url(#...' remain untouched.
  const fragments=[]
  let from=0
  for(const {at,text} of renames){fragments.push(svg.slice(from,at),text);from=at}
  fragments.push(svg.slice(from))
  return fragments.join('')
}
