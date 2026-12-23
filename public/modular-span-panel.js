import { t as translate } from './i18n.js'
import { supportsModularAssembly } from './component-assembly-panel.js'

export function supportsModularSpan(assets){
  return assets.some(a=>supportsModularAssembly(a)&&a.modularComponent?.sockets?.length>=2)
}

export function openModularSpan({asset,assets,api,change,getVersion,sameProject,projectId,t=translate}){
  const sources=assets.filter(a=>supportsModularAssembly(a)&&a.modularComponent?.sockets?.length)
  if(!supportsModularSpan(sources))return
  const el=(tag,value)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=t(value);return n}
  const field=(label,node)=>{const row=el('label',label);row.className='control';node.setAttribute('aria-label',t(label));row.append(node);return row}
  const button=(label,fn)=>{const n=el('button',label);n.type='button';n.onclick=fn;return n}
  const num=(value,min,max)=>Object.assign(el('input'),{type:'number',value,min,max,step:1,required:true})
  const txt=(value)=>Object.assign(el('input'),{type:'text',value,maxLength:96,required:true})
  const toggle=(caption,box)=>{const n=el('label');n.className='toggle';n.append(box,document.createTextNode(t(caption)));return n}
  const group=(...nodes)=>{const n=el('div');n.className='modular-fields';n.append(...nodes);return n}
  const dialog=el('dialog'),work=el('section'),status=el('p'),pictures=el('div'),list=el('div')
  dialog.className='modular-dialog';dialog.setAttribute('aria-label',t('Repeat modular span'))
  work.className='modular-work';pictures.className='modular-pictures';status.setAttribute('role','status');status.className='modular-status'
  const name=txt(((asset?.name??t('Modular asset')).slice(0,72)+' · '+t('Repeated span')).slice(0,96)),category=txt(asset?.category??'Props')
  const width=num(Math.max(96,asset?.width??96),1,256),height=num(asset?.height??96,1,256),count=num(3,1,12)
  const custom=Object.assign(el('input'),{type:'checkbox'}),collisionSwitch=Object.assign(el('input'),{type:'checkbox'})
  const pivotX=num(Math.floor(width.valueAsNumber/2),0,width.valueAsNumber),pivotY=num(height.valueAsNumber,0,height.valueAsNumber)
  const pivotFields=group(field('Pivot X (px)',pivotX),field('Pivot Y (px)',pivotY));pivotFields.hidden=true
  const collX=num(0,0,255),collY=num(0,0,255),collW=num(1,1,256),collH=num(1,1,256)
  const collFields=group(field('Collision X (px)',collX),field('Collision Y (px)',collY),field('Collision width (px)',collW),field('Collision height (px)',collH));collFields.hidden=true
  const trackRows=[],overlayRows=[],overlayList=el('div');let approved=null,busy=false
  const initialVersion=getVersion()
  const verify=()=>{if(!sameProject()||getVersion()!==initialVersion)throw Error(t('Project changed; reopen Repeat modular span.'))}
  const clear=()=>{approved=null;commit.disabled=true;saveRecipe.disabled=true;pictures.replaceChildren();status.textContent=''}
  const safe=async fn=>{if(busy)return;busy=true;work.inert=true;try{await fn()}catch(e){clear();status.textContent=t(e.message??String(e))}finally{busy=false;work.inert=false}}
  const syncCanvas=()=>{pivotX.max=width.value;pivotY.max=height.value;collX.max=Math.max(0,width.valueAsNumber-1);collY.max=Math.max(0,height.valueAsNumber-1);collW.max=width.value;collH.max=height.value;if(!custom.checked){pivotX.value=Math.floor(width.valueAsNumber/2);pivotY.value=height.value}}
  width.addEventListener('input',syncCanvas);height.addEventListener('input',syncCanvas)
  custom.onchange=()=>{pivotFields.hidden=!custom.checked;syncCanvas()};collisionSwitch.onchange=()=>{collFields.hidden=!collisionSwitch.checked}
  const sourceById=id=>sources.find(a=>a.id===id)
  const pickSockets=(select,a,chosen)=>{
    select.replaceChildren(new Option(t('Choose socket or part'),''),...(a?.modularComponent?.sockets??[]).map(s=>new Option(s.name+' ('+s.point.join(', ')+')',s.name)))
    select.value=chosen??''
  }
  function makeSegment(role,data,onEdit){
    const isRepeat=role==='repeat',section=el('fieldset'),source=el('select'),layers=el('div'),inSocket=el('select'),outSocket=el('select'),hint=el('p')
    const partName=Object.assign(el('input'),{type:'text',value:data?.name??'',maxLength:96});section.className='span-segment';layers.className='modular-layers';hint.className='muted modular-source-info'
    const available=isRepeat?sources.filter(a=>a.modularComponent.sockets.length>=2):sources
    section.append(el('legend',role==='start'?'Start cap (optional)':role==='end'?'End cap (optional)':'Repeating module'))
    source.append(...(!isRepeat?[new Option(t('No cap'),'')]:[]),...available.map(a=>new Option(a.name+' ('+a.width+' × '+a.height+')',a.id)))
    source.value=data?.sourceAssetId??(isRepeat?(available.some(a=>a.id===asset?.id)?asset.id:available[0].id):'')
    const inner=el('div');inner.className='modular-work'
    inner.append(hint,field('Optional part name',partName),layers,...(role!=='start'?[field('Input socket',inSocket)]:[]),...(role!=='end'?[field('Output socket',outSocket)]:[]))
    section.append(field('Source asset',source),inner)
    function refresh(picks,ins,outs){
      const a=sourceById(source.value);inner.hidden=!a;layers.replaceChildren(el('strong','Visible source layers'))
      if(a){
        hint.textContent=t('Source canvas: {width} × {height} px.',a)
        for(const [i,l] of a.layers.filter(l=>l.visible&&l.opacity>0).entries()){
          const cb=Object.assign(el('input'),{type:'checkbox',value:l.id,checked:picks?picks.includes(l.id):i<8});cb.setAttribute('aria-label',l.name);const row=el('label');row.className='toggle';row.append(cb,document.createTextNode(l.name));layers.append(row)
        }
      }
      pickSockets(inSocket,a,ins);pickSockets(outSocket,a,outs)
      if(isRepeat&&a&&!ins&&!outs){inSocket.selectedIndex=1;outSocket.selectedIndex=2}
    }
    source.onchange=()=>{refresh();onEdit()};inSocket.onchange=outSocket.onchange=onEdit
    refresh(data?.layerIds,data?.inSocket,data?.outSocket)
    return {section,source,inSocket,outSocket,collect(){
      if(!source.value)return undefined
      const layerIds=[...layers.querySelectorAll('input:checked')].map(n=>n.value)
      if(!layerIds.length||layerIds.length>8)throw Error(t('Choose 1–8 layers per part, up to 24 layers in total.'))
      if(role!=='start'&&!inSocket.value||role!=='end'&&!outSocket.value)throw Error(t('Choose input and output sockets.'))
      return {sourceAssetId:source.value,layerIds,...(partName.value.trim()?{name:partName.value.trim()}:{}),...(role!=='start'?{inSocket:inSocket.value}:{}),...(role!=='end'?{outSocket:outSocket.value}:{})}
    }}
  }
  function updateRows(){trackRows.forEach((r,i)=>{r.legend.textContent=t('Track {index}',{index:i+1});r.remove.disabled=trackRows.length===1;list.append(r.box)});add.disabled=trackRows.length>=8}
  function addTrack(data){
    const box=el('fieldset'),legend=el('legend'),originX=num(data?.origin?.[0]??0,-256,256),originY=num(data?.origin?.[1]??0,-256,256)
    const ownCount=Object.assign(el('input'),{type:'checkbox',checked:data?.count!==undefined}),trackCount=num(data?.count??count.valueAsNumber,1,12),countField=field('Track repeat count',trackCount)
    countField.hidden=!ownCount.checked
    box.className='modular-part';box.append(legend)
    const stepHint=el('p');stepHint.className='span-step'
    const r={box,legend,originX,originY,ownCount,trackCount}
    const syncStep=()=>{
      const a=sourceById(r.repeat.source.value),s=a?.modularComponent.sockets??[],i=s.find(v=>v.name===r.repeat.inSocket.value),o=s.find(v=>v.name===r.repeat.outSocket.value)
      r.step=i&&o?[o.point[0]-i.point[0],o.point[1]-i.point[1]]:null
      stepHint.textContent=r.step?t('Native repeat step: ({x}, {y}) px.',{x:r.step[0],y:r.step[1]}):t('Choose input and output sockets.')
      clear()
    }
    r.start=makeSegment('start',data?.start,()=>clear());r.repeat=makeSegment('repeat',data?.repeat,syncStep);r.end=makeSegment('end',data?.end,()=>clear())
    ownCount.onchange=()=>{countField.hidden=!ownCount.checked;clear()}
    r.remove=button('Remove track',()=>{if(trackRows.length===1)return;trackRows.splice(trackRows.indexOf(r),1);box.remove();clear();updateRows()})
    box.append(group(field('Track origin X (px)',originX),field('Track origin Y (px)',originY)),toggle('Set individual repeat count',ownCount),countField,r.repeat.section,stepHint,r.start.section,r.end.section,r.remove)
    trackRows.push(r);syncStep();updateRows()
  }
  const overlaySources=assets.filter(supportsModularAssembly)
  function addOverlay(data){
    const box=el('fieldset'),source=el('select'),layers=el('div'),x=num(data?.x??0,-256,256),y=num(data?.y??0,-256,256),sx=num(data?.sourceAnchor?.[0]??0,0,256),sy=num(data?.sourceAnchor?.[1]??0,0,256),partName=Object.assign(el('input'),{type:'text',value:data?.name??'',maxLength:96})
    box.className='modular-part';layers.className='modular-layers'
    source.append(...overlaySources.map(a=>new Option(a.name+' ('+a.width+' × '+a.height+')',a.id)));source.value=data?.sourceAssetId??overlaySources[0].id
    const r={box,source,layers,x,y,sx,sy,partName}
    function refresh(picks){
      const a=overlaySources.find(a=>a.id===source.value);sx.max=a.width;sy.max=a.height;layers.replaceChildren(el('strong','Visible source layers'))
      for(const [i,l] of a.layers.filter(l=>l.visible&&l.opacity>0).entries()){
        const cb=Object.assign(el('input'),{type:'checkbox',value:l.id,checked:picks?picks.includes(l.id):i<8});cb.setAttribute('aria-label',l.name);const row=el('label');row.className='toggle';row.append(cb,document.createTextNode(l.name));layers.append(row)
      }
    }
    source.onchange=()=>{sx.value=sy.value=0;refresh();clear()}
    const remove=button('Remove overlay',()=>{overlayRows.splice(overlayRows.indexOf(r),1);box.remove();addOverlayButton.disabled=false;clear()})
    box.append(el('legend','One-off overlay'),field('Source asset',source),field('Optional part name',partName),layers,group(field('Source anchor X (px)',sx),field('Source anchor Y (px)',sy),field('Target X (px)',x),field('Target Y (px)',y)),remove)
    overlayRows.push(r);refresh(data?.layerIds);overlayList.append(box);addOverlayButton.disabled=overlayRows.length>=24;clear()
  }
  function collect(){
    syncCanvas()
    const needed=[name,category,width,height,count,...(custom.checked?[pivotX,pivotY]:[]),...(collisionSwitch.checked?[collX,collY,collW,collH]:[]),...trackRows.flatMap(r=>[r.originX,r.originY,...(r.ownCount.checked?[r.trackCount]:[])]),...overlayRows.flatMap(r=>[r.x,r.y,r.sx,r.sy])]
    if(!needed.every(n=>n.reportValidity()))return null
    const tracks=trackRows.map(r=>{
      const start=r.start.collect(),repeat=r.repeat.collect(),end=r.end.collect()
      if(!r.step||!r.step.some(Boolean))throw Error(t('Input and output sockets must define a nonzero step.'))
      return {origin:[r.originX.valueAsNumber,r.originY.valueAsNumber],step:r.step,...(r.ownCount.checked?{count:r.trackCount.valueAsNumber}:{}),...(start?{start}:{}),repeat,...(end?{end}:{})}
    })
    const overlays=overlayRows.map(r=>{
      const layerIds=[...r.layers.querySelectorAll('input:checked')].map(n=>n.value)
      if(!layerIds.length||layerIds.length>8)throw Error(t('Choose 1–8 layers per part, up to 24 layers in total.'))
      return {sourceAssetId:r.source.value,layerIds,x:r.x.valueAsNumber,y:r.y.valueAsNumber,sourceAnchor:[r.sx.valueAsNumber,r.sy.valueAsNumber],...(r.partName.value.trim()?{name:r.partName.value.trim()}:{})}
    })
    const result={name:name.value.trim(),category:category.value.trim(),width:width.valueAsNumber,height:height.valueAsNumber,count:count.valueAsNumber,pivot:[pivotX.valueAsNumber,pivotY.valueAsNumber],tracks,...(overlays.length?{overlays}:{})}
    const total=tracks.reduce((acc,track)=>acc+(track.count??result.count)*track.repeat.layerIds.length+(track.start?.layerIds.length??0)+(track.end?.layerIds.length??0),overlays.reduce((n,p)=>n+p.layerIds.length,0))
    if(total>24)throw Error(t('The expanded span allows at most 24 editable layers.'))
    if(collisionSwitch.checked){const [x,y,w,h]=[collX,collY,collW,collH].map(n=>n.valueAsNumber);if(x+w>result.width||y+h>result.height)throw Error(t('Collision must fit inside the output canvas.'));result.collision={x,y,width:w,height:h}}
    return result
  }
  const details=el('details');details.className='modular-recipe';details.append(el('summary','Reusable recipe (JSON)'))
  const recipeText=el('textarea');recipeText.setAttribute('aria-label',t('Recipe JSON'));recipeText.spellcheck=false;recipeText.rows=5
  const loadRecipe=()=>safe(async()=>{
    clear();verify();let envelope
    try{envelope=JSON.parse(recipeText.value)}catch{throw Error(t('Invalid recipe or source layers are missing in this project.'))}
    if(envelope?.format!=='spriteforge.modular-span.recipe.v1'||envelope.projectId!==projectId)throw Error(t('This recipe belongs to a different project.'))
    // Let the existing native validator verify content, references, sockets and geometry before reconstructing the form.
    const {result,version}=await api('modular_span.preview',{recipe:envelope.recipe,expectedVersion:initialVersion})
    verify();if(version!==initialVersion||!dialog.open)return
    const r=result.recipe;name.value=r.name;category.value=r.category??'Props';width.value=r.width;height.value=r.height;count.value=r.count
    custom.checked=Boolean(r.pivot);pivotFields.hidden=!custom.checked;syncCanvas();if(r.pivot){pivotX.value=r.pivot[0];pivotY.value=r.pivot[1]}
    collisionSwitch.checked=Boolean(r.collision);collFields.hidden=!collisionSwitch.checked
    if(r.collision){const c=r.collision;[collX.value,collY.value,collW.value,collH.value]=[c.x,c.y,c.width,c.height]}
    trackRows.length=0;list.replaceChildren();for(const track of r.tracks)addTrack(track);overlayRows.length=0;overlayList.replaceChildren();addOverlayButton.disabled=false;for(const overlay of r.overlays??[])addOverlay(overlay);clear();status.textContent=t('Recipe loaded. Preview before creating a draft.')
  })
  const preview=button('Preview repeated span',()=>safe(async()=>{
    clear();verify();const recipe=collect();if(!recipe)return
    const args={recipe,expectedVersion:initialVersion};const {result,version}=await api('modular_span.preview',args)
    if(!dialog.open)return;verify();if(version!==initialVersion)throw Error(t('Project changed; reopen Repeat modular span.'))
    const figure=el('figure'),img=el('img');img.src='data:image/png;base64,'+result.data;img.alt=t('Native composite preview');img.style.width=recipe.width+'px';img.style.height=recipe.height+'px'
    figure.append(img,el('figcaption',t('Native composite: {width} × {height} px (1×).',recipe)));pictures.append(figure)
    recipeText.value=JSON.stringify({format:'spriteforge.modular-span.recipe.v1',projectId,recipe:result.recipe},null,2)
    approved={...args,fingerprint:result.fingerprint,recipeText:recipeText.value};commit.disabled=false;saveRecipe.disabled=false
    status.textContent=t('Parts: {partCount}. Layers: {layerCount}. Visible pixels: {visiblePixels}.',result.metrics)
  }))
  const commit=button('Create span draft',()=>safe(async()=>{if(!approved)return;verify();const {recipeText:_,...args}=approved;clear();await change('modular_span.apply',args,true);dialog.close()}));commit.className='primary';commit.disabled=true
  const saveRecipe=button('Download reviewed recipe',()=>{if(!approved)return;try{verify();const a=el('a'),url=URL.createObjectURL(new Blob([approved.recipeText],{type:'application/json'}));a.href=url;a.download='modular-span.recipe.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}catch(e){clear();status.textContent=e.message}});saveRecipe.disabled=true
  const file=Object.assign(el('input'),{type:'file',accept:'.json,application/json'});file.setAttribute('aria-label',t('Open recipe JSON'));file.onchange=async()=>{const f=file.files?.[0];if(!f)return;try{if(f.size>65536)throw Error();recipeText.value=await f.text();if(dialog.open)await loadRecipe()}catch{if(dialog.open){clear();status.textContent=t('Invalid recipe or source layers are missing in this project.')}}finally{file.value=''}}
  details.append(el('p','This recipe references the original project and its source layers. Preview again after loading.'),recipeText,saveRecipe,button('Load recipe',loadRecipe),field('Open recipe JSON',file))
  const add=button('Add track',()=>addTrack()),addOverlayButton=button('Add overlay',()=>addOverlay())
  work.addEventListener('input',e=>{if(e.target!==recipeText&&e.target!==file)clear()});work.addEventListener('change',e=>{if(e.target!==recipeText&&e.target!==file)clear()})
  const controls=el('div');controls.className='modular-part-actions';controls.append(preview,commit)
  work.append(field('Name',name),field('Category',category),group(field('Canvas width (px)',width),field('Canvas height (px)',height),field('Repeat count',count)),
    toggle('Custom output pivot',custom),pivotFields,toggle('Set collision rectangle',collisionSwitch),collFields,el('p','Tracks are independent rows from back to front. Native sockets determine each repeat step; use optional caps to finish the ends.'),list,add,el('p','Optional one-off overlays are placed above the repeating rows without changing their native pixels.'),overlayList,addOverlayButton,controls,pictures,details,status)
  const header=el('header');header.className='modular-header';header.append(el('h2','Repeat modular span'),button('Close',()=>dialog.close()))
  dialog.append(header,el('p','Change the length by repeating registered modules without stretching pixels. Set the output canvas to fit the desired length, then preview.'),work)
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();addTrack()
}
