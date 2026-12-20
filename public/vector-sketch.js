import { t } from './i18n.js'

const ns='http://www.w3.org/2000/svg'
const position=([x,y])=>x+' '+y
const node=(name,attrs)=>{
  const el=document.createElementNS(ns,name)
  for(const [key,value] of Object.entries(attrs))el.setAttribute(key,value)
  return el
}

// Integer canvas points from the UI. Refuse zero-area outlines and repeated closing vertices.
export function contourPath(points) {
  if(points.length<3) return null
  const [[x0,y0],[x1,y1]]=points
  if(!points.slice(2).some(([x,y])=>(x1-x0)*(y-y0)!==(y1-y0)*(x-x0)))return null
  return 'M'+points.map(position).join(' L')+' Z'
}

export function openVectorSketch({asset,fg,background,dialog,esc,save}) {
  const {width,height}=asset
  const label=key=>esc(t(key))
  const bt=(key,name)=>'<button type="button" data-sketch="'+key+'">'+label(name)+'</button>'
  const fill=/^#[a-f0-9]{6}$/i.test(fg)?fg:'#479588'
  const size=Math.min(500/width,460/height,12)
  let points=[], paths=[], cursor=[Math.floor(width/2),Math.floor(height/2)], busy=false
  dialog('Draw vector shape','pen-tool',
    '<p id="sketch-help">'+label('Click to place corners. Click the first point to close the shape, or use Close shape. Use arrow keys and Enter on the canvas to place points by keyboard.')+'</p>'+
    '<div class="row"><label>'+label('Next shape color')+' <input name="sketchFill" type="color" value="'+fill+'"></label>'+
      bt('close','Close shape')+bt('undo','Undo point or shape')+bt('discard','Discard unfinished shape')+'</div>'+
    '<div class="vector-sketch-board" style="--sketch-width:'+Math.round(width*size)+'px"><svg id="vector-sketch-canvas" tabindex="0" role="group" '+
    'aria-label="'+label('Vector drawing canvas')+'" aria-describedby="sketch-help" viewBox="0 0 '+width+' '+height+'">'+
    '<image href="'+esc(background)+'" width="'+width+'" height="'+height+'" image-rendering="pixelated" pointer-events="none"/>'+
    '<g id="vector-sketch-shapes" pointer-events="none"></g></svg></div>'+
    '<p id="sketch-status" role="status" class="muted"></p>',
    'Save vector layer',async ()=>{
      if(busy||!paths.length||points.length)return false
      busy=true
      render()
      try { await save(paths) }
      finally { busy=false; if(form.isConnected)render() }
    },true)
  const form=document.querySelector('#dialog-title').closest('form')
  const svg=form.querySelector('#vector-sketch-canvas')
  const artwork=form.querySelector('#vector-sketch-shapes')
  const color=form.elements.sketchFill
  const status=form.querySelector('#sketch-status')
  const actions=Object.fromEntries([...form.querySelectorAll('[data-sketch]')].map(el=>[el.dataset.sketch,el]))
  // Keep point handles a usable physical size across differently sized canvases.
  const handle=Math.max(.35,3.5/size)
  const same=(p,q)=>p[0]===q[0]&&p[1]===q[1]
  function render() {
    artwork.replaceChildren(...paths.map(p=>node('path',{d:p.d,fill:p.fill})))
    if(points.length){
      const d=contourPath(points)
      if(d)artwork.append(node('path',{d,fill:color.value,opacity:'.55'}))
      artwork.append(node('polyline',{points:points.map(p=>p.join(',')).join(' '),fill:'none',stroke:'#fff',
        'stroke-width':'1.5','vector-effect':'non-scaling-stroke'}))
      for(const [i,[x,y]] of points.entries())artwork.append(node('circle',{cx:x,cy:y,r:i===0?handle:handle*.65,
        fill:i===0?'#ffe090':'#fff',stroke:'#191623','stroke-width':'1','vector-effect':'non-scaling-stroke'}))
    }
    artwork.append(node('circle',{cx:cursor[0],cy:cursor[1],r:handle,fill:'none',stroke:'#f8e29c',
      class:'vector-sketch-cursor','stroke-width':'1.5','vector-effect':'non-scaling-stroke'}))
    actions.close.disabled=busy||!contourPath(points)||paths.length>=48
    actions.undo.disabled=busy||!points.length&&!paths.length
    actions.discard.disabled=busy||!points.length
    color.disabled=busy
    form.querySelector('.actions .primary').disabled=busy||!paths.length||!!points.length
    status.textContent=t('{shapes} closed · {points} points in current shape',{shapes:paths.length,points:points.length})
  }
  function closeShape(){
    const d=contourPath(points)
    if(busy||!d||paths.length>=48)return
    paths.push({d,fill:color.value,stroke:'none'})
    points=[]
    render()
  }
  function add(point,close=false) {
    if(busy||paths.length>=48)return
    cursor=point
    if(close&&points.length>=3&&contourPath(points))return closeShape()
    if(points.length>=64||points.some(p=>same(p,point)))return
    points.push(point)
    render()
  }
  const clamp=(value,max)=>Math.max(0,Math.min(max,Math.round(value)))
  svg.addEventListener('click',e=>{
    const transform=svg.getScreenCTM()
    if(!transform)return
    const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(transform.inverse())
    if(p.x<0||p.y<0||p.x>width||p.y>height)return
    const point=[clamp(p.x,width),clamp(p.y,height)]
    const first=points[0]
    add(point,first&&Math.hypot(p.x-first[0],p.y-first[1])<=Math.max(.55,handle))
  })
  svg.addEventListener('keydown',e=>{
    const delta={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]
    if(delta) {
      e.preventDefault()
      cursor=[clamp(cursor[0]+delta[0],width),clamp(cursor[1]+delta[1],height)]
      render()
    } else if(e.key==='Enter'||e.key===' ') {
      e.preventDefault()
      add(cursor,points[0]&&same(cursor,points[0]))
    } else if(e.key==='Backspace'){
      e.preventDefault()
      if(!busy){ points.pop(); render() }
    }
  })
  actions.close.addEventListener('click',closeShape)
  actions.undo.addEventListener('click',()=>{if(points.length)points.pop();else paths.pop();render()})
  actions.discard.addEventListener('click',()=>{points=[];render()})
  color.addEventListener('input',render)
  render()
  svg.focus()
}
