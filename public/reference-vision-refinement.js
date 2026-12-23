// Native pixel-edge geometry; the core is authoritative for masks/protection.
export function nativeEdgePoint(clientX,clientY,rect,width,height){
  if(!rect||rect.width<=0||rect.height<=0)throw Error('The correction canvas is not visible.')
  const edge=(value,start,size,max)=>Math.max(0,Math.min(max,Math.round((value-start)*max/size)))
  return [edge(clientX,rect.left,rect.width,width),edge(clientY,rect.top,rect.height,height)]
}
export function draftGeometry(op,shape,points,width,height){
  if(!['add','subtract'].includes(op)||!['rect','polygon'].includes(shape))throw Error('Choose a valid correction tool.')
  if(!Array.isArray(points)||points.some(p=>!Array.isArray(p)||p.length!==2||!p.every(Number.isInteger)||p[0]<0||p[0]>width||p[1]<0||p[1]>height))
    throw Error('Correction points must be inside the native canvas.')
  if(shape==='rect'){
    if(points.length!==2)throw Error('Choose two rectangle corners.')
    const [[a,b],[c,d]]=points
    if(a===c||b===d)throw Error('The rectangle needs a non-zero width and height.')
    return {op,shape,x:Math.min(a,c),y:Math.min(b,d),width:Math.abs(c-a),height:Math.abs(d-b)}
  }
  if(points.length<3||points.length>32)throw Error('Use 3–32 distinct polygon vertices.')
  if(new Set(points.map(p=>p.join(','))).size!==points.length)throw Error('Use 3–32 distinct polygon vertices.')
  const area=points.reduce((n,[x,y],i)=>{const [u,v]=points[(i+1)%points.length];return n+x*v-y*u},0)
  if(!area)throw Error('The polygon needs a non-zero area.')
  return {op,shape,points:structuredClone(points)}
}
export function createVisionDraft(parts){
  const original=structuredClone(parts),history=[]
  let draft=structuredClone(parts)
  return {
    get parts(){return structuredClone(draft)},
    get undoCount(){return history.length},
    append(index,geometry){
      const part=draft[index]
      if(!part||typeof part!=='object'||Array.isArray(part)||!Number.isInteger(index))throw Error('Choose a proposed part first.')
      if(part.geometry!==undefined&&!Array.isArray(part.geometry))throw Error('Repair invalid proposal geometry before adding a correction.')
      if((part.geometry?.length??0)>=16)throw Error('This part has reached 16 geometry operations. Undo or simplify the original proposal.')
      history.push(structuredClone(draft))
      part.geometry=[...(part.geometry??[]),structuredClone(geometry)]
    },
    undo(){if(history.length)draft=history.pop()},
    reset(){draft=structuredClone(original);history.length=0},
  }
}

export function createVisionRefinement({t,changed,report,allowInput,preview}){
  const el=(tag,key)=>{const n=document.createElement(tag);if(key!==undefined)n.textContent=t(key);return n}
  const button=(key,fn)=>{const n=el('button',key);n.type='button';n.style.minHeight='44px';n.addEventListener('click',()=>{if(allowInput())fn()});return n}
  const label=(key,node)=>{const n=el('label',key);n.className='control';n.append(node);node.style.minHeight='44px';return n}
  const row=(...nodes)=>{const n=el('div');n.className='row';n.style.cssText='gap:8px;flex-wrap:wrap;margin:8px 0';n.append(...nodes);return n}
  const controls=el('section'),canvas=el('canvas'),scroll=el('div'),summary=el('p'),part=el('select'),op=el('select'),shape=el('select'),zoom=el('select'),x=el('input'),y=el('input'),grid=el('input')
  controls.hidden=true;summary.setAttribute('aria-live','polite')
  scroll.style.cssText='max-width:100%;max-height:360px;overflow:auto;background:#45414c'
  canvas.style.cssText='display:block;image-rendering:pixelated;max-width:none;touch-action:none;cursor:crosshair'
  canvas.setAttribute('aria-label',t('Part correction canvas'));canvas.setAttribute('role','img')
  const surface=el('div'),gridOverlay=el('div')
  surface.style.cssText='position:relative;width:fit-content;max-width:none'
  gridOverlay.setAttribute('aria-hidden','true');gridOverlay.style.cssText='position:absolute;inset:0;pointer-events:none;opacity:.16'
  grid.type='checkbox';grid.checked=true
  const gridLabel=el('label','Show pixel grid');gridLabel.className='toggle';gridLabel.prepend(grid)
  surface.append(canvas,gridOverlay);scroll.append(surface)
  op.append(new Option(t('Add to preview'),'add'),new Option(t('Remove from preview'),'subtract'))
  shape.append(new Option(t('Rectangle correction'),'rect'),new Option(t('Polygon correction'),'polygon'))
  for(const factor of [1,2,4,8])zoom.append(new Option(factor+'×',factor))
  zoom.value='4'
  for(const n of [x,y])Object.assign(n,{type:'number',required:true,min:0,step:1})
  x.style.width=y.style.width='90px'
  let draft=null,packet=null,source=null,validated=null,selected=0,points=[],drag=null
  const actual=()=>draft?.parts[selected]
  const resetPoints=()=>{points=[];drag=null}
  function redraw(){
    if(!packet||!source||!draft)return
    const {width:w,height:h}=packet
    canvas.width=w;canvas.height=h
    const factor=Number(zoom.value)
    canvas.style.width=(w*factor)+'px';canvas.style.height=(h*factor)+'px'
    gridOverlay.hidden=!grid.checked||factor<4
    gridOverlay.style.backgroundImage='linear-gradient(to right,#e8eef7 1px,transparent 1px),linear-gradient(to bottom,#e8eef7 1px,transparent 1px)'
    gridOverlay.style.backgroundSize=factor+'px '+factor+'px'
    const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false
    const box=packet.layout.source
    ctx.drawImage(source,box.x,box.y,box.width,box.height,0,0,w,h)
    // This mask is extracted solely from the core's actual isolated part PNG
    // cell, never guessed from local draft geometry.
    const cell=validated?.layout?.cells?.find(v=>v.kind==='part'&&v.name===actual()?.name)
    if(cell){
      const mask=el('canvas');mask.width=w;mask.height=h
      const m=mask.getContext('2d');m.imageSmoothingEnabled=false
      m.drawImage(validated.image,cell.x,cell.y,cell.width,cell.height,0,0,w,h)
      const rgba=m.getImageData(0,0,w,h)
      for(let at=0;at<rgba.data.length;at+=4){
        const visible=rgba.data[at+3]>0
        rgba.data[at]=70;rgba.data[at+1]=230;rgba.data[at+2]=171;rgba.data[at+3]=visible?112:0
      }
      m.putImageData(rgba,0,0);ctx.drawImage(mask,0,0)
    }
    // Ghost is only the unfinished shape; it is not an accepted mask.
    const p=drag?[drag.start,drag.end]:points
    ctx.strokeStyle=op.value==='add'?'#9affba':'#ff7187';ctx.fillStyle=op.value==='add'?'rgba(70,230,170,.35)':'rgba(255,65,95,.35)'
    ctx.lineWidth=1/Number(zoom.value)
    if(p.length){
      ctx.beginPath()
      if(shape.value==='rect'&&p.length>=2){
        const [[ax,ay],[bx,by]]=p;ctx.rect(ax,ay,bx-ax,by-ay);ctx.fill()
      }else{
        ctx.moveTo(...p[0]);for(const point of p.slice(1))ctx.lineTo(...point)
        if(p.length>=3){ctx.closePath();ctx.fill()}else if(p.length===1)ctx.rect(p[0][0]-.25,p[0][1]-.25,.5,.5)
      }
      ctx.stroke()
    }
    const count=actual()?.geometry?.length??0
    summary.textContent=t('{count}/16 geometry operations · {drafts} visual corrections',{count,drafts:draft.undoCount})
    summary.append(' '+t(cell?'Green marks are the latest validated part.':'No current validated highlight. Preview the corrected proposal.'))
    undo.disabled=reset.disabled=!draft.undoCount
    commit.disabled=shape.value==='rect'?points.length!==2:points.length<3
    clear.disabled=!points.length
  }
  const mutate=()=>{validated=null;resetPoints();redraw();changed()}
  function submit(p){
    if(!draft||!packet)return
    try{draft.append(selected,draftGeometry(op.value,shape.value,p,packet.width,packet.height));mutate()}
    catch(e){report(t(e.message));resetPoints();redraw()}
  }
  const commit=button('Add correction to draft',()=>submit(points))
  const undo=button('Undo last visual correction',()=>{draft?.undo();mutate()})
  const reset=button('Reset visual corrections',()=>{draft?.reset();mutate()})
  const clear=button('Clear unfinished correction',()=>{resetPoints();redraw()})
  const place=button('Place correction vertex',()=>{
    if(!x.reportValidity()||!y.reportValidity()||drag)return
    const point=[x.valueAsNumber,y.valueAsNumber]
    if(points.some(p=>p[0]===point[0]&&p[1]===point[1]))return report(t('Use distinct correction vertices.'))
    if(shape.value==='rect'&&points.length===2||points.length===32)resetPoints()
    points.push(point);redraw()
  })
  for(const n of [x,y])n.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();place.click()}})
  for(const n of [op,shape])n.addEventListener('change',()=>{resetPoints();redraw()})
  part.addEventListener('change',()=>{selected=Number(part.value);resetPoints();redraw()})
  zoom.addEventListener('change',redraw);grid.addEventListener('change',redraw)
  const point=e=>nativeEdgePoint(e.clientX,e.clientY,canvas.getBoundingClientRect(),packet.width,packet.height)
  canvas.addEventListener('pointerdown',e=>{
    if(!allowInput()||!draft||e.button!==0||drag)return
    const p=point(e)
    if(shape.value==='polygon'){
      if(points.length>=32)return report(t('Use 3–32 distinct polygon vertices.'))
      if(points.some(v=>v[0]===p[0]&&v[1]===p[1]))return report(t('Use distinct correction vertices.'))
      points.push(p);redraw();e.preventDefault();return
    }
    points=[];drag={id:e.pointerId,start:p,end:p};canvas.setPointerCapture(e.pointerId);redraw();e.preventDefault()
  })
  canvas.addEventListener('pointermove',e=>{if(drag?.id===e.pointerId){drag.end=point(e);redraw()}})
  canvas.addEventListener('pointerup',e=>{if(drag?.id===e.pointerId){points=[drag.start,point(e)];drag=null;redraw()}})
  for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{if(drag?.id===e.pointerId){resetPoints();redraw()}})
  controls.append(el('h3','Correct part boundaries'),el('p','Choose a part. Drag a rectangle or click polygon vertices on the native grid, then add the correction to the draft. Use the keyboard coordinates for exact pixel edges. Preview again before saving.'),
    row(label('Part to correct',part),label('Correction operation',op),label('Correction shape',shape),label('Correction zoom',zoom),gridLabel),scroll,
    row(label('Correction X · px',x),label('Correction Y · px',y),place,clear,commit),row(undo,reset,button('Preview corrected proposal',preview)),summary)
  return {
    controls,
    get parts(){return draft?.parts},
    get started(){return Boolean(drag||points.length)},
    load(parts,p,img){
      draft=createVisionDraft(parts);packet=p;source=img;validated=null;selected=0;resetPoints()
      part.replaceChildren()
      for(const [i,v] of parts.entries())part.append(new Option(String(v?.name??i+1),i))
      x.max=p.width;y.max=p.height;x.value=y.value='';controls.hidden=false;redraw()
    },
    clear(){draft=null;packet=null;source=null;validated=null;resetPoints();controls.hidden=true},
    invalidateHighlight(){validated=null;redraw()},
    setReviewed(image,layout){validated={image,layout};redraw()},
  }
}
