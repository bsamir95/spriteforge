import {t as translate} from './i18n.js'

// Actual paths are rasterized exclusively by draw.native_path_preview/apply.
// The SVG overlay is only a coordinate guide for clicking/editing vertices.
export function supportsNativePath(a,l){
 return Boolean(a&&l&&a.width<=256&&a.height<=256&&a.frames?.length===1&&!a.approved&&!a.skeleton&&!a.rigs?.length&&!a.directionSet&&!a.styleFamily&&!a.tileset&&!a.grid&&!a.sceneStage&&!l.vector&&!l.hasMask&&!l.attachment&&!l.locked&&l.visible&&l.opacity===1&&l.blend==='normal'&&!Object.keys(a.frames[0].overrides?.[l.id]??{}).length&&!l.x&&!l.y)
}
export function supportsEditableNativeContour(a){
 return Boolean(a&&a.width<=256&&a.height<=256&&a.frames?.length===1&&!a.approved&&!a.skeleton&&!a.rigs?.length&&!a.directionSet&&!a.styleFamily&&!a.tileset&&!a.grid&&!a.sceneStage&&!a.atlasId&&!a.layers.some(l=>l.vector||l.attachment))
}
export function openNativePath({asset,layer,api,change,getVersion,sameProject,foreground,t=translate}){
 const el=(tag,label)=>{const n=document.createElement(tag);if(label!==undefined)n.textContent=t(label);return n}
 const button=(label,fn)=>{const n=el('button',label);n.type='button';n.onclick=fn;return n}
 const field=(label,node)=>{const n=el('label',label);n.className='control';node.setAttribute('aria-label',t(label));n.append(node);return n}
 const num=(v,min,max)=>Object.assign(el('input'),{type:'number',value:v,min,max,step:1,required:true})
 const toggle=(label,input)=>{const n=el('label');n.className='toggle';n.append(input,document.createTextNode(t(label)));return n}
 const group=(...nodes)=>{const n=el('div');n.className='modular-fields';n.append(...nodes);return n}
 const check=v=>Object.assign(el('input'),{type:'checkbox',checked:v})
 const dialog=el('dialog'),work=el('section'),status=el('p'),source=el('div'),sourceView=el('div'),sourceImage=el('img'),vertices=el('div'),pictures=el('div')
 dialog.className='modular-dialog native-path-dialog';dialog.setAttribute('aria-label',t('Native polygon and path'))
 work.className='modular-work';status.setAttribute('role','status');status.className='modular-status';pictures.className='modular-pictures'
 source.className='native-path-viewport';sourceView.className='native-path-source';sourceImage.alt=t('Native source preview')
 const guides=document.createElementNS('http://www.w3.org/2000/svg','svg');guides.setAttribute('viewBox','0 0 '+asset.width+' '+asset.height);guides.setAttribute('aria-hidden','true')
 sourceView.append(sourceImage,guides);source.append(sourceView)
 const zoom=el('select');zoom.append(...[1,2,4,8].map(n=>new Option(n+'×',String(n))));zoom.value=String(asset.width<=64&&asset.height<=64?4:asset.width<=128&&asset.height<=128?2:1)
 const fillEnabled=check(true),strokeEnabled=check(false),fill=Object.assign(el('input'),{type:'color',value:foreground}),stroke=Object.assign(el('input'),{type:'color',value:foreground}),startWidth=num(1,1,32),endWidth=num(1,1,32)
 const contourList=el('select'),closed=check(true),vertexX=num(0,0,asset.width-1),vertexY=num(0,0,asset.height-1)
 const mode=el('select'),pointMode=el('select'),contourName=Object.assign(el('input'),{type:'text',value:layer?.hasNativeContour?layer.name:t('Native contour'),maxLength:96})
 mode.append(...(supportsNativePath(asset,layer)?[new Option(t('Paint current raster layer'),'paint')]:[]),new Option(t('Create editable contour layer'),'create'))
 pointMode.append(new Option(t('Add vertices'),'add'),new Option(t('Move vertices and control points'),'move'))
 mode.value=supportsNativePath(asset,layer)?'paint':'create'
 const modeInfo=el('p');modeInfo.className='muted';const nameField=field('Contour layer name',contourName)
 const contours=[{points:[],segments:[],closed:true}];let active=0,approved=null,busy=false,dragPoint=null;const initialVersion=getVersion()
 function updateMode(){
   nameField.hidden=mode.value==='paint'
   apply.textContent=t(mode.value==='paint'?'Apply native path':mode.value==='edit'?'Update editable contour':'Create editable contour layer')
   modeInfo.textContent=t(mode.value==='paint'?'Applying paints the existing raster layer in one Undo. Guide vertices and handles are not saved as editable vector paths.':mode.value==='edit'?'Re-render the saved native contour layer from its editable control points. Other layers are unchanged.':'Create a separate native contour layer whose vertices and curves can be reopened later. Existing raster artwork is unchanged.')
   clear()
 }
 function loadRecipe(recipe){
   if(!recipe)return
   contours.splice(0,contours.length,...recipe.contours.map(c=>({points:[structuredClone(c.start),...c.segments.map(s=>structuredClone(s.to))],segments:[{kind:'line'},...c.segments.map(s=>{const {to,...q}=structuredClone(s);return q})],closed:c.closed})))
   fillEnabled.checked=Boolean(recipe.fill);if(recipe.fill)fill.value=recipe.fill
   strokeEnabled.checked=Boolean(recipe.stroke);if(recipe.stroke){stroke.value=recipe.stroke.color;startWidth.value=recipe.stroke.startWidth;endWidth.value=recipe.stroke.endWidth}
   active=0;sync();clear()
 }
 const clear=()=>{approved=null;apply.disabled=true;pictures.replaceChildren();status.textContent=''}
 const verify=()=>{if(!sameProject()||getVersion()!==initialVersion)throw Error(t('Project changed; reopen native path.'))}
 const safe=async fn=>{if(busy)return;busy=true;work.inert=true;try{await fn()}catch(e){clear();status.textContent=t(e.message??String(e))}finally{busy=false;work.inert=false}}
 function svg(tag,attrs){const e=document.createElementNS('http://www.w3.org/2000/svg',tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v));return e}
 function refreshGuides(){
   const k=Number(zoom.value);sourceView.style.width=asset.width*k+'px';sourceView.style.height=asset.height*k+'px'
   guides.replaceChildren()
   contours.forEach((c,i)=>{
     const coord=([x,y])=>(x+.5)+','+(y+.5)
     if(c.points.length>=2){
       let d='M'+coord(c.points[0])
       for(let j=1;j<c.points.length;j++){const q=c.segments[j]??{kind:'line'},to=coord(c.points[j]);d+=q.kind==='quadratic'?' Q'+coord(q.control)+' '+to:q.kind==='cubic'?' C'+coord(q.control1)+' '+coord(q.control2)+' '+to:' L'+to}
       if(c.closed&&c.points.length>=3)d+=' Z'
       guides.append(svg('path',{d,fill:'none',stroke:i===active?'#f1cd63':'#b99eff','stroke-width':.5,'stroke-dasharray':i===active?'':'1 1'}))
     }
     if(i===active&&pointMode.value==='move')for(let j=1;j<c.segments.length;j++){
       const q=c.segments[j],handles=[q?.control,q?.control1,q?.control2].filter(Boolean);if(!handles.length)continue
       guides.append(svg('polyline',{points:[c.points[j-1],...handles,c.points[j]].map(coord).join(' '),fill:'none',stroke:'#92ccff','stroke-width':.35,'stroke-dasharray':'1 1'}))
     }
     const size=i===active&&pointMode.value==='move'?Math.max(1.4,5/k):1
     for(const [x,y] of c.points)guides.append(svg('rect',{x:x+.5-size/2,y:y+.5-size/2,width:size,height:size,fill:i===active?'#f1cd63':'#b99eff',stroke:'#25222d','stroke-width':.2}))
     if(i===active)for(const q of c.segments.slice(1))for(const p of [q?.control,q?.control1,q?.control2].filter(Boolean))guides.append(svg('circle',{cx:p[0]+.5,cy:p[1]+.5,r:pointMode.value==='move'?Math.max(.85,3/k):.45,fill:'#bbdfff',stroke:'#25222d','stroke-width':.15}))
   })
 }
 function sync(){
   contourList.replaceChildren(...contours.map((c,i)=>new Option(t('Contour {index}',{index:i+1}),String(i))));contourList.value=String(active);closed.checked=contours[active].closed;removeContour.disabled=contours.length===1
   vertices.replaceChildren()
   for(const [i,p] of contours[active].points.entries()){
     const row=el('div');row.className='native-path-vertex'
     const x=num(p[0],0,asset.width-1),y=num(p[1],0,asset.height-1)
     x.setAttribute('aria-label',t('Vertex {index} X',{index:i+1}));y.setAttribute('aria-label',t('Vertex {index} Y',{index:i+1}))
     const update=()=>{if(x.checkValidity()&&y.checkValidity()){contours[active].points[i]=[x.valueAsNumber,y.valueAsNumber];refreshGuides();clear()}}
     x.oninput=y.oninput=update
     row.append(el('span',String(i+1)),x,y,button('Remove vertex',()=>{contours[active].points.splice(i,1);contours[active].segments.splice(i,1);clear();sync()}));vertices.append(row)
     if(i>0){
       const c=contours[active],details=el('details'),q=c.segments[i]??{kind:'line'},kind=el('select')
       details.className='native-path-segment';details.append(el('summary',t('Segment {index} geometry',{index:i})))
       kind.append(...[['line','Straight line'],['quadratic','Quadratic curve'],['cubic','Cubic curve']].map(([v,label])=>new Option(t(label),v)));kind.value=q.kind
       const changeKind=()=>{
         const a=c.points[i-1],b=c.points[i],mid=f=>[Math.round(a[0]+(b[0]-a[0])*f),Math.round(a[1]+(b[1]-a[1])*f)]
         c.segments[i]=kind.value==='line'?{kind:'line'}:kind.value==='quadratic'?{kind:'quadratic',control:mid(.5)}:{kind:'cubic',control1:mid(1/3),control2:mid(2/3)};clear();sync();vertices.querySelectorAll('details')[i-1].open=true
       }
       kind.onchange=changeKind;details.append(field('Segment type',kind))
       for(const [key,label] of [['control','Control point'],['control1','Control point 1'],['control2','Control point 2']])if(q[key]){
         const cx=num(q[key][0],0,asset.width-1),cy=num(q[key][1],0,asset.height-1)
         cx.oninput=cy.oninput=()=>{if(cx.checkValidity()&&cy.checkValidity()){q[key]=[cx.valueAsNumber,cy.valueAsNumber];clear();refreshGuides()}}
         details.append(group(field(label+' X (px)',cx),field(label+' Y (px)',cy)))
       }
       vertices.append(details)
     }
   }
   const c=contours[active];vertexCount.textContent=t('Vertices: {count}.',{count:c.points.length});undoVertex.disabled=!c.points.length
   refreshGuides()
 }
 function pointAt(e){
   const b=sourceView.getBoundingClientRect();return [Math.max(0,Math.min(asset.width-1,Math.floor((e.clientX-b.left)*asset.width/b.width))),Math.max(0,Math.min(asset.height-1,Math.floor((e.clientY-b.top)*asset.height/b.height)))]
 }
 function nearestHandle(e){
   const b=sourceView.getBoundingClientRect(),k=Number(zoom.value),px=(e.clientX-b.left)*asset.width/b.width-.5,py=(e.clientY-b.top)*asset.height/b.height-.5
   const c=contours[active],candidates=[]
   c.points.forEach((p,i)=>candidates.push({p,set:v=>c.points[i]=v}))
   for(const q of c.segments.slice(1))for(const key of ['control','control1','control2'])if(q?.[key])candidates.push({p:q[key],set:v=>q[key]=v})
   const dist=h=>Math.hypot(h.p[0]-px,h.p[1]-py)
   candidates.sort((a,b)=>dist(a)-dist(b));const nearest=candidates[0];return nearest&&dist(nearest)<=Math.max(1,12/k)?nearest:null
 }
 sourceView.onpointerdown=e=>{
   if(pointMode.value!=='move'||busy||e.button!==0)return
   const found=nearestHandle(e);if(!found){status.textContent=t('Choose a yellow vertex or blue control point.');return}
   e.preventDefault();sourceView.setPointerCapture(e.pointerId);dragPoint={...found,original:found.p.slice(),pointerId:e.pointerId}
 }
 sourceView.onpointermove=e=>{
   if(!dragPoint||dragPoint.pointerId!==e.pointerId)return
   const p=pointAt(e);dragPoint.set(p);clear();refreshGuides()
 }
 function finishDrag(e,cancel=false){
   if(!dragPoint||dragPoint.pointerId!==e.pointerId)return
   if(cancel)dragPoint.set(dragPoint.original)
   dragPoint=null;if(sourceView.hasPointerCapture(e.pointerId))sourceView.releasePointerCapture(e.pointerId);sync()
 }
 sourceView.onpointerup=e=>finishDrag(e);sourceView.onpointercancel=e=>finishDrag(e,true)
 pointMode.onchange=()=>{sourceView.style.touchAction=pointMode.value==='move'?'none':'manipulation';sourceView.style.cursor=pointMode.value==='move'?'move':'crosshair';refreshGuides()}
 const addPoint=(x,y)=>{const p=contours[active].points;if(p.length>=128){status.textContent=t('At most 128 vertices per contour.');return}if(p.at(-1)?.[0]===x&&p.at(-1)?.[1]===y)return;p.push([x,y]);contours[active].segments.push({kind:'line'});clear();sync()}
 sourceView.onclick=e=>{if(busy||pointMode.value==='move')return;const box=sourceView.getBoundingClientRect(),x=Math.floor((e.clientX-box.left)*asset.width/box.width),y=Math.floor((e.clientY-box.top)*asset.height/box.height);if(x>=0&&x<asset.width&&y>=0&&y<asset.height)addPoint(x,y)}
 zoom.onchange=refreshGuides;contourList.onchange=()=>{active=Number(contourList.value);sync()};closed.onchange=()=>{contours[active].closed=closed.checked;clear();refreshGuides()}
 const addContour=button('Add contour',()=>{if(contours.length>=8)return;contours.push({points:[],segments:[],closed:true});active=contours.length-1;clear();sync()})
 const removeContour=button('Remove contour',()=>{if(contours.length===1)return;contours.splice(active,1);active=Math.max(0,active-1);clear();sync()})
 const undoVertex=button('Remove last vertex',()=>{contours[active].points.pop();contours[active].segments.pop();clear();sync()})
 const vertexCount=el('p');vertexCount.className='muted'
 function collect(){
   if(![...vertices.querySelectorAll('input')].every(n=>n.reportValidity()))return null
   if(!fillEnabled.checked&&!strokeEnabled.checked)throw Error(t('Choose fill or stroke.'))
   if(strokeEnabled.checked&&![startWidth,endWidth].every(n=>n.reportValidity()))return null
   if(contours.reduce((n,c)=>n+Math.max(0,c.points.length-1),0)>128)throw Error(t('Native path has more than 128 source segments'))
   if(strokeEnabled.checked&&contours.some(c=>c.closed)&&startWidth.valueAsNumber!==endWidth.valueAsNumber)throw Error(t('Closed contours require equal stroke widths.'))
   const input=contours.map(c=>{
      if(c.points.length<(c.closed?3:2))throw Error(t('Closed contours need at least 3 vertices; open paths need at least 2.'))
      if(!c.closed&&!strokeEnabled.checked)throw Error(t('Open paths need a stroke.'))
      return {start:c.points[0],segments:c.points.slice(1).map((to,i)=>({...c.segments[i+1],to})),closed:c.closed}
   })
   return {assetId:asset.id,...(mode.value==='paint'||mode.value==='edit'?{layerId:layer.id}:{}),...(mode.value!=='paint'?{name:contourName.value.trim()||t('Native contour')}:{ }),contours:input,...(fillEnabled.checked?{fill:fill.value}:{}),...(strokeEnabled.checked?{stroke:{color:stroke.value,startWidth:startWidth.valueAsNumber,endWidth:endWidth.valueAsNumber}}:{})}
 }
 const preview=button('Preview native path',()=>safe(async()=>{
   clear();verify();const args=collect();if(!args)return
   const {result,version}=await api(mode.value==='paint'?'draw.native_path_preview':'native_contour.preview',{...args,expectedVersion:initialVersion})
   if(!dialog.open)return;verify();if(version!==initialVersion)throw Error(t('Project changed; reopen native path.'))
   const image=el('img');image.src='data:image/png;base64,'+result.data;image.alt=t('Native path preview');image.style.width=asset.width+'px';image.style.height=asset.height+'px'
   const figure=el('figure'),caption=el('figcaption',t('Native composite: {width} × {height} px (1×).',asset));figure.append(image,caption);pictures.append(figure)
   const outputZoom=el('select');outputZoom.append(...[1,2,4].map(n=>new Option(n+'×',String(n))))
   outputZoom.onchange=()=>{const scale=Number(outputZoom.value);image.style.width=asset.width*scale+'px';image.style.height=asset.height*scale+'px';caption.textContent=scale===1?t('Native composite: {width} × {height} px (1×).',asset):t('Native dimensions {width} × {height} px · {scale}× zoom.',{width:asset.width,height:asset.height,scale})}
   pictures.append(field('Native path output zoom',outputZoom))
   approved={args:{...args,expectedVersion:initialVersion,fingerprint:result.fingerprint},mode:mode.value};apply.disabled=false
   status.textContent=t('Changed pixels: {changed}. Painted pixels: {painted}.',{changed:result.metrics?.changedPixels??result.changedPixels,painted:result.metrics?.paintPixels??result.paintPixels})
 }))
 const apply=button('Apply native path',()=>safe(async()=>{if(!approved)return;verify();const reviewed=approved;clear();await change(reviewed.mode==='paint'?'draw.native_path':'native_contour.apply',reviewed.args);dialog.close()}));apply.className='primary';apply.disabled=true
 const controls=el('div');controls.className='modular-part-actions';controls.append(preview,apply)
 for(const node of [fillEnabled,strokeEnabled,fill,stroke,startWidth,endWidth,contourName])node.addEventListener('input',clear)
 mode.onchange=updateMode
 const addCoordinate=button('Add vertex',()=>{if(vertexX.reportValidity()&&vertexY.reportValidity())addPoint(vertexX.valueAsNumber,vertexY.valueAsNumber)})
 const contourActions=el('div');contourActions.className='modular-part-actions';contourActions.append(addContour,removeContour,undoVertex)
 const numericActions=el('div');numericActions.className='modular-part-actions';numericActions.append(addCoordinate)
 const header=el('header');header.className='modular-header';header.append(el('h2','Native polygon and path'),button('Close',()=>dialog.close()))
 work.append(field('Native contour mode',mode),nameField,modeInfo,el('p','Click exact pixels to add vertices, or enter X/Y. The guide is not the rendered image. Preview the native result before applying one editable stroke.'),field('Source preview zoom',zoom),field('Point editing mode',pointMode),source,
   field('Selected contour',contourList),toggle('Closed contour',closed),contourActions,vertexCount,vertices,group(field('Vertex X (px)',vertexX),field('Vertex Y (px)',vertexY)),numericActions,
   el('p','Multiple closed contours use even-odd fill, so an inner contour can make a hole. Open paths require a stroke.'),toggle('Fill contour',fillEnabled),field('Fill color',fill),toggle('Stroke contour',strokeEnabled),
   group(field('Stroke color',stroke),field('Start width (px)',startWidth),field('End width (px)',endWidth)),controls,pictures,status)
 dialog.append(header,el('p',layer?.name??''),work)
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();sync();updateMode()
 safe(async()=>{verify();const {result}=await api('render.preview',{assetId:asset.id});if(!dialog.open)return;verify();sourceImage.src='data:image/png;base64,'+result.data
   if(layer?.hasNativeContour){const r=await api('native_contour.inspect',{assetId:asset.id,layerId:layer.id});verify();if(!dialog.open)return
     loadRecipe(r.result.recipe)
     if(r.result.editable){mode.append(new Option(t('Edit saved contour layer'),'edit'));mode.value='edit';pointMode.value='move';pointMode.onchange()}
     else{mode.value='create'}
     updateMode();if(!r.result.editable)status.textContent=t('Saved contour cannot be replaced. Create a new layer instead.')+' '+t(r.result.reason??'')
   }
 })
}
