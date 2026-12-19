import { t } from './i18n.js'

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
function transformPoints(p,[a,b,c,d,e,f],vx,vy,scale) {
  const out=[]
  for(let i=0;i<p.length;i+=2) {
    out.push(round((a*p[i]+c*p[i+1]+e-vx)*scale),round((b*p[i]+d*p[i+1]+f-vy)*scale))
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
      if(w<=0||h<=0||pn('rx')||pn('ry'))fail()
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
  const limits=new Set(['title','desc','metadata','namedview'])
  const palette=(el,base)=> {
    const no=['transform-origin','transform-box','filter','clip-path','mask','class','display','visibility','opacity','fill-opacity','stroke-opacity','stroke-dasharray','marker-start','marker-mid','marker-end','vector-effect']
    if(no.some(attr=>el.hasAttribute(attr))||[...el.attributes].some(a =>
       /^on/i.test(a.name)||a.localName==='href'))fail()
    const raw=el.getAttribute('style')||''
    const paint={...base}
    if(raw) {
      for(const pair of raw.split(';').map(s=>s.trim()).filter(Boolean)) {
        const [key,v,...extra]=pair.split(':').map(s=>s.trim())
        if(extra.length||!v||!['fill','stroke','stroke-width','stroke-linejoin','stroke-linecap','fill-rule'].includes(key))fail()
        if(key==='fill'||key==='stroke'||key==='fill-rule')paint[key]=v
      }
    }
    for(const k of ['fill','stroke','fill-rule'])if(el.hasAttribute(k))paint[k]=el.getAttribute(k)
    if(Object.values(paint).some(v=>/url\(|var\(|currentcolor|inherit/i.test(v))||!['nonzero','evenodd'].includes(paint['fill-rule']))fail()
    return paint
  }
  const base=palette(root,{fill:'#000000',stroke:'none','fill-rule':'nonzero'})
  const rootMatrix=affine(root.getAttribute('transform'))
  let next=0
  const layers=[]
  function walk(el,paths,appearance,depth,outer) {
    if(depth>8)fail()
    if(limits.has(el.localName))return
    if(el.namespaceURI!==SVG)fail()
    const matrix=matrixProduct(outer,affine(el.getAttribute('transform')))
    const paint=palette(el,appearance)
    if(el.localName==='g') {
      for(const child of el.children)walk(child,paths,paint,depth+1,matrix)
    } else {
      const d=pathFor(el)
      const role=mapRole(paint.fill,paint.stroke,el.localName)
      if(!role)return
      const segments=pathSegments(d)
      if(!segments.length||next>=96||paths.length>=48)fail()
      const normalized=segments.map(({k,p})=>k+(p.length?' '+transformPoints(p,matrix,vx,vy,scale).join(' '):'')).join(' ')
      if(normalized.length>2048)fail()
      paths.push({id:'svg-shape-'+(++next),role,d:normalized,...(paint['fill-rule']==='evenodd'?{fillRule:'evenodd'}:{})})
    }
  }
  let loose
  for(const child of root.children) {
    if(limits.has(child.localName))continue
    if(child.localName==='g') {
      loose=undefined
      const title=[...child.children].find(x=>x.localName==='title')?.textContent
      const name=(child.getAttribute('inkscape:label')||title||child.id||('Group '+(layers.length+1))).trim().slice(0,96)
      const row={name:name||'Group',paths:[]}
      walk(child,row.paths,base,1,rootMatrix)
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
