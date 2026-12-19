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

function pathSegments(d) {
  const items=d.match(scanner)??[]
  if(items.length>525||d.replace(scanner,'').replace(/[\s,]/g,'')!=='') fail()
  const args={M:2,L:2,H:1,V:1,C:6,S:4,Q:4,T:2,Z:0}
  const result=[]
  let cmd,x=0,y=0,sx=0,sy=0,prev=null
  for(let i=0;i<items.length;) {
    if(/^[a-z]$/i.test(items[i]))cmd=items[i++]
    if(!cmd)fail()
    const c=cmd.toUpperCase(), relative=cmd!==c, count=args[c]
    if(count===undefined||i+count>items.length||(!result.length&&c!=='M')) fail()
    const points=items.slice(i,i+count).map(Number)
    if(points.some(v=>!Number.isFinite(v))) fail()
    i+=count
    const to=(a,b)=>[a+(relative?x:0),b+(relative?y:0)]
    const emit=(k,p)=>{ prev={k,p}; result.push(prev); if(k!=='Z')[x,y]=p.slice(-2) }
    if(c==='Z') { emit(c,[]); x=sx; y=sy; cmd=undefined }
    else if(c==='M') { emit(c,to(...points)); sx=x;sy=y;cmd=relative?'l':'L' }
    else if(c==='H') emit('L',[points[0]+(relative?x:0),y])
    else if(c==='V') emit('L',[x,points[0]+(relative?y:0)])
    else if(c==='S') {
      const start=prev?.k==='C'?[2*x-prev.p[2],2*y-prev.p[3]]:[x,y]
      emit('C',[...start,...to(points[0],points[1]),...to(points[2],points[3])])
    } else if(c==='T') {
      const start=prev?.k==='Q'?[2*x-prev.p[0],2*y-prev.p[1]]:[x,y]
      emit('Q',[...start,...to(...points)])
    } else {
      const out=[]
      for(let k=0;k<points.length;k+=2)out.push(...to(points[k],points[k+1]))
      emit(c,out)
    }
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
    const no=['transform','filter','clip-path','mask','class','display','visibility','opacity']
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
    if(Object.values(paint).some(v=>/url\(|var\(|currentcolor|inherit/i.test(v))||paint['fill-rule']!=='nonzero')fail()
    return paint
  }
  const base=palette(root,{fill:'#000000',stroke:'none','fill-rule':'nonzero'})
  let next=0
  const layers=[]
  function walk(el,paths,appearance,depth) {
    if(depth>8)fail()
    if(limits.has(el.localName))return
    if(el.namespaceURI!==SVG)fail()
    const paint=palette(el,appearance)
    if(el.localName==='g') {
      for(const child of el.children)walk(child,paths,paint,depth+1)
    } else {
      const d=pathFor(el)
      const role=mapRole(paint.fill,paint.stroke,el.localName)
      if(!role)return
      const segments=pathSegments(d)
      if(!segments.length||next>=96||paths.length>=48)fail()
      const normalized=segments.map(({k,p})=>k+(p.length?' '+p.map((v,i)=>round((v-(i%2?vy:vx))*scale)).join(' '):'')).join(' ')
      if(normalized.length>2048)fail()
      paths.push({id:'svg-shape-'+(++next),role,d:normalized})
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
      walk(child,row.paths,base,1)
      if(row.paths.length)layers.push(row)
    } else {
      if(!loose) {loose={name:'Shapes '+(layers.length+1),paths:[]};layers.push(loose)}
      walk(child,loose.paths,base,1)
    }
    if(layers.length>12)fail()
  }
  const present=layers.filter(l=>l.paths.length)
  if(!present.length)fail('No supported visible vector shapes were found.')
  return {width,height,layers:present}
}
