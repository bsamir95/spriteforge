import {t as translate} from './i18n.js'

// Plan editing only: the native renderer, geometry validation, style decisions,
// and editable layer generation are all performed by the versioned core tools.
export function openBuildingConstructor({api,change,getVersion,sameProject,projectId,style,initialRecipe,t=translate}){
 const el=(tag,label)=>{const n=document.createElement(tag);if(label!==undefined)n.textContent=t(label);return n}
 const field=(label,node)=>{const row=el('label',label);row.className='control';node.setAttribute('aria-label',t(label));row.append(node);return row}
 const button=(label,fn)=>{const n=el('button',label);n.type='button';n.onclick=fn;return n}
 const num=(v,min,max)=>Object.assign(el('input'),{type:'number',value:v,min,max,step:1,required:true})
 const txt=(v)=>Object.assign(el('input'),{type:'text',value:v,maxLength:96,required:true})
 const group=(...nodes)=>{const n=el('div');n.className='modular-fields';n.append(...nodes);return n}
 const select=(entries,v)=>{const n=el('select');n.append(...entries.map(([key,label])=>new Option(t(label),key)));n.value=v;return n}
 const dialog=el('dialog'),work=el('section'),status=el('p'),planGrid=el('div'),roomList=el('div'),pictures=el('div'),planHint=el('p')
 dialog.className='modular-dialog building-dialog';dialog.setAttribute('aria-label',t('Building Constructor'))
 work.className='modular-work';pictures.className='modular-pictures';status.setAttribute('role','status');status.className='modular-status';planHint.setAttribute('role','status')
 planGrid.className='building-plan-grid';planGrid.setAttribute('aria-label',t('Footprint grid'))
 roomList.className='building-room-list'
 const name=txt(t('Custom building')),width=num(5,1,8),height=num(5,1,8),seed=num(0,0,2147483647),cellSize=select([['16','16 px'],['24','24 px']],'24'),roofPitch=num(8,4,12),facade=select([['timber','Timber facade'],['plaster','Plaster facade'],['stone','Stone facade']],'plaster')
 const kinds=[['room','Room'],['porch','Porch'],['terrace','Terrace']],roofs=[['gable-x','Gable X'],['gable-y','Gable Y'],['hip','Hip roof'],['shed','Shed roof'],['flat','Flat roof'],['gambrel-x','Gambrel roof X'],['gambrel-y','Gambrel roof Y'],['barrel-x','Barrel roof X'],['barrel-y','Barrel roof Y']]
 const coverOptions=[['clay-tiles','Clay roof tiles'],['slate','Slate roof'],['thatch','Thatched roof'],['wood-shake','Wood shakes']]
 const facadeOptions=[['timber','Timber facade'],['plaster','Plaster facade'],['stone','Stone facade']]
 const cover=select([['','Classic roof covering'],...coverOptions],'')
 const windows=select([['','Classic windows'],['pointed','Pointed arch windows'],['oval','Oval windows'],['shutters','Shuttered windows'],['slot','Narrow slots'],['none','No windows']],'')
 const doors=select([['','Classic door'],['double','Double-leaf gate'],['pointed','Pointed arch door'],['round','Round arch door']],'')
 const chimney=select([['','Automatic chimney'],['none','No chimney']],'')
 const gableDetail=select([['','No gable ornament'],['louver','Louver vent'],['oculus','Circular gable window']],'')
 const entranceMode=select([['','Automatic entrance'],['s','South wall entrance'],['e','East wall entrance']],'')
 const entranceX=num(1,1,8),entranceY=num(1,1,8)
 const syncEntrance=()=>{entranceX.disabled=!entranceMode.value;entranceY.disabled=!entranceMode.value}
 entranceMode.onchange=syncEntrance;syncEntrance()
 const clearanceMode=select([['','No character clearance check'],['on','Require native character clearance']],'')
 const clearanceW=num(18,3,64),clearanceH=num(28,3,64),clearanceMargin=num(1,0,4)
 const syncClearance=()=>{for(const node of [clearanceW,clearanceH,clearanceMargin])node.disabled=!clearanceMode.value}
 clearanceMode.onchange=syncClearance;syncClearance()
 const ornament=select([['','Classic trim'],['stone-band','Stone cornice and piers'],['timber-brace','Timber braces']],'')
 const newKind=select(kinds,'room'),newRoof=select(roofs,'gable-x'),newWall=num(34,12,48)
 const customPaletteHint=el('p');customPaletteHint.hidden=true;let importedPalette=null
 const rooms=[];let selected=null,corner=null,next=1,approved=null,busy=false,drawMode=false
 const initialVersion=getVersion()
 const verify=()=>{if(!sameProject()||getVersion()!==initialVersion)throw Error(t('Project changed; reopen Building Constructor.'))}
 const clear=()=>{approved=null;commit.disabled=true;saveRecipe.disabled=true;pictures.replaceChildren();status.textContent=''}
 const safe=async fn=>{if(busy)return;busy=true;work.inert=true;try{await fn()}catch(e){clear();status.textContent=t(e.message??String(e))}finally{busy=false;work.inert=false}}
 const bounds=()=>[width.valueAsNumber,height.valueAsNumber]
 const validGrid=()=>width.checkValidity()&&height.checkValidity()
 const occupies=(r,x,y)=>x>=r.x&&x<r.x+r.width&&y>=r.y&&y<r.y+r.height
 const currentRect=r=>r&&!r.invalid&&[r.x,r.y,r.width,r.height].every(Number.isInteger)
 const byId=id=>rooms.find(r=>r.id===id)
 const roomColor=i=>String(i%8)
 function renderGrid(){
   if(!validGrid()){planGrid.replaceChildren();return}
   const [w,h]=bounds();planGrid.style.setProperty('--plan-cols',w)
   planGrid.replaceChildren()
   for(let y=0;y<h;y++)for(let x=0;x<w;x++){
     const inside=rooms.filter(r=>currentRect(r)&&occupies(r,x,y)),r=inside[0]
     const b=button('',()=>cellClick(x,y));b.className='building-plan-cell'
     b.setAttribute('aria-label',t('Footprint cell {x}, {y}.',{x:x+1,y:y+1})+(r?' '+r.id:''))
     b.dataset.x=x;b.dataset.y=y;b.dataset.selected=String(Boolean(r?.id===selected));b.dataset.overlap=String(inside.length>1)
     if(r){b.dataset.room=roomColor(rooms.indexOf(r));b.textContent=String(rooms.indexOf(r)+1)}
     if(corner&&corner.x===x&&corner.y===y)b.dataset.corner='true'
     if(r)b.title=r.id+' · '+t(kinds.find(p=>p[0]===r.kind)?.[1]??'Room')
     planGrid.append(b)
   }
   planHint.textContent=drawMode?(corner?t('Choose the opposite corner.'):t('Choose the first corner.')):t('Choose a room in the grid or add a new rectangle.')
 }
 function syncControls(){for(const row of roomList.children)row.dataset.selected=String(row.dataset.id===selected);draw.disabled=rooms.length>=64;add.disabled=rooms.length>=64;renderGrid()}
 function choose(id){selected=id;syncControls()}
 function startRectangle(){drawMode=true;corner=null;selected=null;syncControls()}
 function cancelRectangle(){drawMode=false;corner=null;syncControls()}
 function cellClick(x,y){
   if(!drawMode){const r=rooms.find(r=>currentRect(r)&&occupies(r,x,y));if(r)choose(r.id);else{drawMode=true;corner={x,y};renderGrid()}return}
   if(!corner){corner={x,y};renderGrid();return}
   const left=Math.min(corner.x,x),top=Math.min(corner.y,y),w=Math.abs(corner.x-x)+1,h=Math.abs(corner.y-y)+1
   if(rooms.some(r=>currentRect(r)&&left<r.x+r.width&&r.x<left+w&&top<r.y+r.height&&r.y<top+h)){planHint.textContent=t('Rectangle overlaps an existing room. Choose another corner.');return}
   if(!newWall.reportValidity())return
   addRoom({x:left,y:top,width:w,height:h,roof:newRoof.value,kind:newKind.value,wallHeight:newWall.valueAsNumber})
   cancelRectangle();clear()
 }
 const addDefault=()=>{
   if(!validGrid()||!newWall.reportValidity())return
   const [w,h]=bounds()
   // Prefer a free cell touching the existing plan; the native core decides
   // which topology is supported, so the editor does not fake a valid building.
   let free=[]
   for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(!rooms.some(r=>currentRect(r)&&occupies(r,x,y))){
     const touch=rooms.some(r=>[[x-1,y],[x+1,y],[x,y-1],[x,y+1]].some(([a,b])=>currentRect(r)&&occupies(r,a,b)))
     free.push({x,y,touch})
   }
   free.sort((a,b)=>Number(b.touch)-Number(a.touch));if(!free.length){status.textContent=t('No empty cell remains in this footprint.');return}
   const {x,y}=free[0];addRoom({x,y,width:1,height:1,roof:newRoof.value,kind:newKind.value,wallHeight:newWall.valueAsNumber})
 }
 function addRoom(part){
   const id=part.id??'room-'+next++;const match=id.match(/^room-(\d+)$/);if(match)next=Math.max(next,Number(match[1])+1)
   const r={...part,id},box=el('fieldset'),legend=el('legend'),roomId=Object.assign(txt(id),{maxLength:64,pattern:'[A-Za-z0-9_-]{1,64}'}),x=num(r.x+1,1,8),y=num(r.y+1,1,8),w=num(r.width,1,8),h=num(r.height,1,8),
      kind=select(kinds,r.kind),roof=select(roofs,r.roof),wall=num(r.wallHeight,12,48),roomCover=select([['','Inherit roof covering'],...coverOptions],r.roofCover??''),roomFacade=select([['','Inherit facade'],...facadeOptions],r.facade??'')
   box.className='modular-part building-room';box.dataset.id=id
   const update=()=>{
     r.invalid=![roomId,x,y,w,h,wall].every(v=>v.checkValidity())
     Object.assign(r,{x:x.valueAsNumber-1,y:y.valueAsNumber-1,width:w.valueAsNumber,height:h.valueAsNumber,kind:kind.value,roof:roof.value,wallHeight:wall.valueAsNumber})
     roomCover.disabled=kind.value==='terrace';roomFacade.disabled=kind.value!=='room'
     if(roomCover.disabled){roomCover.value='';delete r.roofCover}else if(roomCover.value)r.roofCover=roomCover.value;else delete r.roofCover
     if(roomFacade.disabled){roomFacade.value='';delete r.facade}else if(roomFacade.value)r.facade=roomFacade.value;else delete r.facade
     const candidate=roomId.value.trim()
     if(candidate&&candidate!==r.id&&!rooms.some(v=>v!==r&&v.id===candidate)){if(selected===r.id)selected=candidate;r.id=candidate;box.dataset.id=candidate}
     r.badId=candidate!==r.id;legend.textContent=t('Room {index}',{index:rooms.indexOf(r)+1})+' · '+candidate;clear();renderGrid()
   }
   const remove=button('Remove room',()=>{rooms.splice(rooms.indexOf(r),1);box.remove();if(selected===r.id)selected=null;updateLabels();clear();syncControls()})
   const pick=button('Select room',()=>choose(r.id))
   const show=el('div');show.className='modular-part-actions';show.append(pick,remove)
   box.append(legend,field('Room ID',roomId),group(field('Grid X',x),field('Grid Y',y),field('Room width (cells)',w),field('Room depth (cells)',h)),group(field('Room kind',kind),field('Roof form',roof),field('Wall height (px)',wall)),group(field('Room roof covering',roomCover),field('Room facade material',roomFacade)),show)
   box.addEventListener('input',update);box.addEventListener('change',update)
   roomCover.disabled=kind.value==='terrace';roomFacade.disabled=kind.value!=='room'
   Object.assign(r,{box,legend,roomId,controls:[roomId,x,y,w,h,wall]});rooms.push(r);roomList.append(box);selected=r.id;updateLabels();clear();syncControls()
 }
 function updateLabels(){rooms.forEach((r,i)=>r.legend.textContent=t('Room {index}',{index:i+1})+' · '+r.id)}
 function collect(){
   if(![name,width,height,seed,roofPitch,...(entranceMode.value?[entranceX,entranceY]:[]),...(clearanceMode.value?[clearanceW,clearanceH,clearanceMargin]:[]),...rooms.flatMap(r=>r.controls)].every(n=>n.reportValidity()))return null
   if(!rooms.length)throw Error(t('Add at least one room before preview.'))
   if(rooms.some(r=>r.badId)||new Set(rooms.map(r=>r.id)).size!==rooms.length)throw Error(t('Each room needs a unique ID.'))
   const [w,h]=bounds(),plan={width:w,height:h,rooms:rooms.map(({id,x,y,width,height,kind,roof,wallHeight,roofCover,facade})=>({id,x,y,width,height,kind,roof,wallHeight,...(roofCover?{roofCover}:{}),...(facade?{facade}:{})}))}
   return {name:name.value.trim(),plan,appearance:{seed:seed.valueAsNumber,cellSize:Number(cellSize.value),roofPitch:roofPitch.valueAsNumber,facade:facade.value,...(cover.value?{roofCover:cover.value}:{}),...(windows.value?{windowStyle:windows.value}:{}),...(doors.value?{doorStyle:doors.value}:{}),...(ornament.value?{ornament:ornament.value}:{}),...(gableDetail.value?{gableDetail:gableDetail.value}:{}),...(chimney.value?{chimney:chimney.value}:{}),...(entranceMode.value?{entrance:{x:entranceX.valueAsNumber-1,y:entranceY.valueAsNumber-1,side:entranceMode.value}}:{}),...(clearanceMode.value?{doorClearance:{width:clearanceW.valueAsNumber,height:clearanceH.valueAsNumber,margin:clearanceMargin.valueAsNumber}}:{}),...(importedPalette?{palette:importedPalette}:{})}}
 }
 const details=el('details');details.className='modular-recipe';details.append(el('summary','Reusable recipe (JSON)'))
 const recipeText=el('textarea');recipeText.setAttribute('aria-label',t('Recipe JSON'));recipeText.spellcheck=false;recipeText.rows=5
 const file=Object.assign(el('input'),{type:'file',accept:'.json,application/json'});file.setAttribute('aria-label',t('Open recipe JSON'))
 function fillRecipe(r){
   name.value=r.name;width.value=r.plan.width;height.value=r.plan.height
   seed.value=r.appearance.seed;cellSize.value=r.appearance.cellSize;roofPitch.value=r.appearance.roofPitch;facade.value=r.appearance.facade;cover.value=r.appearance.roofCover??'';windows.value=r.appearance.windowStyle??'';doors.value=r.appearance.doorStyle??'';ornament.value=r.appearance.ornament??'';gableDetail.value=r.appearance.gableDetail??'';chimney.value=r.appearance.chimney??'';entranceMode.value=r.appearance.entrance?.side??'';entranceX.value=(r.appearance.entrance?.x??0)+1;entranceY.value=(r.appearance.entrance?.y??0)+1;syncEntrance();clearanceMode.value=r.appearance.doorClearance?'on':'';clearanceW.value=r.appearance.doorClearance?.width??18;clearanceH.value=r.appearance.doorClearance?.height??28;clearanceMargin.value=r.appearance.doorClearance?.margin??1;syncClearance();importedPalette=r.appearance.palette??null;customPaletteHint.hidden=!importedPalette;resetPalette.hidden=!importedPalette;customPaletteHint.textContent=t('This imported recipe preserves its named color palette.')
   roomList.replaceChildren();rooms.length=0;next=1;selected=null;corner=null;drawMode=false;for(const room of r.plan.rooms)addRoom(room);syncControls();clear()
 }
 const loadRecipe=()=>safe(async()=>{
   clear();verify();let envelope
   try{envelope=JSON.parse(recipeText.value)}catch{throw Error(t('Invalid building recipe.'))}
   if(envelope?.format!=='spriteforge.building-constructor.recipe.v1'||envelope.projectId!==projectId)throw Error(t('This recipe belongs to a different project.'))
   const {result,version}=await api('building_constructor.preview',{recipe:envelope.recipe,expectedVersion:initialVersion});verify();if(version!==initialVersion||!dialog.open)return
   fillRecipe(result.recipe);status.textContent=t('Recipe loaded. Preview before creating a draft.')
 })
 file.onchange=async()=>{const f=file.files?.[0];if(!f)return;try{if(f.size>65536)throw Error();recipeText.value=await f.text();if(dialog.open)await loadRecipe()}catch{if(dialog.open){clear();status.textContent=t('Invalid building recipe.')}}finally{file.value=''}}
 const preview=button('Preview building',()=>safe(async()=>{
   clear();verify();const recipe=collect();if(!recipe)return
   const args={recipe,expectedVersion:initialVersion};const {result,version}=await api('building_constructor.preview',args)
   if(!dialog.open)return;verify();if(version!==initialVersion)throw Error(t('Project changed; reopen Building Constructor.'))
   const figure=el('figure'),img=el('img');img.src='data:image/png;base64,'+result.data;img.alt=t('Native building preview')
   const w=result.width??result.metrics?.width,h=result.height??result.metrics?.height
   if(w&&h){img.style.width=w+'px';img.style.height=h+'px'}
   const caption=el('figcaption',w&&h?t('Native composite: {width} × {height} px (1×).',{width:w,height:h}):t('Native building preview'))
   figure.append(img,caption);pictures.append(figure)
   if(w&&h){
     const zoom=select([['1','1×'],['2','2×'],['4','4×']],'1');zoom.dataset.buildingPreviewZoom='true'
     const zoomField=field('Building preview zoom',zoom);pictures.append(zoomField)
     zoom.onchange=()=>{const scale=Number(zoom.value);img.style.width=w*scale+'px';img.style.height=h*scale+'px';caption.textContent=scale===1?t('Native composite: {width} × {height} px (1×).',{width:w,height:h}):t('Native dimensions {width} × {height} px · {scale}× zoom.',{width:w,height:h,scale})}
   }
   if(result.metrics){const summary=el('p',t('Rooms: {rooms}. Footprint cells: {cells}. Editable layers: {layers}. Solid collision rectangles: {collision}.',{rooms:result.metrics.roomCount,cells:result.metrics.cellCount,layers:result.metrics.layerCount,collision:result.collisionRects?.length??0}));summary.className='building-preview-summary';pictures.append(summary)}
   if(result.metadata?.architectureProfile?.gableDetail&&!result.metadata.architectureProfile.gableDetails?.length)pictures.append(el('p','No exposed gable fits the requested ornament.'))
   const d=result.metadata?.openings?.find(o=>o.kind==='door')?.clearance
   if(d)pictures.append(el('p',t('Native entrance interior: {width} × {height} px; projected: {screenW} × {screenH} px; {visible}/{required} pixels visible. Closed-door preview only.',{width:d.nativeWidth,height:d.nativeHeight,screenW:d.projectedClearance.width,screenH:d.projectedClearance.height,visible:d.visiblePixels,required:d.requiredPixels})))
   recipeText.value=JSON.stringify({format:'spriteforge.building-constructor.recipe.v1',projectId,recipe:result.recipe},null,2)
   approved={...args,fingerprint:result.fingerprint,recipeText:recipeText.value};commit.disabled=false;saveRecipe.disabled=false
   status.textContent=t('Building preview ready. Original project assets are unchanged.')
 }))
 const commit=button('Create building draft',()=>safe(async()=>{if(!approved)return;verify();const {recipeText:_,...args}=approved;clear();await change('building_constructor.apply',args,true);dialog.close()}));commit.className='primary';commit.disabled=true
 const saveRecipe=button('Download reviewed recipe',()=>{if(!approved)return;try{verify();const a=el('a'),url=URL.createObjectURL(new Blob([approved.recipeText],{type:'application/json'}));a.href=url;a.download='building-constructor.recipe.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}catch(e){clear();status.textContent=e.message}});saveRecipe.disabled=true
 details.append(el('p','This recipe preserves the plan and appearance in the original project. Preview again after loading.'),recipeText,saveRecipe,button('Load recipe',loadRecipe),field('Open recipe JSON',file))
 const resetPalette=button('Use project palette',()=>{importedPalette=null;customPaletteHint.hidden=true;resetPalette.hidden=true;clear()});resetPalette.hidden=true
 const draw=button('Draw rectangle',startRectangle),cancel=button('Cancel rectangle',cancelRectangle),add=button('Add single cell',addDefault)
 const actions=el('div');actions.className='modular-part-actions';actions.append(draw,cancel,add)
 const plan=el('section');plan.className='building-grid-section';plan.append(el('h3','Footprint plan'),group(field('Footprint width (cells)',width),field('Footprint depth (cells)',height)),group(field('New room kind',newKind),field('New roof form',newRoof),field('New wall height (px)',newWall)),actions,planGrid,planHint)
 const roomPanel=el('section');roomPanel.className='modular-work';roomPanel.append(el('h3','Room rectangles'),roomList)
 const layout=el('div');layout.className='building-layout';layout.append(plan,roomPanel)
 width.addEventListener('input',()=>{corner=null;renderGrid()});height.addEventListener('input',()=>{corner=null;renderGrid()})
 work.addEventListener('input',e=>{if(e.target!==recipeText&&e.target!==file&&!e.target.dataset.buildingPreviewZoom)clear()});work.addEventListener('change',e=>{if(e.target!==recipeText&&e.target!==file&&!e.target.dataset.buildingPreviewZoom)clear()})
 const controls=el('div');controls.className='modular-part-actions';controls.append(preview,commit)
 work.append(field('Name',name),layout,el('h3','Native rendering settings'),group(field('Seed',seed),field('Cell size (px)',cellSize),field('Roof pitch (px)',roofPitch),field('Facade material',facade)),group(field('Roof covering',cover),field('Window style',windows),field('Door style',doors),field('Facade ornament',ornament),field('Gable detail',gableDetail),field('Chimney',chimney)),group(field('Entrance wall',entranceMode),field('Entrance cell X',entranceX),field('Entrance cell Y',entranceY)),group(field('Character clearance',clearanceMode),field('Character width (px)',clearanceW),field('Character height (px)',clearanceH),field('Clearance margin (px)',clearanceMargin)),customPaletteHint,resetPalette,el('p','The current project style guides the native renderer. The preview shows the actual output pixels, not a stretched mockup.'),controls,pictures,details,status)
 const header=el('header');header.className='modular-header';header.append(el('h2','Building Constructor'),button('Close',()=>dialog.close()))
 dialog.append(header,...(initialRecipe?[el('p','The saved building plan opens as a new draft. Changes to the original artwork are not replaced or copied.')]:[]),el('p','Design connected rooms and extensions on a footprint grid. Choose each roof and wall height; review the native pixel result before creating editable layers.'),work)
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();if(initialRecipe)fillRecipe(initialRecipe);else syncControls()
}
