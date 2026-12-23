import { t, errorText } from './i18n.js'

// This panel authors world-pixel coordinates, not tile cells. Rendering,
// validation and replay remain entirely in terrain.path.*.
export function openCurvePath({ dialog, esc, api, change, download, s, selectedAsset, preview }) {
  const q=key=>esc(t(key)), btn=(key,label)=>'<button type="button" data-curve-path="'+key+'">'+q(label)+'</button>'
  const numeric=(name,label,value,min,max)=>'<label class="control">'+q(label)+'<input type="number" name="'+name+'" value="'+value+'" min="'+min+'" max="'+max+'" step="1" required></label>'
  const sources=s.p.assets.filter(a=>a.width===32&&a.height===32&&a.frames?.length===1&&!a.grid&&!a.tileset&&!a.sceneStage)
  const options='<option value="">'+q('Choose a source texture')+'</option>'+sources.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.name)+'</option>').join('')
  const sourceSelect=(name,label,multi=false)=>'<label class="control">'+q(label)+'<select name="'+name+'" '+(multi?'multiple size="3"':'')+'>'+ (multi?options.replace(/<option value="">.*?<\/option>/,''):options)+'</select></label>'
  const original=selectedAsset?.terrainPath ? selectedAsset : undefined
  const project=s.projectId
  let pinned=original, working=false, accepted, drag, index=0, undo=[]
  let recipe=structuredClone(original?.terrainPath.recipe??{width:320,height:192,seed:97,edgeStrength:1,paths:[[{x:24,y:145,width:18},{x:108,y:90,width:24},{x:204,y:120,width:30},{x:296,y:38,width:18}]]})
  dialog('Curve Path Studio','map',
    '<p class="muted">'+q('Draw a curved pixel path using two opaque seamless 32 × 32 project textures. The result is an editable raster with two layers, not a native tilemap or a collision map.')+'</p>'+
    (original?'<p id="path-pinned-note" class="muted">'+q('Rebuild from pinned textures and saved geometry, not from any manual raster edits.')+' '+esc(original.name)+'</p>':'')+
    '<div class="split">'+sourceSelect('pathForeground','Path material')+sourceSelect('pathBackground','Ground material')+'</div>'+
    '<div class="path-source-preview"><img id="path-front-preview" hidden alt="'+q('Path material')+'"><img id="path-back-preview" hidden alt="'+q('Ground material')+'"></div>'+
    '<details id="path-alternates"><summary>'+q('Optional material alternatives')+'</summary><p class="muted">'+q('Choose up to three seam-compatible alternate textures for each material.')+'</p>'+
    '<div class="split">'+sourceSelect('pathForegroundAlternates','Path alternate textures',true)+sourceSelect('pathBackgroundAlternates','Ground alternate textures',true)+'</div></details>'+
    '<p id="path-source-note" class="muted"></p>'+
    '<div class="split">'+numeric('pathWidth','Width · px',recipe.width,32,1024)+numeric('pathHeight','Height · px',recipe.height,32,1024)+numeric('pathSeed','Seed',recipe.seed??97,0,2147483647)+
    '<label class="control">'+q('Terrain edges')+'<select name="pathEdge"><option value="0">'+q('Classic')+'</option><option value="1">'+q('Natural')+'</option><option value="2">'+q('Strong')+'</option></select></label></div>'+
    '<label class="control">'+q('Existing path accent color (optional)')+'<input name="pathContact" maxlength="7" pattern="#[0-9A-Fa-f]{6}" placeholder="#94775c"></label>'+
    '<div class="split"><label class="control">'+q('Path branch')+'<select name="pathBranch"></select></label>'+numeric('pathPointWidth','New point width · px',24,6,64)+'</div>'+
    '<div class="row path-actions">'+btn('branch','Add path branch')+btn('removeBranch','Remove path branch')+btn('addPoint','Add control point')+btn('undo','Undo path edit')+btn('preview','Preview curved path')+'</div>'+
    '<label class="toggle"><input type="checkbox" name="pathShowHandles" checked>'+q('Show path controls')+'</label>'+
    '<p class="muted">'+q('Click or tap the image to append a point to the selected branch. Drag its handles or edit coordinates and width below. The line shows controls, not the rendered path.')+'</p>'+
    '<p id="path-stale" class="muted" role="status"></p><div id="path-stage" class="curve-path-stage"><img id="path-render" hidden alt="'+q('Rendered path')+'"><svg id="path-handles" aria-label="'+q('Path control points')+'"></svg></div>'+
    '<div id="path-point-list" aria-label="'+q('Path control points')+'"></div>'+
    '<div class="row path-actions">'+
    '<label class="control">'+q('Asset name')+'<input name="pathName" maxlength="96" value="'+esc(original?original.name.slice(0,90)+' copy':'Curved nature path')+'"></label>'+btn('save','Save path copy')+btn('export','Download path ZIP')+'</div>'+
    '<p id="path-qa" class="muted"></p><p id="path-status" role="status" aria-live="polite"></p>',undefined,undefined,true)
  const form=document.querySelector('#dialog-title').closest('form'),$=sel=>form.querySelector(sel),e=form.elements
  const stage=$('#path-stage'),render=$('#path-render'),overlay=$('#path-handles')
  const active=()=>form.isConnected&&form.closest('dialog')?.open&&s.projectId===project
  const status=(message)=>{if(active())$('#path-status').textContent=message}
  const selectSources=[e.pathForeground,e.pathBackground,e.pathForegroundAlternates,e.pathBackgroundAlternates]
  function snapshot(){return {recipe:structuredClone(recipe),index}}
  function changed(old) {
    if(JSON.stringify(old.recipe)!==JSON.stringify(recipe)){
      undo.push(old);if(undo.length>32)undo.shift()
      accepted=undefined;status(t('Path changed. Preview again.'));$('#path-qa').textContent=''
    }
    controls()
  }
  function controls(){
    if(!active())return
    for(const el of form.querySelectorAll('input,select,[data-curve-path],[data-path-remove]'))el.disabled=working
    for(const el of selectSources)el.disabled=working||Boolean(pinned)
    $('#path-alternates').hidden=Boolean(pinned)
    const hasSource=pinned||Boolean(e.pathForeground.value&&e.pathBackground.value&&e.pathForeground.value!==e.pathBackground.value)
    const ready=accepted&&accepted.version===s.version
    for(const button of form.querySelectorAll('[data-curve-path]')){
      const key=button.dataset.curvePath
      button.disabled=working||
        key==='preview'&&!hasSource||
        ['save','export'].includes(key)&&!ready||
        key==='undo'&&!undo.length||
        key==='branch'&&(recipe.paths.length>=16||nodeCount()>=127)||
        key==='removeBranch'&&recipe.paths.length<=1||
        key==='addPoint'&&(recipe.paths[index]?.length>=32||nodeCount()>=128)
    }
    for(const b of form.querySelectorAll('[data-path-remove]'))b.disabled=working||recipe.paths[index].length<=2
    $('#path-stale').textContent=!accepted && !render.hidden ? t('Path changed. Preview again.') : ''
    $('#path-source-note').textContent=pinned?'':t(sources.length<2?'Import or draw two 32 × 32 textures in the project first.':'The two materials must be different, opaque and seamless; preview verifies them.')
  }
  const nodeCount=()=>recipe.paths.reduce((n,path)=>n+path.length,0)
  function settings(){
    e.pathWidth.value=recipe.width;e.pathHeight.value=recipe.height;e.pathSeed.value=recipe.seed??97;e.pathEdge.value=String(recipe.edgeStrength??1);e.pathContact.value=recipe.contact?.color??''
  }
  function svg(tag,attrs){
    const node=document.createElementNS('http://www.w3.org/2000/svg',tag)
    for(const [k,v] of Object.entries(attrs))node.setAttribute(k,v)
    return node
  }
  function drawHandles(){
    stage.style.aspectRatio=recipe.width+'/'+recipe.height
    stage.style.maxWidth=recipe.width*2+'px'
    overlay.setAttribute('viewBox','0 0 '+recipe.width+' '+recipe.height)
    overlay.replaceChildren()
    recipe.paths.forEach((path,j)=>{
      overlay.append(svg('polyline',{points:path.map(p=>p.x+','+p.y).join(' '),class:j===index?'path-selected':'path-other'}))
      if(j===index)path.forEach((p,i)=>overlay.append(svg('circle',{cx:p.x,cy:p.y,r:Math.max(3,recipe.width/80),class:'path-handle','data-handle':i})))
    })
  }
  function showPoints(){
    e.pathBranch.replaceChildren(...recipe.paths.map((_,i)=>new Option(t('Branch {number}',{number:i+1}),String(i),false,i===index)))
    const list=$('#path-point-list')
    list.innerHTML=recipe.paths[index].map((p,i)=>'<div class="curve-point-row"><strong>'+q('Point')+' '+(i+1)+'</strong>'+
      ['x','y','width'].map((k)=>'<label class="control">'+(k==='width'?q('Width · px'):k.toUpperCase())+
      '<input aria-label="'+esc(t('Point {number} {coordinate}',{number:i+1,coordinate:k==='width'?t('Width · px'):k.toUpperCase()}))+'" type="number" step="1" min="'+(k==='width'?6:0)+'" max="'+(k==='width'?64:k==='x'?recipe.width-1:recipe.height-1)+'" value="'+p[k]+'" data-point="'+i+'" data-coordinate="'+k+'"></label>').join('')+
      '<button type="button" data-path-remove="'+i+'" aria-label="'+esc(t('Remove point {number}',{number:i+1}))+'">'+q('Remove')+'</button></div>').join('')
    drawHandles();controls()
  }
  function location(event){
    const rect=overlay.getBoundingClientRect()
    return {x:Math.max(0,Math.min(recipe.width-1,Math.round((event.clientX-rect.left)/rect.width*recipe.width))),
      y:Math.max(0,Math.min(recipe.height-1,Math.round((event.clientY-rect.top)/rect.height*recipe.height)))}
  }
  function append(point) {
    if(recipe.paths[index].length>=32||nodeCount()>=128||!e.pathPointWidth.reportValidity())return
    const width=Number(e.pathPointWidth.value)
    const last=recipe.paths[index].at(-1)
    if(last?.x===point.x&&last?.y===point.y)return
    const old=snapshot();recipe.paths[index].push({...point,width});changed(old);showPoints()
  }
  overlay.addEventListener('pointerdown',event=>{
    if(working||event.button!==0)return
    event.preventDefault()
    const handle=event.target.closest('[data-handle]')
    if(handle){
      drag={id:event.pointerId,point:Number(handle.dataset.handle),before:snapshot()}
      overlay.setPointerCapture(event.pointerId)
    }else append(location(event))
  })
  overlay.addEventListener('pointermove',event=>{
    if(drag?.id!==event.pointerId)return
    const p=recipe.paths[index][drag.point],loc=location(event)
    Object.assign(p,loc);drawHandles()
    for(const k of ['x','y'])form.querySelector('[data-point="'+drag.point+'"][data-coordinate="'+k+'"]').value=p[k]
  })
  function finish(event){
    if(drag?.id!==event.pointerId)return
    const old=drag.before;drag=undefined;changed(old);showPoints()
  }
  overlay.addEventListener('pointerup',finish);overlay.addEventListener('pointercancel',finish);overlay.addEventListener('lostpointercapture',finish)
  function sourceThumbs(){
    if(!preview||pinned)return
    for(const [select,img] of [[e.pathForeground,$('#path-front-preview')],[e.pathBackground,$('#path-back-preview')]]){
      img.hidden=!select.value
      if(select.value)img.src=preview(select.value)
    }
  }
  function args(){
    if(pinned)return {assetId:pinned.id,recipe:structuredClone(recipe)}
    const alternate=el=>[...el.selectedOptions].map(o=>o.value)
    return {recipe:structuredClone(recipe),baseTiles:{foregroundAssetId:e.pathForeground.value,backgroundAssetId:e.pathBackground.value,
      ...(alternate(e.pathForegroundAlternates).length?{foregroundVariantAssetIds:alternate(e.pathForegroundAlternates)}:{}),
      ...(alternate(e.pathBackgroundAlternates).length?{backgroundVariantAssetIds:alternate(e.pathBackgroundAlternates)}:{})}}
  }
  async function request(key){
    if(working||!active())return
    if(key==='preview'&&!form.reportValidity())return
    if(key==='preview'&&(!pinned&&[e.pathForegroundAlternates,e.pathBackgroundAlternates].some(el=>el.selectedOptions.length>3)))return status(t('Choose up to three seam-compatible alternate textures for each material.'))
    if(key!=='preview'&&(!accepted||accepted.version!==s.version))return
    const version=s.version,requestArgs=key==='preview'?args():accepted.args
    working=true;controls();status(t('Rendering…'));$('#err').textContent=''
    try{
      if(key==='preview'){
        accepted=undefined
        const {result}=await api('terrain.path.preview',requestArgs)
        if(!active()||s.version!==version)return
        recipe=structuredClone(result.recipe)
        settings();showPoints()
        render.src='data:image/png;base64,'+result.data;render.hidden=false
        accepted={args:requestArgs,version}
        $('#path-qa').textContent=recipe.width+' × '+recipe.height+' px · '+nodeCount()+' '+t('Path control points')+' · '+t('Painted pixels: {count} · Connected regions: {regions}',{count:result.validation.paintedPixels,regions:result.validation.components})
        status(t('Path preview ready.'))
      }else if(key==='save'){
        const result=await change('terrain.path.save',{...requestArgs,name:e.pathName.value.trim(),expectedVersion:version},true)
        if(!active())return
        accepted.version=s.version
        status(t('Editable path copy saved. One project Undo removes it.'))
      }else{
        const {result}=await api('terrain.path.export',{...requestArgs,expectedVersion:version})
        if(active())download(result)
        status(t('Path ZIP downloaded.'))
      }
    }catch(err){if(active()){$('#err').textContent=errorText(err);status('')}}
    finally{working=false;controls()}
  }
  form.addEventListener('submit',event=>event.preventDefault())
  form.addEventListener('change',event=>{
    if(working)return
    const el=event.target
    if(selectSources.includes(el)){accepted=undefined;sourceThumbs();status(t('Path changed. Preview again.'));$('#path-qa').textContent='';controls();return}
    if(el===e.pathShowHandles){overlay.hidden=!el.checked;overlay.style.display=el.checked?'block':'none';return}
    if(el===e.pathBranch){index=Number(el.value);showPoints();return}
    if(el.dataset.point!==undefined){
      if(!el.reportValidity())return
      const old=snapshot();recipe.paths[index][Number(el.dataset.point)][el.dataset.coordinate]=Number(el.value)
      changed(old);drawHandles();return
    }
    if(el===e.pathContact){
      if(!el.reportValidity())return
      const old=snapshot()
      if(el.value.trim())recipe.contact={color:el.value.toLowerCase()}
      else delete recipe.contact
      changed(old);return
    }
    const key={pathWidth:'width',pathHeight:'height',pathSeed:'seed',pathEdge:'edgeStrength'}[el.name]
    if(!key||!el.reportValidity())return
    const value=Number(el.value)
    if(['width','height'].includes(key)){
      const axis=key==='width'?'x':'y'
      if(recipe.paths.some(path=>path.some(p=>p[axis]>=value))){
        el.value=recipe[key];status(t('Move the control points inside the new canvas size first.'));return
      }
    }
    const old=snapshot();recipe[key]=value;changed(old);showPoints()
  })
  form.addEventListener('click',event=>{
    const target=event.target.closest('button'),key=target?.dataset.curvePath
    if(working||!active())return
    if(target?.dataset.pathRemove!==undefined){
      if(recipe.paths[index].length<=2)return
      const old=snapshot();recipe.paths[index].splice(Number(target.dataset.pathRemove),1);changed(old);showPoints();return
    }
    if(!key)return
    if(['preview','save','export'].includes(key))return void request(key)
    if(key==='undo'&&undo.length){
      const old=undo.pop();recipe=old.recipe;index=old.index;settings();accepted=undefined;status(t('Path changed. Preview again.'));$('#path-qa').textContent='';showPoints()
    }else if(key==='addPoint'){
      const last=recipe.paths[index].at(-1),x=last.x<recipe.width-1?Math.min(recipe.width-1,last.x+12):Math.max(0,last.x-12)
      append({x,y:last.y})
    }else if(key==='branch'&&recipe.paths.length<16&&nodeCount()<127){
      const old=snapshot(),w=recipe.width,h=recipe.height
      recipe.paths.push([{x:Math.floor(w/3),y:Math.floor(h/3),width:24},{x:Math.floor(w*2/3),y:Math.floor(h*2/3),width:24}])
      index=recipe.paths.length-1;changed(old);showPoints()
    }else if(key==='removeBranch'&&recipe.paths.length>1){
      const old=snapshot();recipe.paths.splice(index,1);index=Math.min(index,recipe.paths.length-1);changed(old);showPoints()
    }
  })
  settings();showPoints();sourceThumbs()
  if(pinned)void request('preview')
}
