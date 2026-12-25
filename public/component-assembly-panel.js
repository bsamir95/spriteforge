import { t as translate } from './i18n.js'

export function supportsComponentAssembly(a,sourceOnly=false){
  return Boolean(a&&a.width<=256&&a.height<=256&&a.frames?.length===1&&!a.skeleton&&!a.rigs?.length&&!a.styleFamily&&!a.directionSet&&!a.sceneStage&&!a.grid&&!a.tileset&&
    !Object.keys(a.frames[0].overrides??{}).length&&!a.layers.some(l=>l.hasMask||l.vector||l.attachment||l.blend!=='normal'||!Number.isInteger(l.x)||!Number.isInteger(l.y))&&(sourceOnly||a.layers.length<24))
}
export function openComponentAssembly({asset,assets,api,change,getVersion,sameProject,t=translate}){
  const el=(tag,value)=>{const node=document.createElement(tag);if(value!==undefined)node.textContent=t(value);return node}
  const field=(label,node)=>{const row=el('label',label);row.className='control';node.setAttribute('aria-label',t(label));row.append(node);return row}
  const button=(label,fn)=>{const b=el('button',label);b.type='button';b.onclick=fn;return b}
  const num=(value,min,max)=>Object.assign(el('input'),{type:'number',value,min,max,step:1,required:true})
  const dialog=el('dialog'), work=el('section'), status=el('p'), pictures=el('div'), layerList=el('fieldset')
  dialog.setAttribute('aria-label',t('Component assembly'));dialog.style.cssText='width:min(540px,92vw);max-height:85vh;overflow:auto'
  pictures.style.cssText='display:flex;flex-wrap:wrap;gap:8px';status.setAttribute('role','status')
  const sources=assets.filter(a=>supportsComponentAssembly(a,true)&&a.width===asset.width&&a.height===asset.height&&
    ['pixelScale','worldScale','tileSize','perspective'].every(k=>a[k]===undefined||asset[k]===undefined||a[k]===asset[k]))
  const source=el('select')
  source.append(...sources.map(a=>new Option(a.name,a.id)))
  source.value=asset.id
  const dx=num(0,-256,256),dy=num(0,-256,256),index=num(asset.layers.length,0,asset.layers.length)
  const initialVersion=getVersion()
  let approved=null
  const clear=()=>{approved=null;commit.disabled=true;pictures.replaceChildren();status.textContent=''}
  const safe=async fn=>{if(work.inert)return;work.inert=true;try{await fn()}catch(e){clear();status.textContent=e.message??String(e)}finally{work.inert=false}}
  const picked=()=>[...layerList.querySelectorAll('input:checked')].map(i=>i.value)
  const preview=button('Preview assembly',()=>safe(async()=>{
    clear()
    if(!sameProject()||getVersion()!==initialVersion)throw Error(t('Project changed; reopen Component assembly.'))
    if(![dx,dy,index].every(v=>v.reportValidity()))return
    const layerIds=picked()
    if(!layerIds.length||layerIds.length>8||asset.layers.length+layerIds.length>24)throw Error(t('Choose 1–8 layers, up to 24 total layers.'))
    const args={assetId:asset.id,sourceAssetId:source.value,layerIds,dx:dx.valueAsNumber,dy:dy.valueAsNumber,insertIndex:index.valueAsNumber,expectedVersion:initialVersion}
    const {result,version}=await api('component_assembly.preview',args)
    if(!dialog.open)return
    if(version!==initialVersion||getVersion()!==version||!sameProject())throw Error(t('Project changed; reopen Component assembly.'))
    for(const [data,label] of [[result.before,'Original appearance'],[result.after,'Effect preview']]){
      const f=el('figure');f.style.margin='0';const img=el('img')
      img.src='data:image/png;base64,'+data;img.alt=t(label);img.style.cssText='width:clamp(90px,24vw,172px);image-rendering:pixelated;background:#777'
      f.append(img,el('figcaption',label));pictures.append(f)
    }
    approved={...args,fingerprint:result.fingerprint}
    commit.disabled=false
    status.textContent=t('Copied layers: {copiedLayers}. Changed pixels: {changedPixels}. Total layers: {layerCount}.',result.metrics)
  }))
  const commit=button('Create assembled draft',()=>safe(async()=>{
    if(!approved)return
    if(!sameProject()||getVersion()!==initialVersion)throw Error(t('Project changed; reopen Component assembly.'))
    const checked=approved;clear()
    await change('component_assembly.apply',checked,true)
    dialog.close()
  }));commit.className='primary';commit.disabled=true
  function refreshLayers(){
    clear();layerList.replaceChildren(el('legend','Visible source layers'))
    const a=sources.find(a=>a.id===source.value)
    for(const layer of a?.layers.filter(l=>l.visible&&l.opacity>0)??[]){
      const box=el('input');box.type='checkbox';box.value=layer.id;box.setAttribute('aria-label',layer.name)
      const row=el('label');row.className='toggle';row.append(box,document.createTextNode(layer.name));layerList.append(row)
    }
  }
  source.addEventListener('change',refreshLayers)
  work.addEventListener('input',clear);work.addEventListener('change',clear)
  work.append(field('Source asset',source),layerList,field('X offset',dx),field('Y offset',dy),field('Layer insertion index (bottom = 0)',index),preview,commit,pictures)
  dialog.append(el('h2','Component assembly'),el('p','Copy selected editable layers into a new draft without scaling. Both original assets stay unchanged.'),
    el('p','Review pivot, native anchor and collision after assembly; they are not adjusted automatically.'),work,status,button('Close',()=>dialog.close()))
  dialog.addEventListener('close',()=>dialog.remove(),{once:true})
  document.body.append(dialog);dialog.showModal();refreshLayers()
}

// Unlike the single-source copy tool, this builder starts on a blank native
// canvas and composes an ordered recipe from multiple independent sources.
// Geometry, palette validation and compositing stay in the core service.
export function supportsModularAssembly(a){
  return supportsComponentAssembly(a,true)&&!a.terrainPath&&!a.direction&&!a.atlasId&&!a.clips?.length&&!a.poseLibrary?.length&&!a.gameSockets?.length&&
    Object.keys(a.frames[0]).every(k=>['duration','tag','overrides','layerOrder'].includes(k))&&a.layers.some(l=>l.visible&&l.opacity>0)
}
export function openModularAssembly({asset,assets,api,change,getVersion,sameProject,projectId,t=translate}){
  const sources=assets.filter(supportsModularAssembly)
  if(!sources.length)return
  const el=(tag,value)=>{const n=document.createElement(tag);if(value!==undefined)n.textContent=t(value);return n}
  const field=(label,node)=>{const row=el('label',label);row.className='control';node.setAttribute('aria-label',t(label));row.append(node);return row}
  const button=(label,fn)=>{const n=el('button',label);n.type='button';n.onclick=fn;return n}
  const num=(value,min,max)=>Object.assign(el('input'),{type:'number',value,min,max,step:1,required:true})
  const txt=(value,maxLength=96)=>Object.assign(el('input'),{type:'text',value,maxLength,required:true})
  const group=(...nodes)=>{const n=el('div');n.className='modular-fields';n.append(...nodes);return n}
  const dialog=el('dialog'),work=el('section'),status=el('p'),pictures=el('div'),list=el('div'),heading=el('h2','Modular construction')
  dialog.className='modular-dialog';dialog.setAttribute('aria-label',t('Modular construction'))
  work.className='modular-work';pictures.className='modular-pictures';status.setAttribute('role','status');status.className='modular-status'
  const name=txt(((asset?.name??t('Modular asset')).slice(0,72)+' · '+t('Assembly')).slice(0,96)),category=txt(asset?.category??'Props')
  const width=num(asset?.width??96,1,256),height=num(asset?.height??96,1,256)
  const pivotX=num(Math.floor(Number(width.value)/2),0,Number(width.value)),pivotY=num(Number(height.value),0,Number(height.value))
  const custom=Object.assign(el('input'),{type:'checkbox'}),collisionSwitch=Object.assign(el('input'),{type:'checkbox'})
  const toggle=(caption,box)=>{const n=el('label');n.className='toggle';n.append(box,document.createTextNode(t(caption)));return n}
  const pivotFields=group(field('Pivot X (px)',pivotX),field('Pivot Y (px)',pivotY));pivotFields.hidden=true
  const collX=num(0,0,255),collY=num(0,0,255),collW=num(1,1,256),collH=num(1,1,256)
  const collFields=group(field('Collision X (px)',collX),field('Collision Y (px)',collY),field('Collision width (px)',collW),field('Collision height (px)',collH));collFields.hidden=true
  const contactSwitch=Object.assign(el('input'),{type:'checkbox'})
  const contactRadius=num(3,1,8),contactMin=num(2,1,64)
  const contactFields=group(field('Socket contact radius (px)',contactRadius),field('Minimum touching pixels',contactMin));contactFields.hidden=true
  contactSwitch.onchange=()=>{contactFields.hidden=!contactSwitch.checked}
  const details=el('details');details.className='modular-recipe';details.append(el('summary','Reusable recipe (JSON)'))
  const recipeText=el('textarea');recipeText.setAttribute('aria-label',t('Recipe JSON'));recipeText.spellcheck=false;recipeText.rows=5
  const rows=[];let approved=null,busy=false
  const initialVersion=getVersion()
  const clear=()=>{approved=null;commit.disabled=true;saveRecipe.disabled=true;pictures.replaceChildren();status.textContent=''}
  const same=()=>sameProject()&&getVersion()===initialVersion
  const safe=async fn=>{if(busy)return;busy=true;work.inert=true;try{await fn()}catch(e){clear();const message=e.message??String(e),m=message.match(/^Attachment pixel contact too small: part (\d+) touches parent in (\d+) px; expected (\d+)$/);status.textContent=m?t('Attachment contact too small for part {index}: {pixels}/{minimum} pixels.',{index:m[1],pixels:m[2],minimum:m[3]}):t(message)}finally{busy=false;work.inert=false}}
  const verify=()=>{if(!same())throw Error(t('Project changed; reopen Modular construction.'))}
  const syncCanvas=()=>{
    pivotX.max=width.value;pivotY.max=height.value
    collX.max=Math.max(0,width.valueAsNumber-1);collY.max=Math.max(0,height.valueAsNumber-1)
    collW.max=width.value;collH.max=height.value
    if(!custom.checked){pivotX.value=Math.floor(width.valueAsNumber/2);pivotY.value=height.value}
  }
  width.addEventListener('input',syncCanvas);height.addEventListener('input',syncCanvas)
  custom.onchange=()=>{pivotFields.hidden=!custom.checked;syncCanvas()}
  collisionSwitch.onchange=()=>{collFields.hidden=!collisionSwitch.checked}
  const selectedLayers=row=>[...row.layers.querySelectorAll('input:checked')].map(n=>n.value)
  const sourceFor=row=>sources.find(a=>a.id===row.source.value)
  const descriptor=row=>sourceFor(row)?.modularComponent
  const compatible=(parent,child,parentSocket,socket)=>Boolean(parentSocket&&socket&&parentSocket.accepts.includes(child.kind)&&socket.accepts.includes(parent.kind))
  const replaceOptions=(select,entries,selected)=>{select.replaceChildren(new Option(t('Choose socket or part'),''),...entries.map(([v,label])=>new Option(label,v)));select.value=entries.some(([v])=>v===selected)?selected:''}
  function refreshAttachment(row){
    const child=descriptor(row),earlier=rows.slice(0,rows.indexOf(row)),parents=earlier.filter(p=>descriptor(p)?.sockets?.some(ps=>child?.sockets?.some(cs=>compatible(descriptor(p),child,ps,cs))))
    const previousParent=row.attachParent,oldParentSocket=row.parentSocket.value,oldSocket=row.childSocket.value
    replaceOptions(row.parentSelect,parents.map(p=>[p.key,t('Part {index}',{index:rows.indexOf(p)+1})+' · '+sourceFor(p).name]),previousParent?.key)
    row.attachParent=parents.find(p=>p.key===row.parentSelect.value)??null
    const parent=descriptor(row.attachParent??{source:{value:''}})
    const parentSockets=parent?.sockets?.filter(ps=>child?.sockets?.some(cs=>compatible(parent,child,ps,cs)))??[]
    replaceOptions(row.parentSocket,parentSockets.map(ps=>[ps.name,ps.name+' ('+ps.point.join(', ')+')']),oldParentSocket)
    const ps=parentSockets.find(ps=>ps.name===row.parentSocket.value),childSockets=child?.sockets?.filter(cs=>compatible(parent,child,ps,cs))??[]
    replaceOptions(row.childSocket,childSockets.map(cs=>[cs.name,cs.name+' ('+cs.point.join(', ')+')']),oldSocket)
    row.attachmentFields.hidden=!row.attach.checked;row.freeFields.hidden=row.attach.checked
    row.attach.disabled=!row.attach.checked&&!parents.length
    row.attachmentHint.textContent=child?t('Registered kind: {kind}.',child):t('Register component sockets before attaching this source.')
  }
  function validOrder(order){return order.every((r,i)=>!r.attach.checked||!r.attachParent||order.indexOf(r.attachParent)<i)}
  const swapped=(i,j)=>{const order=rows.slice();[order[i],order[j]]=[order[j],order[i]];return order}
  const updateOrder=()=>{
    rows.forEach(refreshAttachment)
    rows.forEach((r,index)=>{r.legend.textContent=t('Part {index}',{index:index+1});r.up.disabled=index===0||!validOrder(swapped(index,index-1));r.down.disabled=index===rows.length-1||!validOrder(swapped(index,index+1));r.remove.disabled=rows.length===1||rows.some(x=>x.attach.checked&&x.attachParent===r);list.append(r.box)})
    add.disabled=rows.length>=12
  }
  function move(row,step){const i=rows.indexOf(row),j=i+step;if(j<0||j>=rows.length||!validOrder(swapped(i,j)))return;[rows[i],rows[j]]=[rows[j],rows[i]];clear();updateOrder()}
  let nextKey=1
  function addPart(part){
    if(rows.length>=12)return
    const box=el('fieldset'),legend=el('legend'),layers=el('div'),source=el('select'),info=el('p')
    box.className='modular-part';layers.className='modular-layers';info.className='muted modular-source-info';box.append(legend)
    source.append(...sources.map(a=>new Option(`${a.name} (${a.width} × ${a.height})`,a.id)))
    source.value=part?.sourceAssetId??(sources.some(a=>a.id===asset?.id)?asset.id:sources[0].id)
    const partName=Object.assign(el('input'),{type:'text',value:part?.name??'',maxLength:96,placeholder:t('Optional part name')})
    const sx=num(part?.sourceAnchor?.[0]??0,0,256),sy=num(part?.sourceAnchor?.[1]??0,0,256)
    const x=num(part?.x??0,-256,256),y=num(part?.y??0,-256,256)
    const row={box,legend,source,layers,partName,sx,sy,x,y,key:String(nextKey++)}
    const attach=Object.assign(el('input'),{type:'checkbox',checked:Boolean(part?.attachment)}),parentSelect=el('select'),parentSocket=el('select'),childSocket=el('select'),attachmentHint=el('p')
    attachmentHint.className='muted modular-source-info'
    const attachmentFields=el('div');attachmentFields.className='modular-work';attachmentFields.append(field('Parent part',parentSelect),group(field('Parent socket',parentSocket),field('Child socket',childSocket)))
    const freeFields=el('div');freeFields.className='modular-work'
    Object.assign(row,{attach,parentSelect,parentSocket,childSocket,attachmentHint,attachmentFields,freeFields,attachParent:part?.attachment?rows[part.attachment.parentPart]:null})
    for(const [select,value] of [[parentSocket,part?.attachment?.parentSocket],[childSocket,part?.attachment?.socket]])if(value)select.append(new Option(value,value))
    parentSelect.onchange=()=>{row.attachParent=rows.find(p=>p.key===parentSelect.value)??null;clear();updateOrder()}
    parentSocket.onchange=()=>{clear();refreshAttachment(row)}
    attach.onchange=()=>{clear();updateOrder()}

    function refresh(picks){
      const a=sources.find(a=>a.id===source.value)
      layers.replaceChildren(el('strong','Visible source layers'))
      if(!a)return
      info.textContent=t('Source canvas: {width} × {height} px.',a)
      sx.max=a.width;sy.max=a.height
      for(const [index,layer] of a.layers.filter(l=>l.visible&&l.opacity>0).entries()){
        const cb=Object.assign(el('input'),{type:'checkbox',value:layer.id,checked:picks?picks.includes(layer.id):index<8})
        cb.setAttribute('aria-label',layer.name);const l=el('label');l.className='toggle';l.append(cb,document.createTextNode(layer.name));layers.append(l)
      }
    }
    source.onchange=()=>{sx.value=sy.value='0';refresh();clear();updateOrder()}
    const origin=button('Use source pivot',()=>{
      const a=sources.find(a=>a.id===source.value),p=a.pivot??[.5,1]
      sx.value=Math.round(p[0]*a.width);sy.value=Math.round(p[1]*a.height);clear()
    })
    const up=button('Move part up',()=>move(row,-1));const down=button('Move part down',()=>move(row,1))
    // Visual list is back → front: the last entry renders above the rest.
    const remove=button('Remove part',()=>{if(rows.length===1||rows.some(p=>p.attach.checked&&p.attachParent===row))return;rows.splice(rows.indexOf(row),1);box.remove();clear();updateOrder()})
    Object.assign(row,{up,down,remove})
    const actions=el('div');actions.className='modular-part-actions';actions.append(up,down,remove)
    freeFields.append(group(field('Source anchor X (px)',sx),field('Source anchor Y (px)',sy)),origin,group(field('Target X (px)',x),field('Target Y (px)',y)))
    box.append(field('Source asset',source),info,field('Optional part name',partName),layers,attachmentHint,toggle('Attach to an earlier part',attach),attachmentFields,freeFields,actions)
    rows.push(row);refresh(part?.layerIds);updateOrder();clear()
  }
  function collect(){
    syncCanvas()
    const needed=[name,category,width,height,...(custom.checked?[pivotX,pivotY]:[]),...(collisionSwitch.checked?[collX,collY,collW,collH]:[]),...(contactSwitch.checked?[contactRadius,contactMin]:[]),...rows.filter(r=>!r.attach.checked).flatMap(r=>[r.sx,r.sy,r.x,r.y])]
    if(!needed.every(n=>n.reportValidity()))return null
    const parts=rows.map((r,i)=>{
      const common={sourceAssetId:r.source.value,layerIds:selectedLayers(r),...(r.partName.value.trim()?{name:r.partName.value.trim()}:{})}
      if(!r.attach.checked)return {...common,x:r.x.valueAsNumber,y:r.y.valueAsNumber,sourceAnchor:[r.sx.valueAsNumber,r.sy.valueAsNumber]}
      const parentPart=rows.indexOf(r.attachParent)
      if(parentPart<0||parentPart>=i||!r.parentSocket.value||!r.childSocket.value)throw Error(t('Choose compatible sockets on both parts.'))
      return {...common,attachment:{parentPart,parentSocket:r.parentSocket.value,socket:r.childSocket.value}}
    })
    if(parts.some(p=>!p.layerIds.length||p.layerIds.length>8)||parts.reduce((n,p)=>n+p.layerIds.length,0)>24)throw Error(t('Choose 1–8 layers per part, up to 24 layers in total.'))
    const result={name:name.value.trim(),category:category.value.trim(),width:width.valueAsNumber,height:height.valueAsNumber,
      pivot:[pivotX.valueAsNumber,pivotY.valueAsNumber],parts}
    if(contactSwitch.checked){if(!parts.some(p=>p.attachment))throw Error(t('Choose at least one named attachment before verifying pixel contact'));result.contactGuard={radius:contactRadius.valueAsNumber,minPixels:contactMin.valueAsNumber}}
    if(collisionSwitch.checked){const [x,y,w,h]=[collX,collY,collW,collH].map(n=>n.valueAsNumber);if(x+w>result.width||y+h>result.height)throw Error(t('Collision must fit inside the output canvas.'));result.collision={x,y,width:w,height:h}}
    return result
  }
  function loadRecipe(){
    try{
      verify();const envelope=JSON.parse(recipeText.value)
      if(envelope?.format!=='spriteforge.modular-assembly.recipe.v1'||envelope.projectId!==projectId)throw Error(t('This recipe belongs to a different project.'))
      const r=envelope.recipe
      const int=(v,min,max)=>Number.isInteger(v)&&v>=min&&v<=max
      const pair=(v,w,h)=>Array.isArray(v)&&v.length===2&&int(v[0],0,w)&&int(v[1],0,h)
      const known=(ob,keys)=>ob&&typeof ob==='object'&&!Array.isArray(ob)&&Object.keys(ob).every(k=>keys.includes(k))
      const text=(v)=>typeof v==='string'&&v.trim().length>0&&v.length<=96
      if(!known(r,['name','width','height','category','pivot','collision','parts','contactGuard'])||!text(r.name)||!int(r.width,1,256)||!int(r.height,1,256)||r.category!==undefined&&!text(r.category)||r.pivot!==undefined&&!pair(r.pivot,r.width,r.height)||!Array.isArray(r.parts)||r.parts.length<1||r.parts.length>12)throw Error()
      if(r.collision!==undefined){const c=r.collision;if(!known(c,['x','y','width','height'])||!int(c.x,0,r.width-1)||!int(c.y,0,r.height-1)||!int(c.width,1,r.width-c.x)||!int(c.height,1,r.height-c.y))throw Error()}
      if(r.contactGuard!==undefined){const g=r.contactGuard;if(!known(g,['radius','minPixels'])||!int(g.radius,1,8)||!int(g.minPixels,1,64)||!r.parts.some(p=>p?.attachment))throw Error()}
      let total=0
      for(const [i,p] of r.parts.entries()){
        const a=sources.find(a=>a.id===p?.sourceAssetId)
        if(!known(p,['sourceAssetId','layerIds','x','y','sourceAnchor','name','attachment'])||!a||p.name!==undefined&&!text(p.name)||!Array.isArray(p.layerIds)||!p.layerIds.length||p.layerIds.length>8||new Set(p.layerIds).size!==p.layerIds.length||!p.layerIds.every(id=>a.layers.some(l=>l.id===id&&l.visible&&l.opacity>0)))throw Error()
        if(p.attachment!==undefined){const at=p.attachment;if(p.x!==undefined||p.y!==undefined||p.sourceAnchor!==undefined||!known(at,['parentPart','parentSocket','socket'])||!int(at.parentPart,0,i-1))throw Error();const parent=sources.find(a=>a.id===r.parts[at.parentPart].sourceAssetId)?.modularComponent,child=a.modularComponent,ps=parent?.sockets?.find(s=>s.name===at.parentSocket),cs=child?.sockets?.find(s=>s.name===at.socket);if(!compatible(parent,child,ps,cs))throw Error()}
        else if(!int(p.x,-256,256)||!int(p.y,-256,256)||p.sourceAnchor!==undefined&&!pair(p.sourceAnchor,a.width,a.height))throw Error()
        total+=p.layerIds.length
      }
      if(total>24)throw Error()
      name.value=r.name;category.value=r.category??'Props';width.value=r.width;height.value=r.height
      custom.checked=Boolean(r.pivot);pivotFields.hidden=!custom.checked;syncCanvas();if(r.pivot){pivotX.value=r.pivot[0];pivotY.value=r.pivot[1]}
      collisionSwitch.checked=Boolean(r.collision);collFields.hidden=!collisionSwitch.checked
      if(r.collision){const c=r.collision;[collX.value,collY.value,collW.value,collH.value]=[c.x,c.y,c.width,c.height]}
      contactSwitch.checked=Boolean(r.contactGuard);contactFields.hidden=!contactSwitch.checked;contactRadius.value=r.contactGuard?.radius??3;contactMin.value=r.contactGuard?.minPixels??2
      list.replaceChildren();rows.length=0;for(const p of r.parts)addPart(p);clear();status.textContent=t('Recipe loaded. Preview before creating a draft.')
    }catch(error){clear();status.textContent=error.message===t('This recipe belongs to a different project.')||error.message===t('Project changed; reopen Modular construction.')?error.message:t('Invalid recipe or source layers are missing in this project.')}
  }
  const preview=button('Preview modular asset',()=>safe(async()=>{
    clear();verify();const recipe=collect();if(!recipe)return
    const args={recipe,expectedVersion:initialVersion};const {result,version}=await api('modular_assembly.preview',args)
    if(!dialog.open)return;verify();if(version!==initialVersion)throw Error(t('Project changed; reopen Modular construction.'))
    const figure=el('figure'),img=el('img');img.src='data:image/png;base64,'+result.data;img.alt=t('Native composite preview');img.style.width=recipe.width+'px';img.style.height=recipe.height+'px'
    const caption=el('figcaption',t('Native composite: {width} × {height} px (1×).',recipe));figure.append(img,caption);pictures.append(figure)
    if(result.partPlacements?.some(p=>p.attachment)){const resolved=el('ul');resolved.className='modular-resolved';for(const p of result.partPlacements.filter(p=>p.attachment))resolved.append(el('li',t('Part {index}: resolved origin ({x}, {y}).',{index:p.partIndex+1,x:p.origin[0],y:p.origin[1]})));pictures.append(resolved)}
    if(result.metrics.attachmentContacts?.length){const checked=el('ul');checked.className='modular-resolved';for(const c of result.metrics.attachmentContacts)checked.append(el('li',t('Part {index}: {pixels} touching pixels at the socket.',{index:c.partIndex+1,pixels:c.contactPixels})));pictures.append(checked)}
    recipeText.value=JSON.stringify({format:'spriteforge.modular-assembly.recipe.v1',projectId,recipe:result.recipe},null,2)
    approved={...args,fingerprint:result.fingerprint,recipeText:recipeText.value};commit.disabled=false;saveRecipe.disabled=false
    status.textContent=t('Parts: {partCount}. Layers: {layerCount}. Visible pixels: {visiblePixels}.',result.metrics)
  }))
  const commit=button('Create modular draft',()=>safe(async()=>{
    if(!approved)return;verify();const {recipeText:_,...args}=approved;clear();await change('modular_assembly.apply',args,true);dialog.close()
  }));commit.className='primary';commit.disabled=true
  const saveRecipe=button('Download reviewed recipe',()=>{
    if(!approved)return
    try{verify();const a=el('a'),url=URL.createObjectURL(new Blob([approved.recipeText],{type:'application/json'}));a.href=url;a.download='modular-assembly.recipe.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),2000)}catch(e){clear();status.textContent=e.message}
  });saveRecipe.disabled=true
  const recipeFile=Object.assign(el('input'),{type:'file',accept:'.json,application/json'});recipeFile.setAttribute('aria-label',t('Open recipe JSON'))
  recipeFile.onchange=async()=>{const f=recipeFile.files?.[0];if(!f)return;try{if(f.size>65536)throw Error();recipeText.value=await f.text();if(dialog.open)loadRecipe()}catch{if(dialog.open){clear();status.textContent=t('Invalid recipe or source layers are missing in this project.')}}finally{recipeFile.value=''}}
  const add=button('Add part',()=>addPart())
  work.addEventListener('input',event=>{if(event.target!==recipeText&&event.target!==recipeFile)clear()})
  work.addEventListener('change',event=>{if(event.target!==recipeText&&event.target!==recipeFile)clear()})
  details.append(el('p','This recipe references the original project and its source layers. Preview again after loading.'),recipeText,saveRecipe,button('Load recipe',loadRecipe),field('Open recipe JSON',recipeFile))
  const controls=el('div');controls.className='modular-part-actions';controls.append(preview,commit)
  work.append(el('p','Use up to 12 parts and 24 layers. Review pivot and collision before use in a scene.'),field('Name',name),field('Category',category),group(field('Canvas width (px)',width),field('Canvas height (px)',height)),
    toggle('Custom output pivot',custom),pivotFields,toggle('Set collision rectangle',collisionSwitch),collFields,toggle('Verify attachment pixel contact',contactSwitch),contactFields,
    el('p','Parts are listed from back to front. Target X/Y position the selected source anchor at exact native pixels.'),list,add,controls,pictures,details,status)
  const header=el('header');header.className='modular-header';header.append(heading,button('Close',()=>dialog.close()))
  dialog.append(header,el('p','Combine reusable parts into one editable asset without scaling or altering the sources.'),work)
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();addPart()
}

// Author the reusable component identity and sockets; metadata only, no pixel mutation.
export function openModularComponent({asset,api,change,getVersion,sameProject,t=translate}){
  if(!supportsModularAssembly(asset))return
  const el=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=t(text);return n}
  const field=(label,node)=>{const n=el('label',label);n.className='control';node.setAttribute('aria-label',t(label));n.append(node);return n}
  const button=(label,fn)=>{const n=el('button',label);n.type='button';n.onclick=fn;return n}
  const input=(value='',maxLength=96)=>Object.assign(el('input'),{type:'text',value,maxLength,required:true})
  const num=(value,max)=>Object.assign(el('input'),{type:'number',value,min:0,max,step:1,required:true})
  const dialog=el('dialog'),work=el('section'),status=el('p'),list=el('div'),picture=el('div'),canvas=el('div'),image=el('img'),marks=el('div')
  dialog.className='modular-dialog';dialog.setAttribute('aria-label',t('Component sockets'));work.className='modular-work';status.setAttribute('role','status')
  picture.className='modular-pictures';canvas.className='modular-source-canvas';marks.className='modular-socket-marks';image.alt=t('Native source preview');image.style.width=asset.width+'px';image.style.height=asset.height+'px';canvas.style.width=asset.width+'px';canvas.style.height=asset.height+'px';canvas.append(image,marks);picture.append(canvas)
  const definition=asset.modularComponent,kind=input(definition?.kind??''),zoom=el('select');zoom.append(...[1,2,4,8].map(v=>new Option(v+'×',String(v))));zoom.value=String(Math.max(asset.width,asset.height)<=64?4:Math.max(asset.width,asset.height)<=128?2:1)
  let selected=null,busy=false;const rows=[],initialVersion=getVersion()
  const verify=()=>{if(!sameProject()||getVersion()!==initialVersion)throw Error(t('Project changed; reopen Component sockets.'))}
  const sync=()=>{
    const scale=Number(zoom.value);canvas.style.width=image.style.width=asset.width*scale+'px';canvas.style.height=image.style.height=asset.height*scale+'px';
    add.disabled=rows.length===16;marks.replaceChildren()
    for(const [i,r] of rows.entries()){
      r.legend.textContent=t('Socket {index}',{index:i+1});r.select.textContent=t(r===selected?'Selected socket':'Select socket');r.select.disabled=r===selected
      const x=r.x.valueAsNumber,y=r.y.valueAsNumber;if(!Number.isFinite(x)||!Number.isFinite(y))continue
      const mark=el('span',String(i+1));mark.className='modular-socket-mark';mark.style.left=x*scale+'px';mark.style.top=y*scale+'px';mark.dataset.active=String(r===selected);marks.append(mark)
    }
  }
  function addRow(s){
    if(rows.length===16)return
    const box=el('fieldset'),legend=el('legend'),name=input(s?.name??'socket-'+(rows.length+1),64),x=num(s?.point?.[0]??Math.floor(asset.width/2),asset.width),y=num(s?.point?.[1]??Math.floor(asset.height/2),asset.height),accepts=input(s?.accepts?.join(', ')??'',800)
    box.className='modular-part';const r={box,legend,name,x,y,accepts};r.select=button('Select socket',()=>{selected=r;sync()});const remove=button('Remove socket',()=>{rows.splice(rows.indexOf(r),1);box.remove();if(selected===r)selected=rows.at(0)??null;sync()})
    const pair=el('div');pair.className='modular-fields';pair.append(field('Socket X (px)',x),field('Socket Y (px)',y));const actions=el('div');actions.className='modular-part-actions';actions.append(r.select,remove)
    box.append(legend,field('Socket name',name),pair,field('Accepts component kinds (comma separated)',accepts),actions)
    rows.push(r);list.append(box);selected=r;box.addEventListener('focusin',()=>{selected=r;sync()});box.addEventListener('input',sync);sync()
  }
  canvas.addEventListener('click',event=>{if(!selected)return;const b=canvas.getBoundingClientRect();selected.x.value=Math.max(0,Math.min(asset.width-1,Math.floor((event.clientX-b.left)/Number(zoom.value))));selected.y.value=Math.max(0,Math.min(asset.height-1,Math.floor((event.clientY-b.top)/Number(zoom.value))));sync()})
  const add=button('Add socket',()=>addRow());zoom.onchange=sync
  const save=async(value)=>{
    if(busy)return;busy=true;work.inert=true
    try{verify();await change('modular_component.register',{assetId:asset.id,definition:value,expectedVersion:initialVersion});dialog.close()}catch(e){status.textContent=t(e.message??String(e))}finally{busy=false;work.inert=false}
  }
  const commit=button('Save component sockets',()=>{
    if(![kind,...rows.flatMap(r=>[r.name,r.x,r.y,r.accepts])].every(n=>n.reportValidity()))return
    const sockets=rows.map(r=>({name:r.name.value.trim(),point:[r.x.valueAsNumber,r.y.valueAsNumber],accepts:r.accepts.value.split(',').map(x=>x.trim()).filter(Boolean)}))
    if(!kind.value.trim()||sockets.some(s=>!/^[a-zA-Z0-9_-]{1,64}$/.test(s.name)||s.name==='__proto__'||s.accepts.length<1||s.accepts.length>8||s.accepts.some(k=>k.length>96)||new Set(s.accepts).size!==s.accepts.length)||new Set(sockets.map(s=>s.name)).size!==sockets.length){status.textContent=t('Enter unique socket names and 1–8 accepted kinds per socket.');return}
    save({kind:kind.value.trim(),sockets})
  });commit.className='primary'
  const removeDefinition=button('Clear component definition',()=>save(null));removeDefinition.disabled=!definition
  const actions=el('div');actions.className='modular-part-actions';actions.append(commit,removeDefinition)
  work.append(field('Component kind',kind),el('p','Select a socket, then click its exact native pixel on the source or enter X/Y. Both parts must accept each other’s kinds.'),field('Source preview zoom',zoom),picture,list,add,actions,status)
  const header=el('header');header.className='modular-header';header.append(el('h2','Component sockets'),button('Close',()=>dialog.close()));dialog.append(header,el('p','Define reusable connection points without changing source pixels.'),work)
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal()
  for(const s of definition?.sockets??[])addRow(s);sync()
  api('render.preview',{assetId:asset.id}).then(({result,version})=>{if(dialog.open&&version===initialVersion)image.src='data:image/png;base64,'+result.data}).catch(e=>{if(dialog.open)status.textContent=t(e.message??String(e))})
}
