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
  const details=el('details');details.className='modular-recipe';details.append(el('summary','Reusable recipe (JSON)'))
  const recipeText=el('textarea');recipeText.setAttribute('aria-label',t('Recipe JSON'));recipeText.spellcheck=false;recipeText.rows=5
  const rows=[];let approved=null,busy=false
  const initialVersion=getVersion()
  const clear=()=>{approved=null;commit.disabled=true;saveRecipe.disabled=true;pictures.replaceChildren();status.textContent=''}
  const same=()=>sameProject()&&getVersion()===initialVersion
  const safe=async fn=>{if(busy)return;busy=true;work.inert=true;try{await fn()}catch(e){clear();status.textContent=t(e.message??String(e))}finally{busy=false;work.inert=false}}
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
  const updateOrder=()=>{
    rows.forEach((r,index)=>{r.legend.textContent=t('Part {index}',{index:index+1});r.up.disabled=index===0;r.down.disabled=index===rows.length-1;r.remove.disabled=rows.length===1;list.append(r.box)})
    add.disabled=rows.length>=12
  }
  function move(row,step){const i=rows.indexOf(row),j=i+step;if(j<0||j>=rows.length)return;[rows[i],rows[j]]=[rows[j],rows[i]];clear();updateOrder()}
  function addPart(part){
    if(rows.length>=12)return
    const box=el('fieldset'),legend=el('legend'),layers=el('div'),source=el('select'),info=el('p')
    box.className='modular-part';layers.className='modular-layers';info.className='muted modular-source-info';box.append(legend)
    source.append(...sources.map(a=>new Option(`${a.name} (${a.width} × ${a.height})`,a.id)))
    source.value=part?.sourceAssetId??(sources.some(a=>a.id===asset?.id)?asset.id:sources[0].id)
    const partName=Object.assign(el('input'),{type:'text',value:part?.name??'',maxLength:96,placeholder:t('Optional part name')})
    const sx=num(part?.sourceAnchor?.[0]??0,0,256),sy=num(part?.sourceAnchor?.[1]??0,0,256)
    const x=num(part?.x??0,-256,256),y=num(part?.y??0,-256,256)
    const row={box,legend,source,layers,partName,sx,sy,x,y}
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
    source.onchange=()=>{sx.value=sy.value='0';refresh();clear()}
    const origin=button('Use source pivot',()=>{
      const a=sources.find(a=>a.id===source.value),p=a.pivot??[.5,1]
      sx.value=Math.round(p[0]*a.width);sy.value=Math.round(p[1]*a.height);clear()
    })
    const up=button('Move part up',()=>move(row,-1));const down=button('Move part down',()=>move(row,1))
    // Visual list is back → front: the last entry renders above the rest.
    const remove=button('Remove part',()=>{if(rows.length===1)return;rows.splice(rows.indexOf(row),1);box.remove();clear();updateOrder()})
    Object.assign(row,{up,down,remove})
    const actions=el('div');actions.className='modular-part-actions';actions.append(up,down,remove)
    box.append(field('Source asset',source),info,field('Optional part name',partName),layers,
      group(field('Source anchor X (px)',sx),field('Source anchor Y (px)',sy)),origin,
      group(field('Target X (px)',x),field('Target Y (px)',y)),actions)
    rows.push(row);refresh(part?.layerIds);updateOrder();clear()
  }
  function collect(){
    syncCanvas()
    const needed=[name,category,width,height,...(custom.checked?[pivotX,pivotY]:[]),...(collisionSwitch.checked?[collX,collY,collW,collH]:[]),...rows.flatMap(r=>[r.sx,r.sy,r.x,r.y])]
    if(!needed.every(n=>n.reportValidity()))return null
    const parts=rows.map(r=>({sourceAssetId:r.source.value,layerIds:selectedLayers(r),x:r.x.valueAsNumber,y:r.y.valueAsNumber,
      sourceAnchor:[r.sx.valueAsNumber,r.sy.valueAsNumber],...(r.partName.value.trim()?{name:r.partName.value.trim()}:{})}))
    if(parts.some(p=>!p.layerIds.length||p.layerIds.length>8)||parts.reduce((n,p)=>n+p.layerIds.length,0)>24)throw Error(t('Choose 1–8 layers per part, up to 24 layers in total.'))
    const result={name:name.value.trim(),category:category.value.trim(),width:width.valueAsNumber,height:height.valueAsNumber,
      pivot:[pivotX.valueAsNumber,pivotY.valueAsNumber],parts}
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
      if(!known(r,['name','width','height','category','pivot','collision','parts'])||!text(r.name)||!int(r.width,1,256)||!int(r.height,1,256)||r.category!==undefined&&!text(r.category)||r.pivot!==undefined&&!pair(r.pivot,r.width,r.height)||!Array.isArray(r.parts)||r.parts.length<1||r.parts.length>12)throw Error()
      if(r.collision!==undefined){const c=r.collision;if(!known(c,['x','y','width','height'])||!int(c.x,0,r.width-1)||!int(c.y,0,r.height-1)||!int(c.width,1,r.width-c.x)||!int(c.height,1,r.height-c.y))throw Error()}
      let total=0
      for(const p of r.parts){const a=sources.find(a=>a.id===p?.sourceAssetId);if(!known(p,['sourceAssetId','layerIds','x','y','sourceAnchor','name'])||!a||!int(p.x,-256,256)||!int(p.y,-256,256)||p.sourceAnchor!==undefined&&!pair(p.sourceAnchor,a.width,a.height)||p.name!==undefined&&!text(p.name)||!Array.isArray(p.layerIds)||!p.layerIds.length||p.layerIds.length>8||new Set(p.layerIds).size!==p.layerIds.length||!p.layerIds.every(id=>a.layers.some(l=>l.id===id&&l.visible&&l.opacity>0)))throw Error();total+=p.layerIds.length}
      if(total>24)throw Error()
      name.value=r.name;category.value=r.category??'Props';width.value=r.width;height.value=r.height
      custom.checked=Boolean(r.pivot);pivotFields.hidden=!custom.checked;syncCanvas();if(r.pivot){pivotX.value=r.pivot[0];pivotY.value=r.pivot[1]}
      collisionSwitch.checked=Boolean(r.collision);collFields.hidden=!collisionSwitch.checked
      if(r.collision){const c=r.collision;[collX.value,collY.value,collW.value,collH.value]=[c.x,c.y,c.width,c.height]}
      list.replaceChildren();rows.length=0;for(const p of r.parts)addPart(p);clear();status.textContent=t('Recipe loaded. Preview before creating a draft.')
    }catch(error){clear();status.textContent=error.message===t('This recipe belongs to a different project.')||error.message===t('Project changed; reopen Modular construction.')?error.message:t('Invalid recipe or source layers are missing in this project.')}
  }
  const preview=button('Preview modular asset',()=>safe(async()=>{
    clear();verify();const recipe=collect();if(!recipe)return
    const args={recipe,expectedVersion:initialVersion};const {result,version}=await api('modular_assembly.preview',args)
    if(!dialog.open)return;verify();if(version!==initialVersion)throw Error(t('Project changed; reopen Modular construction.'))
    const figure=el('figure'),img=el('img');img.src='data:image/png;base64,'+result.data;img.alt=t('Native composite preview');img.style.width=recipe.width+'px';img.style.height=recipe.height+'px'
    figure.append(img,el('figcaption',t('Native composite: {width} × {height} px (1×).',recipe)));pictures.append(figure)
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
    toggle('Custom output pivot',custom),pivotFields,toggle('Set collision rectangle',collisionSwitch),collFields,
    el('p','Parts are listed from back to front. Target X/Y position the selected source anchor at exact native pixels.'),list,add,controls,pictures,details,status)
  const header=el('header');header.className='modular-header';header.append(heading,button('Close',()=>dialog.close()))
  dialog.append(header,el('p','Combine reusable parts into one editable asset without scaling or altering the sources.'),work)
  dialog.addEventListener('close',()=>dialog.remove(),{once:true});document.body.append(dialog);dialog.showModal();addPart()
}
