const same=([x,y],[u,v])=>x===u&&y===v
const straight=([ax,ay],[bx,by],[cx,cy])=>(bx-ax)*(cy-by)===(by-ay)*(cx-bx)&&
  (bx-ax)*(cx-bx)+(by-ay)*(cy-by)>0
function clean(points){
  const path=[]
  for(const point of points){
    if(path.length&&same(path.at(-1),point))continue
    while(path.length>=2&&straight(path.at(-2),path.at(-1),point))path.pop()
    path.push(point)
  }
  if(path.length>2&&same(path[0],path.at(-1)))path.pop()
  return path
}

export function createPreviewCorrections({asset,image,t,preview,status,allowInput,isBrush=()=>false}){
  const el=(tag,text)=>{
    const node=document.createElement(tag)
    if(text!==undefined)node.textContent=t(text)
    return node
  }
  const controls=el('section'),actions=el('div'),keyboard=el('details'),commands=el('div')
  const guide=el('div'),inside=el('p'),count=el('p')
  count.setAttribute('aria-live','polite')
  actions.className=commands.className='row'
  actions.style.cssText=commands.style.cssText='gap:8px;flex-wrap:wrap;margin:8px 0'
  controls.style.cssText='margin:12px 0'
  const keySummary=el('summary','Place correction vertices with keyboard')
  keyboard.append(keySummary)
  guide.style.cssText='position:relative;width:fit-content;max-width:100%'
  image.replaceWith(guide);guide.append(image)
  const svg=tag=>document.createElementNS('http://www.w3.org/2000/svg',tag)
  const drawing=svg('svg'),path=svg('polygon'),stroke=svg('polyline')
  drawing.setAttribute('viewBox',`0 0 ${asset.width} ${asset.height}`)
  drawing.setAttribute('aria-hidden','true')
  drawing.style.cssText='position:absolute;inset:0;width:100%;height:100%;pointer-events:none'
  path.setAttribute('vector-effect','non-scaling-stroke')
  path.setAttribute('stroke-width','1.5')
  drawing.append(path,stroke);guide.append(drawing)
  const number=(name,max)=>{
    const input=el('input'),label=el('label',name)
    label.className='control';label.append(input)
    Object.assign(input,{type:'number',required:true,min:0,max,step:1})
    return {input,label}
  }
  const x=number('Correction X · px',asset.width),y=number('Correction Y · px',asset.height)
  const button=(label,fn)=>{
    const node=el('button',label);node.type='button'
    node.addEventListener('click',()=>{if(allowInput())fn()})
    return node
  }
  let mode,enabled=false,operations=[],points=[],drag=null
  function draw(){
    const active=mode&&(drag?.points??points)
    const brush=isBrush()
    path.setAttribute('points',active&&!brush?active.map(p=>p.join(',')).join(' '):'')
    const line=brush&&active?.length?(active.length===1?[...active,[active[0][0]+.01,active[0][1]]]:active):[]
    stroke.setAttribute('points',line.map(([x,y])=>[x+.5,y+.5].join(',')).join(' '))
    stroke.setAttribute('fill','none')
    stroke.setAttribute('stroke-width','1')
    stroke.setAttribute('stroke-linecap','square')
    place.textContent=t(brush?'Paint one correction pixel':'Add correction vertex')
    keySummary.textContent=t(brush?'Paint correction pixels with keyboard':'Place correction vertices with keyboard')
    for(const [field,limit] of [[x,asset.width],[y,asset.height]])field.input.max=limit-(brush?1:0)
    boundaryUndo.hidden=applyVertices.hidden=brush
    const color=mode==='add'?'#69edaf':'#ff788c'
    path.setAttribute('stroke',color);stroke.setAttribute('stroke',color)
    path.setAttribute('fill',color)
    path.setAttribute('fill-opacity','.3')
    guide.style.touchAction=mode?'none':''
    guide.style.cursor=mode?'crosshair':''
    controls.hidden=!enabled
    keyboard.hidden=!mode
    for(const [node,value] of [[add,'add'],[subtract,'subtract']]){
      node.setAttribute('aria-pressed',String(mode===value))
      node.disabled=operations.length>=8&&mode!==value
    }
    undo.disabled=reset.disabled=!operations.length
    boundaryUndo.disabled=!points.length
    applyVertices.disabled=points.length<3
    count.textContent=t('{count} of 8 draft corrections',{count:operations.length})
    inside.textContent=t(brush&&mode?'Paint a 1 px stroke on the highlighted image. Only confirming updates the selection.':mode?'Drag around the area on the highlighted image. The draft closes when you release.':
      'Refine the preview without saving. Only confirming updates the canvas selection.')
  }
  function setMode(value){
    if(drag) return
    mode=mode===value?null:value
    points=[]
    draw()
  }
  function submit(raw){
    const brush=isBrush()
    const vertices=brush?raw.filter((point,i)=>!i||!same(raw[i-1],point)):clean(raw)
    if(brush){
      if(vertices.length>64){status(t('Use at most 64 points per brush stroke.'));draw();return}
      if(!vertices.length||operations.length>=8)return
      operations.push({mode,points:vertices})
      points=[];if(operations.length>=8)mode=null
      draw();preview();return
    }
    const [first,second]=vertices
    if(!second||!vertices.slice(2).some(([x,y])=>(second[0]-first[0])*(y-first[1])!==(second[1]-first[1])*(x-first[0]))){
      status(t('Trace an area with at least three non-collinear points.'))
      draw();return
    }
    if(vertices.length>64){status(t('Simplify this correction to at most 64 points.'));draw();return}
    if(operations.length>=8)return
    operations.push({mode,points:vertices})
    // Keep the chosen tool active for successive corrections.
    points=[];if(operations.length>=8)mode=null
    draw();preview()
  }
  const add=button('Add to preview',()=>setMode('add'))
  const subtract=button('Remove from preview',()=>setMode('subtract'))
  const undo=button('Undo last draft',()=>{
    if(drag)return
    operations.pop();points=[];draw();preview()
  })
  const reset=button('Clear draft corrections',()=>{
    if(drag)return
    operations=[];points=[];draw();preview()
  })
  const place=button('Add correction vertex',()=>{
    if(drag||!x.input.reportValidity()||!y.input.reportValidity())return
    const point=[x.input.valueAsNumber,y.input.valueAsNumber]
    if(isBrush()){submit([point]);return}
    if(points.length>=64){status(t('Simplify this correction to at most 64 points.'));return}
    if(!points.length||!same(points.at(-1),point))points.push(point)
    draw()
  })
  const boundaryUndo=button('Remove last correction vertex',()=>{points.pop();draw()})
  const applyVertices=button('Preview this correction',()=>submit(points))
  for(const node of [x.input,y.input])node.addEventListener('keydown',e=>{
    if(e.key==='Enter'){e.preventDefault();place.click()}
  })
  actions.append(add,subtract,undo,reset)
  commands.append(place,boundaryUndo,applyVertices)
  keyboard.append(x.label,y.label,commands)
  controls.append(inside,actions,count,keyboard)
  const position=e=>{
    const r=image.getBoundingClientRect()
    const coord=(v,start,size,max)=>isBrush()?Math.max(0,Math.min(max-1,Math.floor((v-start)/size*max))):Math.max(0,Math.min(max,Math.round((v-start)/size*max)))
    return [coord(e.clientX,r.left,r.width,asset.width),coord(e.clientY,r.top,r.height,asset.height)]
  }
  guide.addEventListener('pointerdown',e=>{
    if(!allowInput()||!mode||drag||e.button!==0||e.target!==image)return
    points=[]
    guide.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,points:[position(e)]}
    e.preventDefault();draw()
  })
  guide.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return
    const point=position(e)
    if(!same(drag.points.at(-1),point))drag.points.push(point)
    draw()
  })
  guide.addEventListener('pointerup',e=>{
    if(drag?.id!==e.pointerId)return
    const vertices=[...drag.points,position(e)]
    drag=null
    submit(vertices)
  })
  const abort=e=>{if(drag?.id===e.pointerId){drag=null;draw()}}
  guide.addEventListener('pointercancel',abort)
  guide.addEventListener('lostpointercapture',abort)
  image.draggable=false
  draw()
  return {
    controls,
    get operations(){return structuredClone(operations)},
    get started(){return Boolean(drag||points.length)},
    enable(value=true){enabled=value;draw()},
    clear(){enabled=false;operations=[];points=[];drag=null;mode=null;draw()},
  }
}
