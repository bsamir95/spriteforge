import { t, errorText } from './i18n.js'

export function worldCellAt(event,rect,cols,rows) {
  const x=Math.floor((event.clientX-rect.left)/rect.width*cols),y=Math.floor((event.clientY-rect.top)/rect.height*rows)
  return x>=0&&x<cols&&y>=0&&y<rows?[x,y]:null
}
// World-cell centers are logical world pixels, never projected image coordinates.
export function raisedTrailFromPoints(points,level,width) {
  if(!Number.isInteger(level)||level<1||level>3)throw Error('Choose an elevated trail level from 1 to 3.')
  if(!Number.isInteger(width)||width<6||width>64)throw Error('Choose an elevated trail width from 6 to 64 pixels.')
  if(points.length<2||points.length>32)throw Error('Choose 2–32 elevated trail points.')
  return {level,points:points.map(([x,y])=>({x,y,width}))}
}
export function openTerrainWorld({dialog,esc,api,change,download,s,selectedAsset,openScene}) {
  const q=x=>esc(t(x)), btn=(key,label)=>'<button type="button" data-world="'+key+'">'+q(label)+'</button>'
  const project=s.projectId
  let savedWorld=selectedAsset?.worldSource?selectedAsset.id:undefined,savedFingerprint=selectedAsset?.worldSource?.fingerprint,savedRecipe=selectedAsset?.worldSource?.recipe&&JSON.stringify(selectedAsset.worldSource.recipe)
  let accepted,working=false,points=[],stroke=null,undo=[],redo=[],motionTimer=null,motionPlaying=false
  dialog('Terrain World','map',
    '<p class="muted">'+q('Build a world with elevation, flowing water and trails. Edit logical cells on the left and inspect the projected world on the right. Elevated trails support organic relief on a single level. Ramp approaches require exact JSON controls.')+'</p>'+
    '<div class="row world-toolbar">'+btn('example','New example')+btn('open','Open selected world')+btn('undo','Undo draft')+btn('redo','Redo draft')+
    '<label class="control">'+q('World name')+'<input name="worldName" value="River world" maxlength="120"></label>'+btn('save','Save world copy')+btn('scene','Open saved world scene')+btn('export','Export world ZIP')+'</div>'+
    '<div class="row world-toolbar"><label class="control">'+q('Engine target')+'<select name="worldEngine"><option value="godot">Godot</option><option value="phaser">Phaser</option><option value="tiled">Tiled</option></select></label>'+btn('engine','Export engine ZIP')+'<label class="control">'+q('Water motion profile')+'<select name="worldMotionProfile"><option value="legacy">'+q('Classic')+'</option><option value="mixed-flow-v1">'+q('Mixed pond and stream flow')+'</option></select></label>'+btn('motionExport','Export water motion ZIP')+btn('motionGodot','Export animated Godot ZIP')+'</div><p class="muted">'+q('Godot and Phaser exports are graph-step demos; Tiled exports a raster map with route objects, not a native editable tileset.')+'</p>'+
    '<div class="world-layout"><section><h3>'+q('Logical map')+'</h3>'+
    '<div class="world-brushes"><label class="control">'+q('Tool')+'<select name="worldTool">'+
    [['height','Height'],['erase','Erase height'],['ramp','Ramp'],['remove-ramp','Remove ramp'],['soil','Soil brush'],['tilled','Tilled soil brush'],['gravel','Gravel brush'],['flagstone','Flagstone brush'],['grass','Grass erase'],['path','Trail points'],['elevated-path','Elevated trail points'],['river','River points'],['lake','Lake outline'],['bridge','Bridge endpoints']].map(([v,l])=>'<option value="'+v+'">'+q(l)+'</option>').join('')+'</select></label>'+
    '<label class="control">'+q('Ramp direction')+'<select name="worldRampDirection"><option value="south">'+q('South')+'</option><option value="east">'+q('East')+'</option><option value="west">'+q('West')+'</option></select></label>'+
    '<label class="control">'+q('Height')+'<input name="worldHeight" type="number" value="1" min="0" max="3"></label>'+
    '<label class="control">'+q('Elevated trail level')+'<select name="worldTrailLevel"><option value="1">1</option><option value="2">2</option><option value="3">3</option></select></label>'+
    '<label class="control">'+q('Radius')+'<input name="worldRadius" type="number" value="0" min="0" max="2"></label>'+
    '<label class="toggle"><input type="checkbox" name="worldFill">'+q('Connected fill')+'</label>'+
    '<label class="control">'+q('Width in pixels')+'<input name="worldWidth" type="number" value="24" min="6" max="180"></label><label class="control">'+q('Cliff material')+'<select name="worldRock"><option value="granite">'+q('Granite')+'</option><option value="sandstone">'+q('Sandstone')+'</option></select></label><label class="control">'+q('Cliff appearance')+'<select name="worldCliffArt"><option value="1">'+q('Classic rock')+'</option><option value="2">'+q('Layered rock')+'</option><option value="3">'+q('Sculpted rock')+'</option><option value="4">'+q('Natural rock and grades')+'</option></select></label><label class="control">'+q('Trail appearance')+'<select name="worldPathArt"><option value="classic">'+q('Classic')+'</option><option value="natural">'+q('Natural dirt')+'</option></select></label><label class="control">'+q('Ground material style')+'<select name="worldMaterialArt"><option value="classic">'+q('Classic')+'</option><option value="landscape">'+q('Landscape')+'</option><option value="organic">'+q('Organic')+'</option></select></label><label class="toggle"><input type="checkbox" name="worldMeadow">'+q('Meadow decoration')+'</label></div>'+
    '<div class="world-map-scroll"><div class="world-grid" aria-label="'+q('Logical terrain grid')+'"></div></div>'+
    '<p class="muted">'+q('Drag height strokes, or click cells to collect control points. Points use cell centers; bridges need two aligned endpoints. Apply points to see validation.')+'</p>'+
    '<div class="row">'+btn('points','Apply points')+btn('clearPoints','Clear points')+btn('removeLast','Remove last feature')+'</div>'+
    '<p id="world-trail-help" class="muted" hidden>'+q('Select same-level cell centers on organic relief. Keep the full trail width away from cliff edges. For a ramp approach, edit the endpoint rampTop marker and coordinates in JSON.')+'</p><p id="world-points" role="status"></p></section><section><h3>'+q('Projected world preview')+'</h3>'+
    '+'+q('Zoom')+'<select name="worldZoom"><option value="0">Fit</option><option value="1">1×</option><option value="2">2×</option><option value="3">3×</option></select></label>'+
    '<label class="toggle"><input type="checkbox" name="worldAnchors">'+q('Show projection anchors')+'</label><label class="toggle"><input type="checkbox" name="worldBlocked">'+q('Show blocked cells')+'</label>'+btn('motionPlay','Play water motion')+btn('motionStop','Stop motion')+'</div>'+
    '<div class="world-preview-scroll"><div class="world-preview-layer"><img id="world-preview" alt="'+q('Projected terrain')+'"><canvas id="world-motion" aria-label="'+q('Animated terrain preview')+'" hidden></canvas><svg class="world-anchors" aria-hidden="true"></svg></div></div><p id="world-metadata" class="muted"></p></section></div>'+
    '<details><summary>'+q('Recipe controls (JSON)')+'</summary><p class="muted">'+q('Edit ground and elevated paths, river widths, lake outlines and bridge endpoints with exact world-pixel coordinates. Applying validates the complete recipe.')+'</p><textarea name="worldRecipe" rows="12" spellcheck="false" aria-label="'+q('World recipe')+'"></textarea>'+btn('recipe','Apply recipe')+'</details>'+
    '<details><summary>'+q('Technical diagnostics')+'</summary><pre id="world-diagnostic"></pre></details><p id="world-status" role="status" aria-live="polite"></p>',undefined,undefined,true)
  const form=document.querySelector('#dialog-title').closest('form'),$=a=>form.querySelector(a),e=form.elements
  const grid=$('.world-grid'),img=$('#world-preview'),overlay=$('.world-anchors'),canvas=$('#world-motion')
  const active=()=>form.isConnected&&form.closest('dialog')?.open&&project===s.projectId
  const status=message=>{if(active())$('#world-status').textContent=message}
  const clone=x=>JSON.parse(JSON.stringify(x))
  const tool=()=>e.worldTool.value
  const materialTool=()=>['soil','tilled','gravel','flagstone','grass'].includes(tool())
  const isFeature=()=>['path','elevated-path','river','lake','bridge'].includes(tool())
  function controls(){
    for(const b of form.querySelectorAll('[data-world]')){
      const k=b.dataset.world
      b.disabled=working||(!accepted&&!['example','open'].includes(k))||(k==='undo'&&!undo.length)||(k==='redo'&&!redo.length)||(k==='open'&&!selectedAsset)||(k==='points'&&(!isFeature()||points.length<2))||(k==='clearPoints'&&!points.length)
      if(['save','export','engine','motionExport','motionGodot','motionPlay'].includes(k)&&accepted?.version!==s.version)b.disabled=true
      if(k==='scene')b.disabled=working||!savedWorld||!openScene||!accepted||(accepted.fingerprint!==savedFingerprint||JSON.stringify(accepted.recipe)!==savedRecipe)
      if(k==='motionPlay'&&(motionPlaying||!accepted?.recipe.water&&!accepted?.recipe.waterfall))b.disabled=true
      if(['motionExport','motionGodot'].includes(k)&&!accepted?.recipe.water&&!accepted?.recipe.waterfall)b.disabled=true
      if(k==='motionStop'&&!motionPlaying)b.disabled=true
    }
    e.worldTool.disabled=working||!accepted
    e.worldRock.disabled=working||!accepted
    e.worldCliffArt.disabled=working||!accepted||accepted.recipe.elevation.relief!=='organic'
    e.worldPathArt.disabled=working||!accepted
    e.worldMaterialArt.disabled=working||!accepted
    e.worldMeadow.disabled=working||!accepted
    e.worldEngine.disabled=working||!accepted
    e.worldMotionProfile.disabled=working||!accepted?.recipe.water
    e.worldTrailLevel.disabled=working||!accepted||tool()!=='elevated-path'
    $('#world-trail-help').hidden=tool()!=='elevated-path'
    e.worldHeight.disabled=working||tool()!=='height'
    e.worldRampDirection.disabled=working||tool()!=='ramp'
    e.worldRadius.disabled=working||!['height','erase'].includes(tool())&&!materialTool()||e.worldFill.checked
    e.worldFill.disabled=working||!['height','erase'].includes(tool())&&!materialTool()
    e.worldWidth.disabled=working||!['path','elevated-path','river','bridge'].includes(tool())
    const range=['path','elevated-path'].includes(tool())?[6,64]:tool()==='bridge'?[12,32]:[16,180]
    e.worldWidth.min=range[0];e.worldWidth.max=range[1]
    if(Number(e.worldWidth.value)<range[0]||Number(e.worldWidth.value)>range[1])e.worldWidth.value=Math.min(range[1],Math.max(range[0],Number(e.worldWidth.value)||24))
  }
  function updatePoints(){
    $('#world-points').textContent=points.length?q('Control points')+': '+points.map(p=>p.join(',')).join(' → '):''
    for(const cell of grid.children)cell.classList.toggle('picked',points.some(([x,y])=>Number(cell.dataset.x)===Math.floor(x/32)&&Number(cell.dataset.y)===Math.floor(y/32)))
    controls()
  }
  function display(result,version){
    accepted={recipe:clone(result.recipe),fingerprint:result.fingerprint,version,metadata:result.metadata}
    e.worldRecipe.value=JSON.stringify(result.recipe,null,2)
    e.worldRock.value=result.recipe.elevation.rock
    e.worldCliffArt.value=String(result.recipe.elevation.artRevision??1)
    e.worldPathArt.value=result.recipe.pathArt??'classic'
    e.worldMaterialArt.value=result.recipe.materialArt??'classic'
    e.worldMotionProfile.value=result.recipe.water?.motionProfile??'legacy'
    e.worldMeadow.checked=result.recipe.decoration==='meadow'
    const heights=result.recipe.elevation.heights,ramps=result.recipe.elevation.ramps||[],lateral=result.recipe.elevation.lateralRamps||[]
    grid.style.gridTemplateColumns='repeat('+heights[0].length+',minmax(20px,1fr))'
    grid.replaceChildren()
    const blocked=new Set((result.metadata.blockedCells||[]).map(p=>p.join(',')))
    heights.forEach((row,y)=>[...row].forEach((h,x)=>{
      const cell=document.createElement('button');cell.type='button';cell.dataset.x=x;cell.dataset.y=y;cell.dataset.height=h;cell.classList.toggle('blocked',blocked.has([x,y].join(',')))
      const material=result.recipe.materials?.[y]?.[x]??'g';cell.dataset.material=material
      const side=lateral.find(p=>p.x===x&&p.y===y)
      cell.textContent=side?(side.direction==='east'?'↘':'↙'):ramps.some(p=>p[0]===x&&p[1]===y)?'↘':material==='g'?h:material.toUpperCase()
      cell.setAttribute('aria-label',q('Cell')+' '+x+','+y+' '+q('Height')+' '+h+' '+q(({g:'Grass',s:'Soil',v:'Gravel',f:'Flagstone'})[material]));grid.append(cell)
    }))
    img.src='data:image/png;base64,'+result.data
    const m=result.metadata
    $('#world-metadata').textContent=m.width+' × '+m.height+' px · '+q('Origin Y')+' '+m.originY+' · '+q('Links')+' '+(m.links?.length??0)
    $('#world-diagnostic').textContent=JSON.stringify({width:m.width,height:m.height,worldWidth:m.worldWidth,worldHeight:m.worldHeight,originY:m.originY,tileSize:m.tileSize,links:m.links?.length,anchors:m.anchors?.length,...(m.validation?{validation:m.validation}:{})},null,2)
    overlay.setAttribute('viewBox','0 0 '+m.width+' '+m.height)
    overlay.replaceChildren()
    for(const a of m.anchors||[]){
      const p=a.pixel
      if(!Array.isArray(p))continue
      const circle=document.createElementNS('http://www.w3.org/2000/svg','circle')
      circle.setAttribute('cx',p[0]);circle.setAttribute('cy',p[1]);circle.setAttribute('r',2);overlay.append(circle)
    }
    zoom();updatePoints()
  }
  function zoom(){
    const z=Number(e.worldZoom.value),m=accepted?.metadata
    if(!m)return
    const layer=$('.world-preview-layer')
    layer.style.width=z?m.width*z+'px':'100%'
    overlay.hidden=!e.worldAnchors.checked
    overlay.style.display=e.worldAnchors.checked?'block':'none'
    grid.classList.toggle('show-blocked',e.worldBlocked.checked)
  }
  function stopMotion(){
    if(motionTimer!==null){clearInterval(motionTimer);motionTimer=null}
    motionPlaying=false;canvas.hidden=true;img.hidden=false
  }
  async function playMotion(){
    if(!accepted||working||(!accepted.recipe.water&&!accepted.recipe.waterfall))return
    const review=accepted
    working=true;controls();status(q('Rendering water motion…'))
    try{
      const {result}=await api('terrain.world.motion_atlas_preview',{recipe:review.recipe})
      if(!active()||accepted!==review||review.version!==s.version)return
      const m=result.metadata
      if(m.staticWorldSha256!==review.fingerprint||m.frameWidth!==review.metadata.width||m.frameHeight!==review.metadata.height||m.frames?.length!==m.frameCount||!m.frameCount||m.frameDurationMs<=0)throw Error('Motion atlas does not match the current reviewed terrain.')
      const sheet=new Image();sheet.src='data:image/png;base64,'+result.data;await sheet.decode()
      if(!active()||accepted!==review||review.version!==s.version)return
      if(sheet.width!==m.frameWidth*m.columns||sheet.height!==m.frameHeight*m.rows)throw Error('Motion atlas dimensions are invalid.')
      canvas.width=m.frameWidth;canvas.height=m.frameHeight
      const ctx=canvas.getContext('2d');ctx.imageSmoothingEnabled=false
      let frame=0
      const paint=()=>{
        if(!active()||accepted!==review||review.version!==s.version){stopMotion();if(active())controls();return}
        const f=m.frames[frame]
        ctx.clearRect(0,0,canvas.width,canvas.height)
        ctx.drawImage(sheet,f.x,f.y,f.width,f.height,0,0,canvas.width,canvas.height)
        frame=(frame+1)%m.frameCount
      }
      img.hidden=true;canvas.hidden=false;motionPlaying=true;paint();motionTimer=setInterval(paint,m.frameDurationMs)
      status(q('Water motion preview playing.'))
    }catch(err){stopMotion();status(errorText(err))}
    finally{working=false;if(active())controls()}
  }
  async function request(call,args,history='add'){
    if(working||!active())return false
    stopMotion()
    const previous=accepted?.recipe,version=s.version
    working=true;controls();status(q('Rendering…'))
    try{
      const {result}=await api(call,args)
      if(!active())return false
      if(version!==s.version)throw Error('Project changed. Preview again.')
      if(history==='add'&&previous&&JSON.stringify(previous)!==JSON.stringify(result.recipe)){undo.push(previous);if(undo.length>80)undo.shift();redo=[]}
      if(history==='reset'){undo=[];redo=[]}
      display(result,version);status(q('Validated preview.'));return true
    }catch(err){if(active())status(errorText(err));return false}
    finally{working=false;if(active())controls()}
  }
  async function example(){const {result}=await api('terrain.world.example');if(active())await request('terrain.world.preview',{recipe:result.recipe},'reset')}
  async function applyStroke(cells){
    if(!cells.length||!accepted)return
    const kind=tool(),isRamp=kind==='ramp'||kind==='remove-ramp',fill=!isRamp&&e.worldFill.checked
    const st={kind,points:fill?[cells[0]]:cells,radius:isRamp||fill?0:Number(e.worldRadius.value),selection:fill?'fill':'stroke'}
    if(kind==='height')st.height=Number(e.worldHeight.value)
    if(kind==='ramp'&&e.worldRampDirection.value!=='south')st.direction=e.worldRampDirection.value
    await request(materialTool()?'terrain.world.material_stroke':'terrain.world.stroke',{recipe:accepted.recipe,stroke:st})
  }
  grid.addEventListener('pointerdown',ev=>{
    if(working||!accepted||ev.button!==0)return
    const rows=accepted.recipe.elevation.heights,c=worldCellAt(ev,grid.getBoundingClientRect(),rows[0].length,rows.length)
    if(!c)return;ev.preventDefault()
    if(isFeature()){
      const p=[c[0]*32+16,c[1]*32+16]
      if(points.length<32&&!points.some(a=>a.join()===p.join()))points.push(p)
      updatePoints();return
    }
    stroke=[c];grid.setPointerCapture(ev.pointerId)
  })
  grid.addEventListener('pointermove',ev=>{
    if(!stroke||!accepted)return
    const rows=accepted.recipe.elevation.heights,c=worldCellAt(ev,grid.getBoundingClientRect(),rows[0].length,rows.length)
    if(c&&stroke.length<400&&c.join()!==stroke.at(-1).join())stroke.push(c)
  })
  grid.addEventListener('pointerup',()=>{if(stroke){const cells=stroke;stroke=null;applyStroke(cells)}})
  grid.addEventListener('pointercancel',()=>{stroke=null})
  grid.addEventListener('click',ev=>{if(ev.detail!==0||working)return;const c=ev.target.closest('[data-x]');if(!c)return;const cell=[+c.dataset.x,+c.dataset.y];if(isFeature()){const p=cell.map(v=>v*32+16);if(points.length<32&&!points.some(a=>a.join()===p.join()))points.push(p);updatePoints()}else applyStroke([cell])})
  form.addEventListener('change',async ev=>{if(ev.target.name==='worldTool'){points=[];updatePoints()}else if(['worldZoom','worldAnchors','worldBlocked'].includes(ev.target.name))zoom();else if(ev.target.name==='worldMotionProfile'&&accepted?.recipe.water&&!working){const recipe=clone(accepted.recipe);if(e.worldMotionProfile.value==='mixed-flow-v1')recipe.water.motionProfile='mixed-flow-v1';else delete recipe.water.motionProfile;if(!await request('terrain.world.preview',{recipe}))e.worldMotionProfile.value=accepted.recipe.water.motionProfile??'legacy'}else if(ev.target.name==='worldMaterialArt'&&accepted&&!working){const recipe=clone(accepted.recipe);recipe.materialArt=e.worldMaterialArt.value;if(!await request('terrain.world.preview',{recipe}))e.worldMaterialArt.value=accepted.recipe.materialArt??'classic'}else if(ev.target.name==='worldMeadow'&&accepted&&!working){const recipe=clone(accepted.recipe);if(e.worldMeadow.checked)recipe.decoration='meadow';else delete recipe.decoration;if(!await request('terrain.world.preview',{recipe}))e.worldMeadow.checked=accepted.recipe.decoration==='meadow'}else if(ev.target.name==='worldPathArt'&&accepted&&!working){const recipe=clone(accepted.recipe);if(e.worldPathArt.value==='natural')recipe.pathArt='natural';else delete recipe.pathArt;if(!await request('terrain.world.preview',{recipe}))e.worldPathArt.value=accepted.recipe.pathArt??'classic'}else if(ev.target.name==='worldCliffArt'&&accepted&&!working){const recipe=clone(accepted.recipe);recipe.elevation.artRevision=Number(e.worldCliffArt.value);if(!await request('terrain.world.preview',{recipe}))e.worldCliffArt.value=String(accepted.recipe.elevation.artRevision??1)}else if(ev.target.name==='worldRock'&&accepted&&!working){const recipe=clone(accepted.recipe);recipe.elevation.rock=e.worldRock.value;if(!await request('terrain.world.preview',{recipe}))e.worldRock.value=accepted.recipe.elevation.rock}controls()})
  form.addEventListener('click',async ev=>{
    const k=ev.target.closest('[data-world]')?.dataset.world;if(!k||working)return
    try{
      if(k==='example'){points=[];await example();return}
      if(k==='scene'){if(savedWorld&&openScene)openScene(savedWorld);return}
      if(k==='open'){points=[];await request('terrain.world.open',{assetId:selectedAsset.id},'reset');return}
      if(!accepted)return
      if(k==='motionPlay'){await playMotion();return}
      if(k==='motionStop'){stopMotion();controls();status(q('Water motion stopped.'));return}
      if(k==='clearPoints'){points=[];updatePoints();return}
      if(k==='undo'||k==='redo'){
        const source=k==='undo'?undo:redo,target=k==='undo'?redo:undo,prior=accepted.recipe
        if(source.length&&await request('terrain.world.preview',{recipe:source.at(-1)},'none')){source.pop();target.push(prior);controls()}return
      }
      if(k==='recipe'){await request('terrain.world.preview',{recipe:JSON.parse(e.worldRecipe.value)});return}
      if(k==='points'||k==='removeLast'){
        if(!isFeature())return
        const recipe=clone(accepted.recipe),name=tool();let list
        if(name==='path')list=recipe.paths??=[]
        else if(name==='elevated-path')list=recipe.elevatedPaths??=[]
        else{recipe.water??={rivers:[],lakes:[]};list=recipe.water[name==='bridge'?'bridges':name==='river'?'rivers':'lakes']??=[]}
        if(k==='removeLast'){if(!list.length)return;list.pop();if(name==='elevated-path'&&!list.length)delete recipe.elevatedPaths;if(recipe.water&&!recipe.water.rivers.length&&!recipe.water.lakes.length&&!recipe.water.bridges?.length)delete recipe.water}
        else{
          const width=Number(e.worldWidth.value)
          if(name==='bridge'&&points.length!==2)throw Error('Choose exactly two bridge endpoints.')
          if(name==='lake'&&points.length<3)throw Error('Choose at least three lake points.')
          list.push(name==='elevated-path'?raisedTrailFromPoints(points,Number(e.worldTrailLevel.value),width):name==='path'?points.map(([x,y])=>({x,y,width})):name==='river'?points.map(p=>[...p,width]):name==='lake'?clone(points):{from:points[0],to:points[1],width})
        }
        if(await request('terrain.world.preview',{recipe})){points=[];updatePoints()}return
      }
      if(['save','export','engine','motionExport','motionGodot'].includes(k)){
        if(accepted.version!==s.version){status(q('Project changed. Preview again.'));return}
        working=true;controls()
        try{if(k==='save'){const result=await change('terrain.world.save',{recipe:accepted.recipe,fingerprint:accepted.fingerprint,name:e.worldName.value,expectedVersion:accepted.version},true);if(active()){savedWorld=result.assetId;savedFingerprint=accepted.fingerprint;savedRecipe=JSON.stringify(accepted.recipe);accepted.version=s.version;status(q('World copy saved.'))}}
          else{const tool=k==='engine'?'terrain.world.engine_export':k==='motionExport'?'terrain.world.motion_export':k==='motionGodot'?'terrain.world.motion_godot_export':'terrain.world.export';const args={recipe:accepted.recipe,...(k==='engine'?{target:e.worldEngine.value}:{})};const {result}=await api(tool,args);if(active()){download(result);status(q('World ZIP downloaded.'))}}}
        finally{working=false;if(active())controls()}
      }
    }catch(err){status(errorText(err))}
  })
  form.closest('dialog')?.addEventListener('close',stopMotion,{once:true})
  controls();example().catch(err=>status(errorText(err)))
}
