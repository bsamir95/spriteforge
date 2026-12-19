import { t } from './i18n.js'
import { glyphs, kerning } from './style-lettering.js'

const SVG='http://www.w3.org/2000/svg'
const n='[-+]?(?:\\d+\\.?\\d*|\\.\\d+)(?:[eE][-+]?\\d+)?'
const scanner=new RegExp('[a-zA-Z]|'+n,'g')
const values=text=>{
  const tokens=String(text??'').trim().split(/[\s,]+/).filter(Boolean)
  return tokens.map(v=>scalar(v))
}
function fail(message='This SVG uses features not supported by linked styles.') { throw Error(t(message)) }
function scalar(v) {
  if(!new RegExp('^(?:'+n+')(?:px)?$').test(String(v)) || !Number.isFinite(parseFloat(v))) fail()
  return parseFloat(v)
}
const round=v=>{
  if(!Number.isFinite(v)||Math.abs(v)>2048) fail('SVG points exceed the supported canvas range.')
  return Math.round(v*100)/100
}

const identity=[1,0,0,1,0,0]
function matrixProduct(left,right) {
  const [a,b,c,d,e,f]=left, [g,h,i,j,k,l]=right
  const result=[a*g+c*h,b*g+d*h,a*i+c*j,b*i+d*j,a*k+c*l+e,b*k+d*l+f]
  if(result.some(v=>!Number.isFinite(v)||Math.abs(v)>1e12))fail('SVG transform exceeds the supported range.')
  return result
}
function affine(text) {
  if(text==null)return identity
  if(text.length>2048)fail()
  const fn=/([a-z]+)\s*\(([^()]*)\)/gi, number=new RegExp(n,'g')
  let result=identity, index=0, count=0
  for(const match of text.matchAll(fn)) {
    const gap=text.slice(index,match.index)
    if(!/^\s*(?:,\s*)?$/.test(gap)||(!count&&gap.includes(','))||++count>24)fail()
    const body=match[2], tokens=body.match(number)??[]
    // SVG transform lists permit spaces or a comma between arguments.
    if (body.replace(number,'#').match(/^\s*#(?:(?:\s+,?\s*|,\s*)#)*\s*$/)===null)fail()
    const v=tokens.map(Number)
    if(v.some(x=>!Number.isFinite(x)))fail()
    const [x,y=0,z=0]=v
    let next
    switch(match[1]) {
      case 'matrix': if(v.length===6)next=v;break
      case 'translate': if(v.length===1||v.length===2)next=[1,0,0,1,x,y];break
      case 'scale': if(v.length===1||v.length===2)next=[x,0,0,v[1]??x,0,0];break
      case 'rotate': {
        if(v.length!==1&&v.length!==3)break
        const a=(x%360)*Math.PI/180, c=Math.cos(a),sn=Math.sin(a)
        next=[c,sn,-sn,c,y-c*y+sn*z,z-sn*y-c*z]
        break
      }
      case 'skewX': case 'skewY': {
        if(v.length!==1)break
        const k=Math.tan((x%180)*Math.PI/180)
        next=match[1]==='skewX'?[1,0,k,1,0,0]:[1,k,0,1,0,0]
        break
      }
    }
    if(!next||next[0]*next[3]===next[1]*next[2])fail('Unsupported or singular SVG transform.')
    result=matrixProduct(result,next)
    index=match.index+match[0].length
  }
  if(!count||text.slice(index).trim())fail('Unsupported SVG transform.')
  return result
}
function transformPoints(p,[a,b,c,d,e,f],vx,vy,scale,precision=2) {
  const fixed=precision===2?round:v=>{
    if(!Number.isFinite(v)||Math.abs(v)>2048)fail('SVG points exceed the supported canvas range.')
    return Number(v.toFixed(precision))
  }
  const out=[]
  for(let i=0;i<p.length;i+=2) {
    out.push(fixed((a*p[i]+c*p[i+1]+e-vx)*scale),fixed((b*p[i]+d*p[i+1]+f-vy)*scale))
  }
  return out
}

// SVG endpoint parameterization, then split the center arc into pieces no
// larger than a quarter-turn. Tangent-matched cubics approximate each piece.
function arcSegments(x,y,[rX,rY,angle,large,sweep,u,v]) {
  if(x===u&&y===v)return []
  let rx=Math.abs(rX),ry=Math.abs(rY)
  if(!rx||!ry)return [{k:'L',p:[u,v]}]
  const theta=(angle%360)*Math.PI/180,c=Math.cos(theta),sn=Math.sin(theta)
  const dx=(x-u)/2,dy=(y-v)/2
  const px=c*dx+sn*dy,py=-sn*dx+c*dy
  const expand=Math.hypot(px/rx,py/ry)
  if(!Number.isFinite(expand))fail()
  if(expand>1){rx*=expand;ry*=expand}
  const qx=px/rx,qy=py/ry,g=qx*qx+qy*qy
  if(!g||!Number.isFinite(g))fail()
  const factor=(large===sweep?-1:1)*Math.sqrt(Math.max(0,(1-g)/g))
  const cxp=rx*qy*factor,cyp=-ry*qx*factor
  const cx=c*cxp-sn*cyp+(x+u)/2,cy=sn*cxp+c*cyp+(y+v)/2
  const a=Math.atan2((py-cyp)/ry,(px-cxp)/rx)
  const b=Math.atan2((-py-cyp)/ry,(-px-cxp)/rx)
  let delta=b-a
  if(!sweep&&delta>0)delta-=2*Math.PI
  if(sweep&&delta<0)delta+=2*Math.PI
  const parts=Math.max(1,Math.ceil(Math.abs(delta)/(Math.PI/2))), step=delta/parts
  const at=(du,dv)=>[cx+c*rx*du-sn*ry*dv,cy+sn*rx*du+c*ry*dv]
  const out=[]
  for(let i=0;i<parts;i++) {
    const start=a+i*step,end=start+step,m=4/3*Math.tan(step/4)
    const ca=Math.cos(start),sa=Math.sin(start),cb=Math.cos(end),sb=Math.sin(end)
    out.push({k:'C',p:[...at(ca-m*sa,sa+m*ca),...at(cb+m*sb,sb-m*cb),...(i===parts-1?[u,v]:at(cb,sb))]})
  }
  return out
}

function pathSegments(d) {
  const items=d.match(scanner)??[]
  if(items.length>525||d.replace(scanner,'').replace(/[\s,]/g,'')!=='') fail()
  const args={M:2,L:2,H:1,V:1,C:6,S:4,Q:4,T:2,A:7,Z:0}
  const result=[]
  let cmd,x=0,y=0,sx=0,sy=0,prev=null,last=null
  for(let i=0;i<items.length;) {
    if(/^[a-z]$/i.test(items[i]))cmd=items[i++]
    if(!cmd)fail()
    const c=cmd.toUpperCase(), relative=cmd!==c, count=args[c]
    if(count===undefined||(!result.length&&c!=='M')) fail()
    const points=[]
    for(let j=0;j<count;j++) {
      let token=items[i]
      if(c==='A'&&(j===3||j===4)) {
        if(!token||!['0','1'].includes(token[0]))fail('Invalid SVG arc flag.')
        if(token.length>1)items[i]=token.slice(1)
        else i++
        token=token[0]
      } else i++
      const v=Number(token)
      if(!Number.isFinite(v))fail()
      points.push(v)
    }
    const to=(a,b)=>[a+(relative?x:0),b+(relative?y:0)]
    const emit=(k,p)=>{ prev={k,p}; result.push(prev); if(k!=='Z')[x,y]=p.slice(-2) }
    if(c==='Z') { emit(c,[]); x=sx; y=sy; cmd=undefined }
    else if(c==='M') { emit(c,to(...points)); sx=x;sy=y;cmd=relative?'l':'L' }
    else if(c==='H') emit('L',[points[0]+(relative?x:0),y])
    else if(c==='V') emit('L',[x,points[0]+(relative?y:0)])
    else if(c==='A') {
      const end=to(points[5],points[6])
      for(const {k,p} of arcSegments(x,y,[...points.slice(0,5),...end]))emit(k,p)
    }
    else if(c==='S') {
      const start=(last==='C'||last==='S')?[2*x-prev.p[2],2*y-prev.p[3]]:[x,y]
      emit('C',[...start,...to(points[0],points[1]),...to(points[2],points[3])])
    } else if(c==='T') {
      const start=(last==='Q'||last==='T')?[2*x-prev.p[0],2*y-prev.p[1]]:[x,y]
      emit('Q',[...start,...to(...points)])
    } else {
      const out=[]
      for(let k=0;k<points.length;k+=2)out.push(...to(points[k],points[k+1]))
      emit(c,out)
    }
    last=c
    if(result.length>160)fail('SVG path has too many segments.')
  }
  return result
}

function pathFor(el) {
  const pn=(k,d=0)=>el.hasAttribute(k)?scalar(el.getAttribute(k)):d
  switch(el.localName) {
    case 'path': return el.getAttribute('d')||''
    case 'line': return `M ${pn('x1')} ${pn('y1')} L ${pn('x2')} ${pn('y2')}`
    case 'rect': {
      const x=pn('x'),y=pn('y'),w=pn('width'),h=pn('height')
      const rx=Math.min(w/2,pn('rx',pn('ry'))),ry=Math.min(h/2,pn('ry',pn('rx')))
      if(w<=0||h<=0||rx<0||ry<0)fail()
      if(rx&&ry)return `M ${x+rx} ${y} H ${x+w-rx} A ${rx} ${ry} 0 0 1 ${x+w} ${y+ry} V ${y+h-ry} A ${rx} ${ry} 0 0 1 ${x+w-rx} ${y+h} H ${x+rx} A ${rx} ${ry} 0 0 1 ${x} ${y+h-ry} V ${y+ry} A ${rx} ${ry} 0 0 1 ${x+rx} ${y} Z`
      return `M ${x} ${y} L ${x+w} ${y} L ${x+w} ${y+h} L ${x} ${y+h} Z`
    }
    case 'ellipse':
    case 'circle': {
      const cx=pn('cx'),cy=pn('cy'),rx=pn('rx',pn('r')),ry=pn('ry',pn('r'))
      if(rx<=0||ry<=0)fail()
      const dx=rx*.5522847498,dy=ry*.5522847498
      return `M ${cx+rx} ${cy} C ${cx+rx} ${cy+dy} ${cx+dx} ${cy+ry} ${cx} ${cy+ry} C ${cx-dx} ${cy+ry} ${cx-rx} ${cy+dy} ${cx-rx} ${cy} C ${cx-rx} ${cy-dy} ${cx-dx} ${cy-ry} ${cx} ${cy-ry} C ${cx+dx} ${cy-ry} ${cx+rx} ${cy-dy} ${cx+rx} ${cy} Z`
    }
    case 'polygon':
    case 'polyline': {
      const p=values(el.getAttribute('points'))
      if(p.length<4||p.length%2)fail()
      return 'M '+p.slice(0,2).join(' ')+p.slice(2).map((v,i)=>i%2?' '+v:' L '+v).join('')+(el.localName==='polygon'?' Z':'')
    }
    default: return fail()
  }
}
function mapRole(fill,stroke,tag) {
  if(tag==='line'||tag==='polyline'||fill==='none')return stroke&&stroke!=='none'?'ink':null
  const m=fill.match(/^#([\da-f]{3}|[\da-f]{6})$/i)
  if(!m)return 'base'
  const h=m[1].length===3?[...m[1]].map(c=>c+c).join(''):m[1]
  const [r,g,b]=h.match(/../g).map(v=>parseInt(v,16))
  const value=(r+g+b)/3
  return value>205?'light':value<80?'shade':(g>r*1.12&&g>b*1.07)?'foliage':(b>r*1.16)?'glass':'base'
}

const gradientRef=/^url\(\s*#([a-zA-Z_][\w.-]{0,63})\s*\)$/
const gradientError=()=>fail('SVG uses an unsupported gradient. Use a local linear or radial fill with hex-color stops.')
const ratio=text=>{
  const m=new RegExp('^('+n+')(%)?$').exec(String(text).trim())
  if(!m||!Number.isFinite(Number(m[1])))gradientError()
  return Number(m[1])/(m[2]?100:1)
}
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v))
const effectTags=['clipPath','mask','filter']
function readGradients(root) {
  const all=new Map(), ready=new Map()
  const kinds=['linearGradient','radialGradient']
  const localAttr=(a)=>a.namespaceURI==='http://www.w3.org/2000/xmlns/'||
    (a.localName==='href'&&a.namespaceURI==='http://www.w3.org/1999/xlink')
  for(const defs of root.children){
    if(defs.namespaceURI!==SVG||defs.localName!=='defs')continue
    if([...defs.attributes].some(a=>!localAttr(a)))fail()
    for(const el of defs.children){
      if(el.namespaceURI!==SVG)fail()
      if(effectTags.includes(el.localName))continue
      if(!kinds.includes(el.localName))fail()
      if(!/^[a-zA-Z_][\w.-]{0,63}$/.test(el.id)||all.has(el.id)||all.size>=32)gradientError()
      all.set(el.id,el)
    }
  }
  const read=(id,chain=[])=>{
    if(ready.has(id))return ready.get(id)
    if(!all.has(id)||chain.length>=8||chain.includes(id))gradientError()
    const el=all.get(id), linear=el.localName==='linearGradient'
    const keys=linear?['x1','y1','x2','y2']:['cx','cy','r','fx','fy']
    const permitted=['id','href','gradientUnits','gradientTransform','spreadMethod',...keys]
    if([...el.attributes].some(a=>!(a.namespaceURI===null&&permitted.includes(a.name))&&!localAttr(a)))gradientError()
    const href=el.getAttribute('href')??el.getAttributeNS('http://www.w3.org/1999/xlink','href')
    let parent
    if(href!==null){
      if(!/^#[a-zA-Z_][\w.-]{0,63}$/.test(href)||all.get(href.slice(1))?.localName!==el.localName)gradientError()
      parent=read(href.slice(1),[...chain,id])
    }
    const units=el.getAttribute('gradientUnits')??parent?.units??'objectBoundingBox'
    if(!['objectBoundingBox','userSpaceOnUse'].includes(units)||
      (el.getAttribute('spreadMethod')??'pad')!=='pad')gradientError()
    const attrs={...parent?.attrs}
    for(const key of keys)if(el.hasAttribute(key)){
      const raw=el.getAttribute(key).trim()
      attrs[key]=raw.endsWith('px')?String(scalar(raw)):raw
      ratio(attrs[key])
    }
    const transform=el.hasAttribute('gradientTransform')?affine(el.getAttribute('gradientTransform')):parent?.transform
    const stops=[]
    for(const stop of el.children){
      if(stop.namespaceURI!==SVG||stop.localName!=='stop'||stop.children.length||stops.length>=12||
        [...stop.attributes].some(a=>a.namespaceURI!==null||!['offset','stop-color','stop-opacity','style'].includes(a.name)))gradientError()
      const inline={}
      for(const pair of (stop.getAttribute('style')??'').split(';').map(v=>v.trim()).filter(Boolean)){
        const [k,v,...extra]=pair.split(':').map(v=>v.trim())
        if(extra.length||!v||!['stop-color','stop-opacity'].includes(k))gradientError()
        inline[k]=v
      }
      const color=inline['stop-color']??stop.getAttribute('stop-color')??'#000'
      if(!/^#(?:[a-f\d]{3}|[a-f\d]{6})$/i.test(color))gradientError()
      const opacity=clamp(ratio(inline['stop-opacity']??stop.getAttribute('stop-opacity')??'1'),0,1)
      const offset=Math.max(stops.at(-1)?.offset??0,clamp(ratio(stop.getAttribute('offset')??'0'),0,1))
      stops.push({role:mapRole(color,'none','path'),offset,opacity})
    }
    if(!stops.length&&parent)stops.push(...parent.stops)
    if(stops.length===1)stops.push({...stops[0],offset:1})
    if(!stops.length)gradientError()
    const value={kind:linear?'linear':'radial',units,attrs,stops,transform}
    ready.set(id,value)
    return value
  }
  for(const id of all.keys())read(id)
  return ready
}

// Bounds of the actual curves, not their control polygons. This makes
// transformed paint follow the original silhouette rather than the editor grid.
function curveBounds(segments) {
  let [x,y]=segments[0].p, startX=x, startY=y
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity
  const include=(px,py)=>{left=Math.min(left,px);top=Math.min(top,py);right=Math.max(right,px);bottom=Math.max(bottom,py)}
  for(const {k,p} of segments){
    if(k==='Z'){x=startX;y=startY;continue} // Both edge endpoints were included.
    if(k==='M'){startX=p[0];startY=p[1]}
    const end=p.slice(-2)
    if(k!=='M'){
      include(x,y)
      include(...end)
      if(k==='Q'||k==='C'){
        const roots=[]
        for(let axis=0;axis<2;axis++){
          const start=axis?y:x, one=p[axis], two=p[axis+2], finish=end[axis]
          if(k==='Q'){
            const d=start-2*one+finish
            if(d)roots.push((start-one)/d)
          }else{
            const a=-start+3*one-3*two+finish,b=2*(start-2*one+two),c=one-start
            if(Math.abs(a)<1e-12){if(b)roots.push(-c/b)}
            else {
              const v=b*b-4*a*c
              if(v>=0)roots.push((-b+Math.sqrt(v))/(2*a),(-b-Math.sqrt(v))/(2*a))
            }
          }
        }
        for(const t of roots)if(t>0&&t<1){
          const u=1-t
          if(k==='Q')include(u*u*x+2*u*t*p[0]+t*t*end[0],u*u*y+2*u*t*p[1]+t*t*end[1])
          else include(u**3*x+3*u*u*t*p[0]+3*u*t*t*p[2]+t**3*end[0],
            u**3*y+3*u*u*t*p[1]+3*u*t*t*p[3]+t**3*end[1])
        }
      }
    }
    ;[x,y]=end
  }
  const w=right-left,h=bottom-top
  if(!Number.isFinite(w+h)||w<=1e-8||h<=1e-8)gradientError()
  return [left,top,w,h]
}
function attachGradient(raw,segments,normalized,matrix,[vx,vy,vw,vh],scale){
  const {kind,units,attrs,stops}=raw
  const isUser=units==='userSpaceOnUse',basis=Math.max(vw,vh)
  const position=(value,axis)=>{
    const v=ratio(value)
    if(!isUser)return v
    const origin=axis==='x'?vx:axis==='y'?vy:0
    const span=axis==='x'?vw:axis==='y'?vh:Math.hypot(vw,vh)/Math.SQRT2
    return (value.endsWith('%')?v*span:v-origin)/basis
  }
  const cx=attrs.cx??'50%',cy=attrs.cy??'50%'
  const coords=kind==='linear'?
    [position(attrs.x1??'0%','x'),position(attrs.y1??'0%','y'),position(attrs.x2??'100%','x'),position(attrs.y2??'0%','y')]:
    [position(cx,'x'),position(cy,'y'),position(attrs.r??'50%','r'),position(attrs.fx??cx,'x'),position(attrs.fy??cy,'y')]
  if(coords.some(x=>Math.abs(x)>8)||(kind==='radial'&&coords[2]<=0))gradientError()
  let transform=raw.transform
  if(isUser||matrix[0]<=0||matrix[3]<=0||Math.abs(matrix[1])>1e-10||Math.abs(matrix[2])>1e-10){
    const [x,y,w,h]=curveBounds(normalized)
    const original=()=>{
      const [sx,sy,sw,sh]=curveBounds(segments)
      return [sw,0,0,sh,sx,sy]
    }
    const paintMap=isUser?
      matrixProduct(transform??identity,[basis,0,0,basis,vx,vy]):
      matrixProduct(original(),transform??identity)
    const canvas=matrixProduct([scale,0,0,scale,-vx*scale,-vy*scale],matrix)
    transform=matrixProduct([1/w,0,0,1/h,-x/w,-y/h],matrixProduct(canvas,paintMap))
  }
  if(transform&&(transform.some(v=>Math.abs(v)>32)||Math.abs(transform[0]*transform[3]-transform[1]*transform[2])<=1e-10))gradientError()
  return {kind,coords,stops,...(transform?{transform}:{})}
}

function readEffects(root,box,scale){
  const defs=new Map(), ids=new Set()
  const unsupported=()=>fail('SVG clip, mask or filter uses a feature this importer does not support.')
  for(const group of root.children)if(group.namespaceURI===SVG&&group.localName==='defs'){
    for(const el of group.children){
      if(!/^[a-zA-Z_][\w.-]{0,63}$/.test(el.id)||ids.has(el.id)||ids.size>=48)unsupported()
      ids.add(el.id)
      if(effectTags.includes(el.localName))defs.set(el.id,el)
    }
  }
  const [vx,vy]=box
  const attrs=(el,names)=>{if([...el.attributes].some(a=>a.namespaceURI!==null||!names.includes(a.name)))unsupported()}
  const colorOf=value=>{
    const v=value.toLowerCase().trim()
    if(v==='white')return '#ffffff'
    if(v==='black')return '#000000'
    if(/^#[a-f\d]{3}$/.test(v))return '#'+[...v.slice(1)].map(c=>c+c).join('')
    if(/^#[a-f\d]{6}$/.test(v))return v
    return unsupported()
  }
  const effectBox=el=>{
    const box=['x','y','width','height'].map((k,i)=>el.hasAttribute(k)?ratio(el.getAttribute(k)):[-.1,-.1,1.2,1.2][i])
    if(box.slice(0,2).some(n=>Math.abs(n)>4)||box.slice(2).some(n=>n<=0||n>8))unsupported()
    return box
  }
  const region=(el,matrix)=>{
    const isMask=el.localName==='mask'
    attrs(el,isMask?['id','maskContentUnits','maskUnits','mask-type','x','y','width','height']:['id','clipPathUnits','transform','clip-rule'])
    const units=el.getAttribute(isMask?'maskContentUnits':'clipPathUnits')??'userSpaceOnUse'
    const mode=el.getAttribute('mask-type')??'luminance'
    if(!['userSpaceOnUse','objectBoundingBox'].includes(units)||!['alpha','luminance'].includes(mode))unsupported()
    if(isMask&&(el.getAttribute('maskUnits')??'objectBoundingBox')!=='objectBoundingBox')unsupported()
    const relative=units==='objectBoundingBox'
    const parent=matrixProduct(relative?identity:matrix,affine(el.getAttribute('transform')))
    const paths=[]
    const walk=(node,outer,base,depth)=>{
      if(depth>4||node.namespaceURI!==SVG)unsupported()
      const geometry=['x','y','width','height','rx','ry','cx','cy','r','d','points']
      const paints=isMask?['fill','fill-opacity','opacity','fill-rule']:['clip-rule']
      attrs(node,['id','transform',...paints,...(node.localName==='g'?[]:geometry)])
      const transform=matrixProduct(outer,affine(node.getAttribute('transform')))
      const rule=node.getAttribute(isMask?'fill-rule':'clip-rule')??base.rule
      const color=colorOf(node.getAttribute('fill')??base.color)
      const opacity=base.opacity*clamp(ratio(node.getAttribute('opacity')??'1'),0,1)
      const fillOpacity=node.hasAttribute('fill-opacity')?clamp(ratio(node.getAttribute('fill-opacity')),0,1):base.fillOpacity
      if(!['nonzero','evenodd'].includes(rule))unsupported()
      if(node.localName==='g'){
        if(node.hasAttribute('opacity'))unsupported() // Group opacity is composited after its children.
        for(const child of node.children)walk(child,transform,{rule,color,opacity,fillOpacity},depth+1)
        return
      }
      if(!['path','rect','circle','ellipse','polygon'].includes(node.localName)||node.children.length||paths.length>=8)unsupported()
      const d=pathSegments(pathFor(node)).map(({k,p})=>k+(p.length?' '+transformPoints(p,transform,relative?0:vx,relative?0:vy,relative?1:scale,relative?5:2).join(' '):'')).join(' ')
      if(!d||d.length>2048)unsupported()
      paths.push({d,...(rule==='evenodd'?{rule}:{}),...(isMask?{color,opacity:opacity*fillOpacity}:{})})
    }
    const rule=el.getAttribute('clip-rule')??'nonzero'
    for(const child of el.children)walk(child,parent,{rule,color:'#000000',opacity:1,fillOpacity:1},1)
    if(!paths.length)unsupported()
    return {units,paths,...(isMask?{mode,region:effectBox(el)}:{})}
  }
  return (el,matrix)=>{
    const data={}
    const table=[['clip-path','clipPath','clip'],['mask','mask','mask'],['filter','filter','blur']]
    for(const [attr,tag,key] of table){
      const value=el.getAttribute(attr)
      if(value===null||value==='none')continue
      const id=gradientRef.exec(value)?.[1],definition=defs.get(id)
      if(!definition||definition.localName!==tag)unsupported()
      if(tag!=='filter'){data[key]=region(definition,matrix);continue}
      attrs(definition,['id','x','y','width','height','filterUnits','primitiveUnits'])
      if((definition.getAttribute('filterUnits')??'objectBoundingBox')!=='objectBoundingBox'||
        (definition.getAttribute('primitiveUnits')??'userSpaceOnUse')!=='userSpaceOnUse')unsupported()
      const [primitive]=definition.children,sx=Math.hypot(matrix[0],matrix[1]),sy=Math.hypot(matrix[2],matrix[3])
      if(definition.children.length!==1||!['feGaussianBlur','feDropShadow'].includes(primitive.localName)||
        primitive.namespaceURI!==SVG||primitive.children.length||
        Math.abs(sx-sy)>1e-8||Math.abs(matrix[0]*matrix[2]+matrix[1]*matrix[3])>1e-8)unsupported()
      const shadow=primitive.localName==='feDropShadow'
      attrs(primitive,shadow?['stdDeviation','in','dx','dy','flood-color','flood-opacity']:['stdDeviation','in'])
      if((primitive.getAttribute('in')??'SourceGraphic')!=='SourceGraphic')unsupported()
      const deviation=values(primitive.getAttribute('stdDeviation')??(shadow?'2':'0'))
      const px=(deviation[0]??0)*sx*scale
      if((deviation.length!==1&&(deviation.length!==2||deviation[1]!==deviation[0]))||px<0||px>16)unsupported()
      if(shadow){
        const x=scalar(primitive.getAttribute('dx')??'2'),y=scalar(primitive.getAttribute('dy')??'2')
        const dx=scale*(matrix[0]*x+matrix[2]*y),dy=scale*(matrix[1]*x+matrix[3]*y)
        const color=colorOf(primitive.getAttribute('flood-color')??'#000000')
        const opacity=clamp(ratio(primitive.getAttribute('flood-opacity')??'1'),0,1)
        if(Math.abs(dx)>64||Math.abs(dy)>64)unsupported()
        data.shadow={dx,dy,softness:px,color,opacity}
      }else if(px)data.blur=px
      if(px||shadow)data.filterRegion=effectBox(definition)
    }
    return Object.keys(data).length?data:undefined
  }
}

function importLettering(el,paint,outer,geometry){
  const unsupported=()=>fail('SVG text supports single-line Inter Regular labels. Convert other text to paths first.')
  const allowed=['id','x','y','font-size','font-family','font-weight','font-style','font-kerning',
    'letter-spacing','text-anchor','fill','fill-rule','stroke','style','transform']
  if([...el.attributes].some(a=>a.namespaceURI!==null||!allowed.includes(a.name))||el.children.length)unsupported()
  const value=el.textContent.replace(/\s+/g,' ').trim()
  if(!value||value.length>28||[...value].some(c=>!Object.hasOwn(glyphs,c)))unsupported()
  if(!/^['"]?Inter['"]?$/i.test(el.getAttribute('font-family')??'')||
    !['400','normal'].includes(el.getAttribute('font-weight')??'400')||
    (el.getAttribute('font-style')??'normal')!=='normal'||paint.stroke!=='none'||gradientRef.test(paint.fill))unsupported()
  const size=scalar(el.getAttribute('font-size')??'16')/2048
  const tracking=scalar(el.getAttribute('letter-spacing')??'0')
  const anchor=el.getAttribute('text-anchor')??'start',kern=el.getAttribute('font-kerning')??'auto'
  if(size<=0||size>2||Math.abs(tracking)>256||!['start','middle','end'].includes(anchor)||!['auto','normal','none'].includes(kern))unsupported()
  const x=scalar(el.getAttribute('x')??'0'), y=scalar(el.getAttribute('y')??'0')
  const items=[]
  let dx=0
  for(let i=0;i<value.length;i++){
    const char=value[i], [advance,outline]=glyphs[char]
    if(i&&kern!=='none')dx+=(kerning[value[i-1]+char]??0)*size
    if(outline)items.push({outline,dx})
    dx+=advance*size+(i+1<value.length?tracking:0)
  }
  const shift=anchor==='middle'?dx/2:anchor==='end'?dx:0
  return items.map(({outline,dx})=>geometry(outline,matrixProduct(outer,[size,0,0,-size,x+dx-shift,y])))
}

export function importStyleSVG(text,{longEdge=64}={}) {
  if(text.length>256000||/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(text))fail()
  const doc=new DOMParser().parseFromString(text,'image/svg+xml')
  const root=doc.documentElement
  if(root.localName!=='svg'||root.namespaceURI!==SVG||doc.querySelector('parsererror'))fail('Choose a valid SVG file.')
  if(!Number.isInteger(longEdge)||longEdge<16||longEdge>512)fail()
  const box=root.hasAttribute('viewBox')?values(root.getAttribute('viewBox')):
    [0,0,scalar(root.getAttribute('width')),scalar(root.getAttribute('height'))]
  if(box.length!==4||box[2]<=0||box[3]<=0)fail()
  const [vx,vy,vw,vh]=box, scale=longEdge/Math.max(vw,vh)
  const width=Math.round(vw*scale), height=Math.round(vh*scale)
  if(width<16||height<16)fail('The scaled SVG must be at least 16 px on both sides.')
  const gradients=readGradients(root)
  const getEffects=readEffects(root,box,scale)
  const limits=new Set(['title','desc','metadata','namedview'])
  const palette=(el,base)=> {
    const no=['transform-origin','transform-box','class','display','visibility','opacity','fill-opacity','stroke-opacity','stroke-dasharray','marker-start','marker-mid','marker-end','vector-effect']
    if(no.some(attr=>el.hasAttribute(attr))||[...el.attributes].some(a =>
       /^on/i.test(a.name)||a.localName==='href'))fail()
    const raw=el.getAttribute('style')||''
    const paint={...base}
    for(const k of ['fill','stroke','fill-rule'])if(el.hasAttribute(k))paint[k]=el.getAttribute(k)
    if(raw) {
      for(const pair of raw.split(';').map(s=>s.trim()).filter(Boolean)) {
        const [key,v,...extra]=pair.split(':').map(s=>s.trim())
        if(extra.length||!v||!['fill','stroke','stroke-width','stroke-linejoin','stroke-linecap','fill-rule'].includes(key))fail()
        if(key==='fill'||key==='stroke'||key==='fill-rule')paint[key]=v
      }
    }
    if(Object.entries(paint).some(([k,v])=>/url\(|var\(|currentcolor|inherit/i.test(v)&&!(k==='fill'&&gradientRef.test(v)))||!['nonzero','evenodd'].includes(paint['fill-rule']))fail()
    return paint
  }
  if(['filter','clip-path','mask'].some(k=>root.hasAttribute(k)))fail()
  const base=palette(root,{fill:'#000000',stroke:'none','fill-rule':'nonzero'})
  const rootMatrix=affine(root.getAttribute('transform'))
  let next=0
  const layers=[]
  function walk(el,paths,appearance,depth,outer,allowGroupEffects=false) {
    if(depth>8)fail()
    if(limits.has(el.localName))return
    if(el.namespaceURI!==SVG)fail()
    const matrix=matrixProduct(outer,affine(el.getAttribute('transform')))
    const paint=palette(el,appearance)
    if(el.localName==='g') {
      if(!allowGroupEffects&&['filter','clip-path','mask'].some(k=>el.hasAttribute(k)))fail()
      for(const child of el.children)walk(child,paths,paint,depth+1,matrix)
    } else {
      if(el.localName==='text'){
        const role=mapRole(paint.fill,'none','path')
        if(!role)return
        const outlines=importLettering(el,paint,matrix,(d,m)=>pathSegments(d).map(({k,p})=>
          k+(p.length?' '+transformPoints(p,m,vx,vy,scale).join(' '):'')).join(' '))
        for(const d of outlines){
          if(d.length>2048||next>=96||paths.length>=48)fail('SVG lettering has too many outlines for one layer.')
          paths.push({id:'svg-shape-'+(++next),role,d,lettering:true})
        }
        return
      }
      const effects=getEffects(el,matrix)
      const d=pathFor(el)
      const ref=gradientRef.exec(paint.fill)?.[1]
      const role=mapRole(paint.fill,paint.stroke,el.localName)
      if(!role&&!ref)return
      const segments=pathSegments(d)
      if(!segments.length||next>=96||paths.length>=48)fail()
      const transformed=segments.map(({k,p})=>({k,p:transformPoints(p,matrix,vx,vy,scale)}))
      let gradient
      if(ref){
        if(!gradients.has(ref)||el.localName==='line'||el.localName==='polyline')gradientError()
        gradient=attachGradient(gradients.get(ref),segments,transformed,matrix,box,scale)
      }
      const normalized=transformed.map(({k,p})=>k+(p.length?' '+p.join(' '):'')).join(' ')
      if(normalized.length>2048)fail()
      paths.push({id:'svg-shape-'+(++next),role,d:normalized,...(effects?{effects}:{}),...(gradient?{gradient}:{}),...(paint['fill-rule']==='evenodd'?{fillRule:'evenodd'}:{})})
    }
  }
  let loose
  for(const child of root.children) {
    if(limits.has(child.localName)||(child.namespaceURI===SVG&&child.localName==='defs'))continue
    if(child.localName==='g') {
      loose=undefined
      const title=[...child.children].find(x=>x.localName==='title')?.textContent
      const name=(child.getAttribute('inkscape:label')||title||child.id||('Group '+(layers.length+1))).trim().slice(0,96)
      const row={name:name||'Group',paths:[]}
      const effects=getEffects(child,matrixProduct(rootMatrix,affine(child.getAttribute('transform'))))
      if(effects)row.effects=effects
      walk(child,row.paths,base,1,rootMatrix,true)
      if(row.paths.length)layers.push(row)
    } else {
      if(!loose) {loose={name:'Shapes '+(layers.length+1),paths:[]};layers.push(loose)}
      walk(child,loose.paths,base,1,rootMatrix)
    }
    if(layers.length>12)fail()
  }
  const present=layers.filter(l=>l.paths.length)
  if(!present.length)fail('No supported visible vector shapes were found.')
  return {width,height,layers:present}
}
